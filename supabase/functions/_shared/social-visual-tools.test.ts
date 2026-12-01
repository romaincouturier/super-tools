import { describe, it, expect } from "vitest";
import { assertCanvaExportUrl, sniffMime } from "./social-visual-tools";

describe("attach_social_visual", () => {
  it("accepte une URL https d'export Canva", () => {
    expect(assertCanvaExportUrl("https://export-download.canva.com/abc/x.png?sig=1").hostname).toBe("export-download.canva.com");
  });
  it.each([
    "http://export-download.canva.com/x.png",
    "https://evil.com/export-download.canva.com",
    "https://export-download.canva.com.evil.com/x",
    "https://canva.com/x.png",
    "https://export-download.canva.com:8443/x",
    "https://u:p@export-download.canva.com/x",
    "pas une url",
  ])("refuse %s", (u) => {
    expect(() => assertCanvaExportUrl(u)).toThrow();
  });
  it("reconnaît PNG, JPEG, PDF et refuse le reste", () => {
    expect(sniffMime(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))).toBe("image/png");
    expect(sniffMime(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]))).toBe("image/jpeg");
    expect(sniffMime(new TextEncoder().encode("%PDF-1.7"))).toBe("application/pdf");
    expect(sniffMime(new TextEncoder().encode("<svg"))).toBeNull();
  });
});

import { attachSocialVisual, needsCanvaImport } from "./social-visual-tools";

const POST = "11111111-1111-4111-8111-111111111111";
const PNG = (n: number) => new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, n]);

// Base en mémoire réduite aux appels de attachSocialVisual.
function fakeDb() {
  const tables: Record<string, Record<string, unknown>[]> = {
    social_posts: [{ id: POST, publication_status: "unscheduled", media_id: null, canva_design_id: null }],
    media: [],
    social_post_media: [],
  };
  const removed: string[] = [];
  let seq = 0;
  const from = (table: string) => {
    const filters: ((r: Record<string, unknown>) => boolean)[] = [];
    let op: { kind: "select" } | { kind: "delete" } | { kind: "insert"; row: Record<string, unknown> } | { kind: "update"; patch: Record<string, unknown> } = { kind: "select" };
    const rows = () => tables[table].filter((r) => filters.every((f) => f(r)));
    const run = () => {
      if (op.kind === "insert") {
        const row = { id: `m${++seq}`, ...op.row };
        tables[table].push(row);
        return [row];
      }
      if (op.kind === "delete") {
        const hit = rows();
        tables[table] = tables[table].filter((r) => !hit.includes(r));
        return hit;
      }
      if (op.kind === "update") {
        const patch = op.patch;
        const hit = rows();
        hit.forEach((r) => {
          const oldUrl = r.canva_url;
          Object.assign(r, patch);
          // Trigger actif : un changement de lien court efface même un ID inclus dans l'UPDATE.
          if (table === "social_posts" && "canva_url" in patch && r.canva_url !== oldUrl) {
            r.canva_design_id = typeof r.canva_url === "string"
              ? r.canva_url.match(/\/design\/(D[A-Za-z0-9_-]+)/)?.[1] ?? null
              : null;
          }
        });
        return hit;
      }
      return rows();
    };
    const q = {
      select: () => q,
      insert: (row: Record<string, unknown>) => { op = { kind: "insert", row }; return q; },
      update: (patch: Record<string, unknown>) => { op = { kind: "update", patch }; return q; },
      delete: () => { op = { kind: "delete" }; return q; },
      eq: (c: string, v: unknown) => { filters.push((r) => r[c] === v); return q; },
      like: (c: string, v: string) => { filters.push((r) => typeof r[c] === "string" && (r[c] as string).startsWith(v.replace(/%$/, ""))); return q; },
      neq: (c: string, v: unknown) => { filters.push((r) => r[c] !== v); return q; },
      order: () => q,
      limit: () => q,
      maybeSingle: async () => ({ data: run()[0] ?? null, error: null }),
      single: async () => ({ data: run()[0], error: null }),
      then: (res: (v: unknown) => void) => res({ data: run(), error: null }),
    };
    return q;
  };
  const storage = {
    from: () => ({
      upload: async () => ({ error: null }),
      getPublicUrl: (path: string) => ({ data: { publicUrl: `https://x.supabase.co/storage/v1/object/public/media/${path}` } }),
      remove: async (paths: string[]) => { removed.push(...paths); return { error: null }; },
    }),
  };
  // Miroir de set_social_post_media : série 1..n, couverture = image 1.
  const rpc = async (name: string, args: { p_post_id: string; p_media_ids: string[] }) => {
    if (name !== "set_social_post_media") throw new Error(name);
    tables.social_post_media = tables.social_post_media.filter((r) => r.post_id !== args.p_post_id);
    args.p_media_ids.forEach((m, i) => tables.social_post_media.push({ id: `l${++seq}`, post_id: args.p_post_id, media_id: m, position: i + 1 }));
    const post = tables.social_posts.find((r) => r.id === args.p_post_id);
    if (!post) throw new Error("Déclinaison introuvable");
    post.media_id = args.p_media_ids[0] ?? null;
    return { data: args.p_media_ids, error: null };
  };
  return { db: { from, storage, rpc }, tables, removed };
}

