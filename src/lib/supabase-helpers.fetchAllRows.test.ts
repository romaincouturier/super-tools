import { describe, expect, it, vi } from "vitest";

vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));

import { fetchAllRows } from "./supabase-helpers";

const source = (total: number) => (from: number, to: number) =>
  Promise.resolve({
    data: Array.from({ length: Math.max(0, Math.min(total, to + 1) - from) }, (_, i) => ({ id: from + i })),
    error: null,
  });

describe("fetchAllRows", () => {
  it("lit toutes les lignes au-delà du plafond de 1000", async () => {
    const { data, error } = await fetchAllRows(source(1107));
    expect(error).toBeNull();
    expect(data).toHaveLength(1107);
    expect(new Set(data.map((r) => r.id)).size).toBe(1107);
  });

  it("s'arrête sur un multiple exact de la taille de page", async () => {
    const build = vi.fn(source(2000));
    const { data } = await fetchAllRows(build);
    expect(data).toHaveLength(2000);
    expect(build).toHaveBeenCalledTimes(3);
  });

  it("remonte l'erreur d'une page", async () => {
    const { error } = await fetchAllRows((from) =>
      from === 0 ? source(1500)(0, 999) : Promise.resolve({ data: null, error: { message: "boom" } }),
    );
    expect(error).toEqual({ message: "boom" });
  });
});
