import { describe, it, expect } from "vitest";
import { assertPublicHttpsUrl, downloadImage, importFileName, importMediaFromUrls, isBlockedIp, sniffImageMime, MEDIA_IMPORT_MAX_BYTES } from "./media-url-import";

const LESSON = "11111111-1111-4111-8111-111111111111";
const MISSION = "22222222-2222-4222-8222-222222222222";
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3]);
const JPG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1]);
const GIF = new TextEncoder().encode("GIF89a....");
const WEBP = new TextEncoder().encode("RIFF\0\0\0\0WEBPVP8 ");
const PDF = new TextEncoder().encode("%PDF-1.7 ...");
const SVG = new TextEncoder().encode('<?xml version="1.0"?><svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>');

const HOSTS: Record<string, string[]> = {
  "cdn.example.com": ["93.184.216.34"],
  "intranet.example.com": ["10.0.0.5"],
  "meta.example.com": ["169.254.169.254"],
  "mixed.example.com": ["93.184.216.34", "192.168.1.10"],
  "v6.example.com": ["fd00:ec2::254"],
};
const resolve = (h: string) => Promise.resolve(HOSTS[h] ?? []);

function fakeFetch(routes: Record<string, () => Response>) {
  const calls: string[] = [];
  const fetchFn = ((u: string) => {
    calls.push(u);
    const r = routes[u];
    return Promise.resolve(r ? r() : new Response("nope", { status: 404 }));
  }) as unknown as typeof fetch;
  return { fetchFn, calls };
}
const redirect = (to: string) => () => new Response(null, { status: 302, headers: { location: to } });
const file = (bytes: Uint8Array, type = "image/png") => () => new Response(bytes, { status: 200, headers: { "content-type": type } });

function fakeDb(opts: { staff?: boolean; failUploadFor?: string } = {}) {
  const media: Record<string, unknown>[] = [];
  const uploads: { bucket: string; path: string; contentType: string }[] = [];
  const lessonWrites: unknown[] = [];
  const db = {
    rpc: (fn: string) => Promise.resolve({ data: fn === "is_staff_user" ? opts.staff !== false : false }),
    from(table: string) {
      const q: Record<string, unknown> = {
        select: () => q, eq: () => q, order: () => q, limit: () => q,
        maybeSingle: () => Promise.resolve({ data: table === "lms_lessons" ? { id: LESSON } : null, error: null }),
        update: (v: unknown) => { lessonWrites.push(v); return q; },
        insert: (row: Record<string, unknown>) => {
          if (table !== "media") lessonWrites.push(row);
          const saved = { id: `media-${media.length + 1}`, ...row };
          media.push(saved);
          return { select: () => ({ single: () => Promise.resolve({ data: saved, error: null }) }) };
        },
      };
      return q;
    },
    storage: {
      from: (bucket: string) => ({
        upload: (path: string, _b: Uint8Array, o: { contentType: string }) => {
          uploads.push({ bucket, path, contentType: o.contentType });
          return Promise.resolve({ error: null });
        },
        getPublicUrl: (path: string) => ({ data: { publicUrl: `https://st.example/storage/v1/object/public/${bucket}/${path}` } }),
        remove: () => Promise.resolve({ error: null }),
      }),
    },
  };
  return { db, media, uploads, lessonWrites };
}