const fetchPng = (n: number) => (async () => new Response(PNG(n), { status: 200 })) as unknown as typeof fetch;
const URL_OK = "https://export-download.canva.com/a/x.png";

describe("attachSocialVisual : dédoublonnage Canva", () => {
  it("deux exports du même design : un seul média, remplacé", async () => {
    const { db, tables, removed } = fakeDb();
    const first = JSON.parse(await attachSocialVisual(db, { post_id: POST, source_url: URL_OK, canva_design_id: "DAHcYQPAEP8" }, null, () => {}, fetchPng(1)));
    expect(first).toMatchObject({ reused: false, replaced: false });
    expect(tables.media[0].source_ref).toBe("canva:DAHcYQPAEP8");
    expect(tables.social_posts[0].canva_design_id).toBe("DAHcYQPAEP8");
    const oldUrl = tables.media[0].file_url as string;
    await new Promise((r) => setTimeout(r, 2));
    const second = JSON.parse(await attachSocialVisual(db, { post_id: POST, source_url: URL_OK, canva_design_id: "DAHcYQPAEP8" }, null, () => {}, fetchPng(2)));
    expect(second).toMatchObject({ media_id: first.media_id, replaced: true, reused: false });
    expect(tables.media).toHaveLength(1);
    expect(tables.media[0].file_url).not.toBe(oldUrl);
    expect(removed).toEqual([oldUrl.split("/public/media/")[1]]);
  });

  it("une autre page du design crée un autre média", async () => {
    const { db, tables } = fakeDb();
    await attachSocialVisual(db, { post_id: POST, source_url: URL_OK, canva_design_id: "DAH1" }, null, () => {}, fetchPng(1));
    const r = JSON.parse(await attachSocialVisual(db, { post_id: POST, source_url: URL_OK, canva_design_id: "DAH1", page: 2 }, null, () => {}, fetchPng(2)));
    expect(r.replaced).toBe(false);
    expect(tables.media.map((m) => m.source_ref)).toEqual(["canva:DAH1", "canva:DAH1:2"]);
  });

  it("sans design : sha256 en secours", async () => {
    const { db, tables } = fakeDb();
    await attachSocialVisual(db, { post_id: POST, source_url: URL_OK }, null, () => {}, fetchPng(1));
    const r = JSON.parse(await attachSocialVisual(db, { post_id: POST, source_url: URL_OK }, null, () => {}, fetchPng(1)));
    expect(r).toMatchObject({ reused: true, replaced: false });
    expect(tables.media).toHaveLength(1);
    expect(tables.media[0].source_ref).toBeNull();
  });

  it("refuse une URL hors export-download.canva.com", async () => {
    const { db } = fakeDb();
    await expect(attachSocialVisual(db, { post_id: POST, source_url: "https://www.canva.com/design/DAH1/edit" }, null, () => {}, fetchPng(1))).rejects.toThrow();
  });
});

