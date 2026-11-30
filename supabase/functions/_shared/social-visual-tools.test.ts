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
  };
  const removed: string[] = [];
  let seq = 0;
  const from = (table: string) => {
    const filters: ((r: Record<string, unknown>) => boolean)[] = [];
    let op: { kind: "select" } | { kind: "insert"; row: Record<string, unknown> } | { kind: "update"; patch: Record<string, unknown> } = { kind: "select" };
    const rows = () => tables[table].filter((r) => filters.every((f) => f(r)));
    const run = () => {
      if (op.kind === "insert") {
        const row = { id: `m${++seq}`, ...op.row };
        tables[table].push(row);
        return [row];
      }
      if (op.kind === "update") {
        const patch = op.patch;
        const hit = rows();
        hit.forEach((r) => Object.assign(r, patch));
        return hit;
      }
      return rows();
    };
    const q = {
      select: () => q,
      insert: (row: Record<string, unknown>) => { op = { kind: "insert", row }; return q; },
      update: (patch: Record<string, unknown>) => { op = { kind: "update", patch }; return q; },
      eq: (c: string, v: unknown) => { filters.push((r) => r[c] === v); return q; },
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
  return { db: { from, storage }, tables, removed };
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
