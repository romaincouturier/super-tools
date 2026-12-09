import { describe, it, expect } from "vitest";
import { ANONYMOUS_LEARNER, authorDisplayName, authorInitialsFromPost, shortLearnerName, shortenFullName } from "./authorDisplay";

describe("nom affiché côté apprenant", () => {
  it("affiche le prénom et l'initiale du nom", () => {
    expect(shortLearnerName("Isabelle", "Garnier")).toBe("Isabelle G.");
    expect(shortLearnerName("Jean-Pierre", "de La Fontaine")).toBe("Jean-Pierre D.");
    expect(shortLearnerName("Isabelle", null)).toBe("Isabelle");
  });

  it("n'affiche jamais un morceau d'adresse quand le nom est inconnu", () => {
    expect(authorDisplayName("isabelle.garnier@exemple.fr", null, null)).toBe(ANONYMOUS_LEARNER);
    expect(authorInitialsFromPost("isabelle.garnier@exemple.fr", null, null)).toBe("·");
  });

  it("abrège un nom complet déjà enregistré", () => {
    expect(shortenFullName("Isabelle Garnier")).toBe("Isabelle G.");
    expect(shortenFullName("Isabelle G.")).toBe("Isabelle G.");
    expect(shortenFullName("isabelle@exemple.fr")).toBeNull();
    expect(shortenFullName(null)).toBeNull();
  });

  it("déduit les initiales d'un nom déjà abrégé", () => {
    expect(authorInitialsFromPost("", "Isabelle G.", null)).toBe("IG");
  });
});
