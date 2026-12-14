import { describe, expect, it } from "vitest";
import { fetchTrainingConventions } from "./daily-data-fetchers.ts";
import { buildParticipantRequest } from "./participant-tools.ts";

function fakeSupabase(rows: Record<string, unknown[]>) {
  return {
    from(table: string) {
      const result = Promise.resolve({ data: rows[table] ?? [], error: null });
      const chain: Record<string, unknown> = { then: result.then.bind(result) };
      for (const m of ["select", "gt", "or", "in", "eq"]) chain[m] = () => chain;
      return chain;
    },
  };
}

const base = { start_date: "2099-03-01", assigned_to: null, is_cancelled: false, is_free: false, sponsor_email: "s@ex.fr", signed_convention_urls: [] };
const intra = { ...base, format_formation: "intra", session_type: "intra", convention_file_url: null };
const inter = { ...base, format_formation: "inter-entreprises", session_type: "inter", convention_file_url: null };
const participant = (training_id: string, convention_file_url: string | null) => ({
  id: `p-${training_id}`, training_id, first_name: "Emma", last_name: "Roy", email: "emma@ex.fr",
  convention_file_url, signed_convention_url: null, sponsor_email: "s@ex.fr", payment_mode: "invoice",
});

describe("conventions des formations exclues du BPF et de l'audit", () => {
  it("ne signale ni convention à générer ni convention non signée", async () => {
    const db = fakeSupabase({
      trainings: [
        { ...intra, id: "intra-excl", training_name: "Intra exclue", excluded_from_bpf_and_audit: true },
        { ...intra, id: "intra-sent-excl", training_name: "Intra exclue envoyée", convention_file_url: "https://x/c.pdf", excluded_from_bpf_and_audit: true },
        { ...inter, id: "inter-excl", training_name: "Inter exclue", excluded_from_bpf_and_audit: true },
        { ...inter, id: "inter-unsigned-excl", training_name: "Inter exclue non signée", excluded_from_bpf_and_audit: true },
      ],
      training_participants: [participant("inter-excl", null), participant("inter-unsigned-excl", "https://x/p.pdf")],
    });
    // deno-lint-ignore no-explicit-any
    expect(await fetchTrainingConventions(db as any, "2026-12-14")).toEqual([]);
  });

  it("continue de signaler les formations soumises à convention", async () => {
    const db = fakeSupabase({
      trainings: [
        { ...intra, id: "intra", training_name: "Intra", excluded_from_bpf_and_audit: false },
        { ...intra, id: "intra-sent", training_name: "Intra envoyée", convention_file_url: "https://x/c.pdf", excluded_from_bpf_and_audit: false },
        { ...inter, id: "inter", training_name: "Inter" },
        { ...inter, id: "inter-unsigned", training_name: "Inter non signée", excluded_from_bpf_and_audit: null },
      ],
      training_participants: [participant("inter", null), participant("inter-unsigned", "https://x/p.pdf")],
    });
    // deno-lint-ignore no-explicit-any
    const items = await fetchTrainingConventions(db as any, "2026-12-14");
    expect(items.map((i) => [i.trainingId, i.issue])).toEqual([
      ["intra", "not_generated"],
      ["intra-sent", "not_signed"],
      ["inter", "not_generated"],
      ["inter-unsigned", "not_signed"],
    ]);
  });

  it("n'annonce aucune convention automatique à l'ajout d'un participant", async () => {
    const TID = "11111111-1111-1111-1111-111111111111";
    const training = { id: TID, training_name: "Facilitation", start_date: "2099-01-10", end_date: "2099-01-11", format_formation: "inter-entreprises", session_type: "inter", is_free: false, catalog_id: "c", client_name: null, is_cancelled: false };
    const db = (t: Record<string, unknown>) => ({
      from: (table: string) => {
        const chain: Record<string, unknown> = {};
        const self = () => chain;
        Object.assign(chain, { select: self, eq: self, ilike: self, order: () => Promise.resolve({ data: [], error: null }) });
        chain.maybeSingle = () => Promise.resolve({ data: t, error: null });
        chain.limit = () => Promise.resolve({ data: [], error: null });
        void table;
        return chain;
      },
    });
    const normal = await buildParticipantRequest(db(training), { training_id: TID, email: "a@b.fr" });
    expect(normal.effects.join(" ")).toContain("convention");
    expect(normal.warnings.join(" ")).toContain("convention");
    const excluded = await buildParticipantRequest(db({ ...training, excluded_from_bpf_and_audit: true }), { training_id: TID, email: "a@b.fr" });
    expect(excluded.effects.join(" ")).not.toContain("convention");
    expect(excluded.warnings.join(" ")).not.toContain("convention");
  });
});
