import { describe, expect, it } from "vitest";
import { updateTraining } from "./record-tools.ts";

const ID = "5959b8bf-dfc2-4725-a96f-1cca35d3817d";

function fakeDb(row: Record<string, unknown>) {
  const patches: Record<string, unknown>[] = [];
  const db = {
    from: () => ({
      select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: row, error: null }) }) }),
      update: (patch: Record<string, unknown>) => { patches.push(patch); return { eq: async () => ({ error: null }) }; },
    }),
  };
  return { db, patches };
}
const base = { id: ID, training_name: "Session", start_date: "2026-12-16", end_date: "2026-12-16", location: "Lyon", notes: "n", access_instructions: null, catalog_id: null };
const noop = async () => {};

describe("update_training : access_instructions", () => {
  it("ne modifie que les instructions d'accès et renvoie avant/après", async () => {
    const { db, patches } = fakeDb(base);
    // deno-lint-ignore no-explicit-any
    const out = JSON.parse(await updateTraining(db as any, { training_id: ID, access_instructions: "  Salle H206  " }, noop));
    expect(patches).toEqual([{ access_instructions: "Salle H206" }]);
    expect(out.before).toEqual({ access_instructions: null });
    expect(out.after).toEqual({ access_instructions: "Salle H206" });
  });

  it("vide le champ avec une chaîne vide", async () => {
    const { db, patches } = fakeDb({ ...base, access_instructions: "Ancien texte" });
    // deno-lint-ignore no-explicit-any
    const out = JSON.parse(await updateTraining(db as any, { training_id: ID, access_instructions: "" }, noop));
    expect(patches).toEqual([{ access_instructions: null }]);
    expect(out.before).toEqual({ access_instructions: "Ancien texte" });
  });
});
