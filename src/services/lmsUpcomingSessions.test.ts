import { beforeEach, describe, expect, it, vi } from "vitest";

const restRpc = vi.fn();

// Comme le vrai client : rpc dépend de `this`, un appel détaché plante.
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    rest: { rpc: (...a: unknown[]) => restRpc(...a) },
    rpc(this: { rest: { rpc: (...a: unknown[]) => unknown } }, ...a: unknown[]) {
      return this.rest.rpc(...a);
    },
  },
}));

import { fetchLmsUpcomingSessions } from "./lmsUpcomingSessions";

const session = { session_id: "s1", start_date: "2027-01-28", end_date: "2027-01-29", day_dates: null, city: "Lyon", is_full: false };

describe("fetchLmsUpcomingSessions", () => {
  beforeEach(() => {
    restRpc.mockReset();
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  it("renvoie les sessions et le lien du programme", async () => {
    restRpc.mockImplementation((fn: string) =>
      Promise.resolve(fn === "get_lms_upcoming_sessions" ? { data: [session], error: null } : { data: "https://exemple.fr/p", error: null }),
    );
    await expect(fetchLmsUpcomingSessions(["c1"], 4)).resolves.toEqual({ sessions: [session], pageUrl: "https://exemple.fr/p" });
    expect(restRpc).toHaveBeenCalledWith("get_lms_upcoming_sessions", { _catalog_ids: ["c1"], _max_items: 4 });
  });

  it("affiche les dates même si le lien du programme échoue", async () => {
    restRpc.mockImplementation((fn: string) =>
      fn === "get_lms_upcoming_sessions" ? Promise.resolve({ data: [session], error: null }) : Promise.resolve({ data: null, error: { message: "refusé" } }),
    );
    await expect(fetchLmsUpcomingSessions(["c1"], 4)).resolves.toEqual({ sessions: [session], pageUrl: null });

    restRpc.mockImplementation((fn: string) =>
      fn === "get_lms_upcoming_sessions" ? Promise.resolve({ data: [session], error: null }) : Promise.reject(new Error("réseau")),
    );
    await expect(fetchLmsUpcomingSessions(["c1"], 4)).resolves.toEqual({ sessions: [session], pageUrl: null });
  });

  it("échoue si la lecture des dates échoue", async () => {
    restRpc.mockImplementation((fn: string) =>
      Promise.resolve(fn === "get_lms_upcoming_sessions" ? { data: null, error: { message: "boom" } } : { data: null, error: null }),
    );
    await expect(fetchLmsUpcomingSessions(["c1"], 4)).rejects.toEqual({ message: "boom" });
  });
});
