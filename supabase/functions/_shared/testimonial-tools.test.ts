import { describe, expect, it } from "vitest";
import { createTestimonialFromTranscript } from "./testimonial-tools";

type Row = Record<string, unknown>;
function fakeDb(tables: Record<string, Row[]>) {
  const inserted: Row[] = [];
  const from = (table: string) => {
    const filters: [string, unknown][] = [];
    let payload: Row | null = null;
    const rows = () => (tables[table] ?? []).filter((r) => filters.every(([k, v]) => r[k] === v));
    const b: any = {
      select: () => b, eq: (k: string, v: unknown) => { filters.push([k, v]); return b; }, limit: () => b,
      insert: (p: Row) => { payload = p; inserted.push(p); return b; },
      maybeSingle: async () => ({ data: rows()[0] ?? null, error: null }),
      single: async () => ({ data: { id: "new", ...payload }, error: null }),
      then: (res: (v: unknown) => unknown) => res({ data: rows(), error: null }),
    };
    return b;
  };
  return { db: { from } as any, inserted };
}
const tx = { id: "11111111-1111-4111-8111-111111111111", source: "google_drive", external_id: "drv1", title: "Témoignage - Formation - Jane Doe - Xarvio.mp4", raw_text: "Bonjour", status: "ready" };
const deps = (ai = { client_name: "", company: "", service_type: "" }) => ({
  parseFilename: (n: string) => n.startsWith("Témoignage") ? { service_type: "Formation", client_name: "Jane Doe", company: "Xarvio" } : { client_name: "", company: "", service_type: "" },
  extractMeta: async () => ai,
});

describe("createTestimonialFromTranscript", () => {
  it("reprend texte, fichier Drive et nom de fichier, en attente de validation", async () => {
    const { db, inserted } = fakeDb({ transcripts: [tx], testimonials: [] });
    const res = await createTestimonialFromTranscript(db, { transcript_id: tx.id }, deps());
    expect(res.status).toBe("created");
    expect(inserted[0]).toMatchObject({ raw_transcript: "Bonjour", drive_file_id: "drv1", drive_file_name: tx.title, client_name: "Jane Doe", company: "Xarvio", status: "pending_review", published_at: null, source_transcript_id: tx.id });
  });
  it("refuse un doublon par fichier Drive et renvoie l'existant", async () => {
    const { db, inserted } = fakeDb({ transcripts: [tx], testimonials: [{ id: "old", drive_file_id: "drv1" }] });
    const res = await createTestimonialFromTranscript(db, { transcript_id: tx.id }, deps());
    expect(res).toMatchObject({ status: "already_exists", reason: "drive_file_id", testimonial: { id: "old" } });
    expect(inserted).toHaveLength(0);
  });
  it("refuse un doublon par transcript", async () => {
    const { db } = fakeDb({ transcripts: [tx], testimonials: [{ id: "old", source_transcript_id: tx.id }] });
    expect((await createTestimonialFromTranscript(db, { transcript_id: tx.id }, deps())).status).toBe("already_exists");
  });
  it("complète par l'IA seulement les champs manquants", async () => {
    const other = { ...tx, source: "fireflies", external_id: "ff", title: "Call" };
    const { db, inserted } = fakeDb({ transcripts: [other], testimonials: [] });
    await createTestimonialFromTranscript(db, { transcript_id: tx.id, company: "URSSAF" }, deps({ client_name: "Ana", company: "IA Co", service_type: "Coaching" }));
    expect(inserted[0]).toMatchObject({ client_name: "Ana", company: "URSSAF", service_type: "Coaching", drive_file_id: null });
  });
});
