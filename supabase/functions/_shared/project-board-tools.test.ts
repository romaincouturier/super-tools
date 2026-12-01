import { describe, expect, it } from "vitest";
import { createProjectAction } from "./project-board-tools.ts";

function fakeSupabase(inserted: Record<string, unknown>[]) {
  const chain = (table: string): any => {
    const q: any = {
      select: () => q, eq: () => q, order: () => q,
      limit: async () => ({ data: [] }),
      insert: (row: Record<string, unknown>) => { inserted.push(row); return q; },
      single: async () => ({ data: { id: "a1", ...inserted[0] }, error: null }),
      then: (r: any) => r(table === "supertilt_columns"
        ? { data: [{ id: "c1", name: "À faire", position: 0 }] }
        : { data: [{ user_id: "u2", display_name: "Romain Couturier", email: "r@x.fr" }], error: null }),
    };
    return q;
  };
  return { from: chain } as any;
}

describe("createProjectAction", () => {
  it("renseigne user_id avec l'utilisateur MCP et résout assigned_to", async () => {
    const inserted: Record<string, unknown>[] = [];
    await createProjectAction(fakeSupabase(inserted), { board: "transverse", title: "T", assigned_to: "romain couturier" }, async () => {}, "u1");
    expect(inserted[0].user_id).toBe("u1");
    expect(inserted[0].assigned_to).toBe("Romain Couturier");
  });
  it("refuse sans utilisateur MCP", async () => {
    const inserted: Record<string, unknown>[] = [];
    await expect(createProjectAction(fakeSupabase(inserted), { board: "transverse", title: "T" }, async () => {}, null)).rejects.toThrow("Utilisateur MCP");
    expect(inserted).toHaveLength(0);
  });
});