describe("needsCanvaImport", () => {
  const base = { id: "p", media_id: null, canva_url: "https://www.canva.com/design/DAH1/edit", canva_design_id: "DAH1", media_source_ref: null };
  it("lien sans fichier", () => expect(needsCanvaImport(base)).toBe("missing_file"));
  it("fichier du même design", () => expect(needsCanvaImport({ ...base, media_id: "m", media_source_ref: "canva:DAH1:2" })).toBeNull());
  it("lien changé", () => expect(needsCanvaImport({ ...base, media_id: "m", media_source_ref: "canva:DAH0" })).toBe("link_changed"));
  it("fichier Médiathèque sans origine Canva : rien", () => expect(needsCanvaImport({ ...base, media_id: "m" })).toBeNull());
  it("sans lien : rien", () => expect(needsCanvaImport({ ...base, canva_url: null })).toBeNull());
});

describe("attachSocialVisual : conservation de l'ID après canva_url", () => {
  it.each(["source_url", "source_urls"] as const)("%s conserve l'ID fourni sur un lien court nouveau", async (kind) => {
    const { db, tables } = fakeDb();
    const source = kind === "source_url" ? { source_url: URL_OK } : { source_urls: [URL_OK, URL_OK] };
    await attachSocialVisual(db, { post_id: POST, ...source, canva_design_id: "DAHcZwXFVSk", canva_url: "https://www.canva.com/d/short-link" }, null, () => {}, fetchPng(1));
    expect(tables.social_posts[0].canva_design_id).toBe("DAHcZwXFVSk");
    expect(needsCanvaImport({ ...tables.social_posts[0], media_source_ref: tables.media[0].source_ref } as Parameters<typeof needsCanvaImport>[0])).toBeNull();
  });

  it.each(["source_url", "source_urls"] as const)("%s conserve aussi l'ID déjà présent lors du changement de lien", async (kind) => {
    const { db, tables } = fakeDb();
    tables.social_posts[0].canva_design_id = "DAHcZwXFVSk";
    tables.social_posts[0].canva_url = "https://www.canva.com/d/old-link";
    const source = kind === "source_url" ? { source_url: URL_OK } : { source_urls: [URL_OK] };
    await attachSocialVisual(db, { post_id: POST, ...source, canva_design_id: "DAHcZwXFVSk", canva_url: "https://www.canva.com/d/new-link" }, null, () => {}, fetchPng(1));
    expect(tables.social_posts[0].canva_design_id).toBe("DAHcZwXFVSk");
  });

  it("remplace un ancien ID par l'ID explicitement fourni", async () => {
    const { db, tables } = fakeDb();
    tables.social_posts[0].canva_design_id = "DAHold";
    tables.social_posts[0].canva_url = "https://www.canva.com/d/unchanged";
    await attachSocialVisual(db, { post_id: POST, source_urls: [URL_OK], canva_design_id: "DAHnew", canva_url: "https://www.canva.com/d/unchanged" }, null, () => {}, fetchPng(1));
    expect(tables.social_posts[0].canva_design_id).toBe("DAHnew");
  });

  it("sans ID explicite, un nouveau lien court ne conserve pas l'ancien ID", async () => {
    const { db, tables } = fakeDb();
    tables.social_posts[0].canva_design_id = "DAHold";
    tables.social_posts[0].canva_url = "https://www.canva.com/d/old";
    await attachSocialVisual(db, { post_id: POST, source_urls: [URL_OK], canva_url: "https://www.canva.com/d/new" }, null, () => {}, fetchPng(1));
    expect(tables.social_posts[0].canva_design_id).toBeNull();
  });
});

