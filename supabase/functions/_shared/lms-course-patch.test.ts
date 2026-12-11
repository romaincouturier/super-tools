import { describe, expect, it, vi } from "vitest";

vi.mock("./supabase-client.ts", () => ({ getSupabaseClient: () => { throw new Error("no db in this test"); } }));

import { PUBLIC_TAGLINE_MAX, validateCoursePatch } from "./lms-tools.ts";

describe("update_lms_course : accroche publique", () => {
  it("accepte une accroche et la nettoie", () => {
    expect(validateCoursePatch({ public_tagline: "  Apprenez la météo\nintérieure.  " })).toEqual({ public_tagline: "Apprenez la météo intérieure." });
  });
  it("vide l'accroche avec null ou une chaîne vide", () => {
    expect(validateCoursePatch({ public_tagline: null })).toEqual({ public_tagline: null });
    expect(validateCoursePatch({ public_tagline: "   " })).toEqual({ public_tagline: null });
  });
  it("refuse plus de 240 caractères", () => {
    expect(PUBLIC_TAGLINE_MAX).toBe(240);
    expect(validateCoursePatch({ public_tagline: "a".repeat(240) }).public_tagline).toHaveLength(240);
    expect(() => validateCoursePatch({ public_tagline: "a".repeat(241) })).toThrow(/at most 240/);
  });
  it("refuse une valeur non textuelle et la description interne", () => {
    expect(() => validateCoursePatch({ public_tagline: 12 })).toThrow(/string or null/);
    expect(() => validateCoursePatch({ description: "x" })).toThrow(/not allowed/);
  });
});

describe("update_lms_course : durée annoncée", () => {
  it("accepte un entier de 0 à 1440", () => {
    expect(validateCoursePatch({ estimated_duration_minutes: 0 })).toEqual({ estimated_duration_minutes: 0 });
    expect(validateCoursePatch({ estimated_duration_minutes: 10 })).toEqual({ estimated_duration_minutes: 10 });
    expect(validateCoursePatch({ estimated_duration_minutes: 1440 })).toEqual({ estimated_duration_minutes: 1440 });
  });
  it("refuse négatif, décimal, texte, null et plus de 1440", () => {
    for (const v of [-1, 1.5, "10", null, 1441]) {
      expect(() => validateCoursePatch({ estimated_duration_minutes: v })).toThrow(/between 0 and 1440/);
    }
  });
});