describe("upload_media_from_url : protection SSRF", () => {
  it.each([
    "127.0.0.1", "10.1.2.3", "172.16.0.1", "172.31.255.255", "192.168.0.1", "169.254.169.254", "100.64.0.1", "0.0.0.0",
    "224.0.0.1", "::1", "::", "fe80::1", "fc00::1", "fd00:ec2::254", "::ffff:127.0.0.1", "::ffff:a00:1", "64:ff9b::a00:1", "pas-une-ip",
  ])("bloque %s", (ip) => expect(isBlockedIp(ip)).toBe(true));
  it.each(["93.184.216.34", "8.8.8.8", "172.32.0.1", "2606:4700:4700::1111", "::ffff:8.8.8.8"])("laisse passer %s", (ip) => expect(isBlockedIp(ip)).toBe(false));

  it.each([
    ["http://cdn.example.com/a.png", "https uniquement"],
    ["ftp://cdn.example.com/a.png", "https uniquement"],
    ["https://u:p@cdn.example.com/a.png", "identifiants"],
    ["https://cdn.example.com:8443/a.png", "port"],
    ["https://localhost/a.png", "local"],
    ["https://127.0.0.1/a.png", "privée"],
    ["https://2130706433/a.png", "privée"],
    ["https://[::1]/a.png", "privée"],
    ["https://169.254.169.254/latest/meta-data/", "privée"],
    ["https://metadata.google.internal/x", "interne"],
    ["https://intranet.example.com/a.png", "privée"],
    ["https://meta.example.com/a.png", "privée"],
    ["https://mixed.example.com/a.png", "privée"],
    ["https://v6.example.com/a.png", "privée"],
    ["https://inconnu.example.com/a.png", "introuvable"],
  ])("refuse %s", async (u, msg) => {
    await expect(assertPublicHttpsUrl(u, resolve)).rejects.toThrow(msg);
  });

  it("refuse une adresse privée sans jamais l'appeler", async () => {
    const { fetchFn, calls } = fakeFetch({});
    await expect(downloadImage("https://intranet.example.com/a.png", { fetchFn, resolve })).rejects.toThrow("privée");
    expect(calls).toEqual([]);
  });

  it("refuse une redirection vers une adresse interne sans la suivre", async () => {
    const { fetchFn, calls } = fakeFetch({ "https://cdn.example.com/a.png": redirect("https://169.254.169.254/latest/meta-data/") });
    await expect(downloadImage("https://cdn.example.com/a.png", { fetchFn, resolve })).rejects.toThrow("privée");
    expect(calls).toEqual(["https://cdn.example.com/a.png"]);
  });

  it("refuse une redirection vers http", async () => {
    const { fetchFn } = fakeFetch({ "https://cdn.example.com/a.png": redirect("http://cdn.example.com/a.png") });
    await expect(downloadImage("https://cdn.example.com/a.png", { fetchFn, resolve })).rejects.toThrow("https uniquement");
  });

  it("suit 3 redirections, refuse la 4e", async () => {
    const chain = (n: number) => {
      const routes: Record<string, () => Response> = {};
      for (let i = 0; i < n; i++) routes[`https://cdn.example.com/${i}`] = redirect(`/${i + 1}`);
      routes[`https://cdn.example.com/${n}`] = file(PNG);
      return fakeFetch(routes).fetchFn;
    };
    expect((await downloadImage("https://cdn.example.com/0", { fetchFn: chain(3), resolve })).mime).toBe("image/png");
    await expect(downloadImage("https://cdn.example.com/0", { fetchFn: chain(4), resolve })).rejects.toThrow("Trop de redirections");
  });
});

describe("upload_media_from_url : type et taille", () => {
  it("reconnaît jpg, png, webp, gif d'après le contenu", () => {
    expect([JPG, PNG, WEBP, GIF].map(sniffImageMime)).toEqual(["image/jpeg", "image/png", "image/webp", "image/gif"]);
    expect(sniffImageMime(PDF)).toBeNull();
    expect(sniffImageMime(SVG)).toBeNull();
  });

  it("refuse un mauvais type même annoncé comme image", async () => {
    const { fetchFn } = fakeFetch({ "https://cdn.example.com/a.png": file(PDF, "image/png") });
    await expect(downloadImage("https://cdn.example.com/a.png", { fetchFn, resolve })).rejects.toThrow("Type refusé");
  });

  it("refuse un SVG", async () => {
    const { fetchFn } = fakeFetch({ "https://cdn.example.com/logo.svg": file(SVG, "image/svg+xml") });
    await expect(downloadImage("https://cdn.example.com/logo.svg", { fetchFn, resolve })).rejects.toThrow("SVG");
  });

  it("refuse un fichier annoncé trop lourd", async () => {
    const { fetchFn } = fakeFetch({
      "https://cdn.example.com/big.png": () => new Response(PNG, { headers: { "content-length": String(MEDIA_IMPORT_MAX_BYTES + 1) } }),
    });
    await expect(downloadImage("https://cdn.example.com/big.png", { fetchFn, resolve })).rejects.toThrow("10 Mo");
  });

  it("interrompt la lecture d'un fichier trop lourd non annoncé", async () => {
    let sent = 0;
    let cancelled = false;
    const chunk = new Uint8Array(1024 * 1024).fill(0xff);
    const stream = new ReadableStream<Uint8Array>({
      pull(c) { sent++; c.enqueue(chunk); },
      cancel() { cancelled = true; },
    }, { highWaterMark: 0 });
    const { fetchFn } = fakeFetch({ "https://cdn.example.com/big.jpg": () => new Response(stream) });
    await expect(downloadImage("https://cdn.example.com/big.jpg", { fetchFn, resolve })).rejects.toThrow("10 Mo");
    expect(cancelled).toBe(true);
    expect(sent).toBeLessThanOrEqual(12);
  });

  it("donne au fichier l'extension du type réel", () => {
    expect(importFileName("", new URL("https://cdn.example.com/Photo%20d'%C3%A9t%C3%A9.JPEG?x=1"), "image/png")).toBe("photo_d_ete.png");
    expect(importFileName("Schéma final.svg", new URL("https://cdn.example.com/x"), "image/webp")).toBe("schema_final.webp");
    expect(importFileName("", new URL("https://cdn.example.com/"), "image/gif")).toBe("image.gif");
  });
});

