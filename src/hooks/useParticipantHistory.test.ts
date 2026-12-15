import { describe, expect, it, vi } from "vitest";
import { act, renderHook } from "@testing-library/react";

const rows = Array.from({ length: 1500 }, (_, i) => ({
  id: `p${i}`,
  email: `p${i}@exemple.fr`,
  first_name: i === 1400 ? "Léo" : "Lia",
  last_name: "Test",
  company: null,
  training_id: "t1",
  added_at: "2026-01-01",
  trainings: null,
}));

vi.mock("@/integrations/supabase/client", () => {
  const builder = (table: string) => {
    let email: string | null = null;
    const b: any = {
      select: () => b,
      order: () => b,
      or: () => b,
      ilike: () => b,
      in: () => b,
      eq: (col: string, value: string) => {
        if (col === "email") email = value;
        return b;
      },
      range: (from: number, to: number) => Promise.resolve({ data: rows.slice(from, to + 1), error: null }),
      then: (resolve: (v: unknown) => void) =>
        resolve({
          data: table === "training_participants" ? rows.filter((r) => r.email === email) : [],
          error: null,
        }),
    };
    return b;
  };
  return { supabase: { from: builder } };
});

import { useParticipantHistory } from "./useParticipantHistory";

describe("useParticipantHistory", () => {
  it("retrouve un prénom court situé au-delà des 1000 premiers candidats", async () => {
    const { result } = renderHook(() => useParticipantHistory());
    await act(async () => {
      await result.current.search("leo");
    });
    expect(result.current.error).toBeNull();
    expect(result.current.history?.email).toBe("p1400@exemple.fr");
  });
});
