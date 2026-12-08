import { describe, expect, it } from "vitest";
import { isStrongPassword, WEAK_PASSWORD_MESSAGE, weakPasswordBody } from "./password-policy.ts";
import { validatePassword } from "../../../src/lib/passwordValidation";

describe("règle de mot de passe côté serveur", () => {
  it.each([
    ["simple", "motdepasse"],
    ["trop court", "Ab1!xyz"],
    ["sans majuscule", "abcdef1!"],
    ["sans minuscule", "ABCDEF1!"],
    ["sans chiffre", "Abcdefg!"],
    ["sans symbole", "Abcdefg1"],
    ["absent", undefined],
  ])("refuse un mot de passe %s", (_label, password) => {
    expect(isStrongPassword(password)).toBe(false);
  });

  it("accepte 8 caractères avec majuscule, minuscule, chiffre et symbole", () => {
    expect(isStrongPassword("Abcdef1!")).toBe(true);
  });

  it("le refus annonce la règle complète", () => {
    expect(weakPasswordBody().error).toBe("weak_password");
    for (const word of ["8 caractères", "majuscule", "minuscule", "chiffre", "symbole"]) {
      expect(WEAK_PASSWORD_MESSAGE).toContain(word);
    }
  });

  it("décide comme le formulaire", () => {
    for (const password of ["motdepasse", "Ab1!xyz", "abcdef1!", "ABCDEF1!", "Abcdefg!", "Abcdefg1", "Abcdef1!", "Phrase de 4 mots ?", "Été2026-ok"]) {
      expect(isStrongPassword(password)).toBe(validatePassword(password).isValid);
    }
  });
});