describe("upload_media_from_url : import", () => {
  const routes = {
    "https://cdn.example.com/a.png": file(PNG),
    "https://cdn.example.com/b.jpg": file(JPG),
    "https://cdn.example.com/logo.svg": file(SVG),
  };

  it("lot partiel : un échec n'annule pas les autres, chaque import est journalisé", async () => {
    const { db, media, uploads } = fakeDb();
    const logs: string[] = [];
    const res = await importMediaFromUrls(
      db,
      { urls: ["https://cdn.example.com/a.png", "https://intranet.example.com/x.png", "https://cdn.example.com/logo.svg", "https://cdn.example.com/b.jpg"], source_type: "mission", source_id: MISSION, tags: ["atelier", " atelier ", "2026"] },
      "user-1",
      (m) => { logs.push(m); },
      { fetchFn: fakeFetch(routes).fetchFn, resolve },
    );
    expect(res.imported).toBe(2);
    expect(res.failed).toBe(2);
    expect(res.results.map((r) => r.ok)).toEqual([true, false, false, true]);
    expect(uploads.map((u) => [u.bucket, u.contentType])).toEqual([["media", "image/png"], ["media", "image/jpeg"]]);
    expect(media.map((m) => [m.source_type, m.source_id, m.file_type, m.position, m.created_by])).toEqual([
      ["mission", MISSION, "image", 0, "user-1"],
      ["mission", MISSION, "image", 1, "user-1"],
    ]);
    expect(media[0].tags).toEqual(["atelier", "2026"]);
    const first = res.results[0];
    expect(first.ok && first.public_url).toBe(media[0].file_url);
    expect(logs).toHaveLength(4);
    expect(logs.filter((l) => l.includes("REFUSÉ"))).toHaveLength(2);
  });

  it("avec lesson_id : image stockée dans lms-content, aucune fiche média, leçon non modifiée", async () => {
    const { db, media, uploads, lessonWrites } = fakeDb();
    const res = await importMediaFromUrls(db, { urls: ["https://cdn.example.com/a.png"], lesson_id: LESSON }, "user-1", () => {}, { fetchFn: fakeFetch(routes).fetchFn, resolve });
    expect(res.imported).toBe(1);
    expect(uploads[0].bucket).toBe("lms-content");
    expect(uploads[0].path).toMatch(new RegExp(`^images/${LESSON}/[0-9a-f-]{36}\\.png$`));
    expect(media).toEqual([]);
    expect(lessonWrites).toEqual([]);
    const r = res.results[0];
    expect(r.ok && r.media_id).toBeNull();
  });

  it("réservé au staff", async () => {
    const { db, uploads } = fakeDb({ staff: false });
    await expect(importMediaFromUrls(db, { urls: ["https://cdn.example.com/a.png"], lesson_id: LESSON }, null, () => {}, { fetchFn: fakeFetch(routes).fetchFn, resolve }))
      .rejects.toThrow("staff");
    expect(uploads).toEqual([]);
  });

  it.each([
    [{ urls: [], lesson_id: LESSON }, "1 à 20"],
    [{ urls: Array(21).fill("https://cdn.example.com/a.png"), lesson_id: LESSON }, "1 à 20"],
    [{ urls: ["https://cdn.example.com/a.png", "https://cdn.example.com/b.jpg"], file_name: "x", lesson_id: LESSON }, "une seule URL"],
    [{ urls: ["https://cdn.example.com/a.png"] }, "Destination manquante"],
    [{ urls: ["https://cdn.example.com/a.png"], lesson_id: LESSON, source_type: "mission", source_id: MISSION }, "pas les deux"],
    [{ urls: ["https://cdn.example.com/a.png"], source_type: "autre", source_id: MISSION }, "source_type invalide"],
    [{ urls: ["https://cdn.example.com/a.png"], source_type: "mission", source_id: "abc" }, "UUID"],
  ])("refuse des paramètres invalides %#", async (input, msg) => {
    await expect(importMediaFromUrls(fakeDb().db, input, null, () => {})).rejects.toThrow(msg);
  });
});
