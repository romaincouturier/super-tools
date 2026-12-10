import { describe, it, expect, vi } from "vitest";

const h = vi.hoisted(() => ({ value: null as unknown }));

vi.mock("react", async (orig) => ({
  ...(await orig<typeof import("react")>()),
  useContext: () => h.value,
}));

import { useSession, useHasAuthenticatedSession } from "./useSession";

describe("useSession", () => {
  it("rend l'état de session fourni par le provider", () => {
    const state = { user: { id: "u1" }, loading: false };
    h.value = state;

    expect(useSession()).toBe(state);
  });

  it("refuse d'être appelé hors du provider, plutôt que de rendre un état vide", () => {
    h.value = null;

    expect(() => useSession()).toThrow("useSession doit être utilisé dans un SessionProvider");
  });

  it("refuse aussi un contexte indéfini", () => {
    h.value = undefined;

    expect(() => useSession()).toThrow("useSession doit être utilisé dans un SessionProvider");
  });
});

describe("useHasAuthenticatedSession", () => {
  it("renvoie false tant que la session est en chargement, anonyme ou sans accès", () => {
    for (const status of ["loading", "anon", "none"] as const) {
      h.value = { status };
      expect(useHasAuthenticatedSession()).toBe(false);
    }
  });

  it("renvoie true pour un apprenant ou un membre staff authentifié", () => {
    for (const status of ["learner", "staff"] as const) {
      h.value = { status };
      expect(useHasAuthenticatedSession()).toBe(true);
    }
  });

  it("renvoie true hors SessionProvider (tests unitaires isolés)", () => {
    h.value = null;
    expect(useHasAuthenticatedSession()).toBe(true);
  });
});