describe("attachSocialVisual : carrousel (source_urls)", () => {
  const urls = (n: number) => Array.from({ length: n }, (_, i) => `https://export-download.canva.com/a/${i + 1}.png`);
  const fetchSeq = (seed: number) => {
    let i = 0;
    return (async () => new Response(PNG(seed * 10 + ++i), { status: 200 })) as unknown as typeof fetch;
  };
  const series = (tables: Record<string, Record<string, unknown>[]>) =>
    [...tables.social_post_media].sort((a, b) => (a.position as number) - (b.position as number)).map((r) => r.media_id);

  it("une image par page, dans l'ordre, couverture = page 1", async () => {
    const { db, tables } = fakeDb();
    const r = JSON.parse(await attachSocialVisual(db, { post_id: POST, source_urls: urls(3), canva_design_id: "DAH1" }, null, () => {}, fetchSeq(1)));
    expect(r.image_count).toBe(3);
    expect(tables.media.map((m) => m.source_ref)).toEqual(["canva:DAH1:1", "canva:DAH1:2", "canva:DAH1:3"]);
    expect(series(tables)).toEqual(r.images.map((i: { media_id: string }) => i.media_id));
    expect(tables.social_posts[0].media_id).toBe(r.images[0].media_id);
  });

  it("réexport plus court : remplacement en place et pages en trop supprimées", async () => {
    const { db, tables, removed } = fakeDb();
    const first = JSON.parse(await attachSocialVisual(db, { post_id: POST, source_urls: urls(3), canva_design_id: "DAH1" }, null, () => {}, fetchSeq(1)));
    await new Promise((res) => setTimeout(res, 2));
    const second = JSON.parse(await attachSocialVisual(db, { post_id: POST, source_urls: urls(2), canva_design_id: "DAH1" }, null, () => {}, fetchSeq(2)));
    expect(second.replaced).toBe(true);
    expect(second.images.map((i: { media_id: string }) => i.media_id)).toEqual(first.images.slice(0, 2).map((i: { media_id: string }) => i.media_id));
    expect(second.removed_media_ids).toEqual([first.images[2].media_id]);
    expect(tables.media).toHaveLength(2);
    expect(series(tables)).toHaveLength(2);
    expect(removed).toHaveLength(3);
  });

  it("réexport plus long : pages ajoutées", async () => {
    const { db, tables } = fakeDb();
    await attachSocialVisual(db, { post_id: POST, source_urls: urls(1), canva_design_id: "DAH1" }, null, () => {}, fetchSeq(1));
    const r = JSON.parse(await attachSocialVisual(db, { post_id: POST, source_urls: urls(3), canva_design_id: "DAH1" }, null, () => {}, fetchSeq(2)));
    expect(r.images.map((i: { replaced: boolean }) => i.replaced)).toEqual([true, false, false]);
    expect(series(tables)).toHaveLength(3);
  });

  it("enregistre canva_url et refuse un lien hors canva.com", async () => {
    const { db, tables } = fakeDb();
    await attachSocialVisual(db, { post_id: POST, source_urls: urls(1), canva_url: "https://www.canva.com/design/DAH1/edit" }, null, () => {}, fetchSeq(1));
    expect(tables.social_posts[0].canva_url).toBe("https://www.canva.com/design/DAH1/edit");
    await expect(attachSocialVisual(db, { post_id: POST, source_urls: urls(1), canva_url: "https://evil.com/design/DAH1" }, null, () => {}, fetchSeq(1))).rejects.toThrow("canva_url");
  });

  it("refuse source_url et source_urls ensemble, une URL hors Canva et une déclinaison publiée", async () => {
    const { db, tables } = fakeDb();
    await expect(attachSocialVisual(db, { post_id: POST, source_url: URL_OK, source_urls: urls(1) }, null, () => {}, fetchSeq(1))).rejects.toThrow();
    await expect(attachSocialVisual(db, { post_id: POST, source_urls: [URL_OK, "https://evil.com/x.png"] }, null, () => {}, fetchSeq(1))).rejects.toThrow();
    tables.social_posts[0].publication_status = "published";
    await expect(attachSocialVisual(db, { post_id: POST, source_urls: urls(2) }, null, () => {}, fetchSeq(1))).rejects.toThrow("publiée");
    expect(tables.media).toHaveLength(0);
  });
});
