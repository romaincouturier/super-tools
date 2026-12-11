import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { formatAnnouncedDuration, parseAnnouncedDuration } from "./lmsCourseMeta";

describe("durée annoncée d'un cours", () => {
  it("n'affiche rien quand la durée vaut 0 ou est inconnue", () => {
    expect(formatAnnouncedDuration(0)).toBeNull();
    expect(formatAnnouncedDuration(null)).toBeNull();
    expect(formatAnnouncedDuration(undefined)).toBeNull();
    expect(formatAnnouncedDuration(-5)).toBeNull();
  });
  it("affiche les minutes sous 60 minutes", () => {
    expect(formatAnnouncedDuration(10)).toBe("10 min");
    expect(formatAnnouncedDuration(59)).toBe("59 min");
  });
  it("affiche les heures, avec les minutes restantes, à partir de 60 minutes", () => {
    expect(formatAnnouncedDuration(60)).toBe("1 h");
    expect(formatAnnouncedDuration(120)).toBe("2 h");
    expect(formatAnnouncedDuration(90)).toBe("1 h 30");
    expect(formatAnnouncedDuration(125)).toBe("2 h 05");
  });
  it("accepte un entier de 0 à 1440, vide = 0", () => {
    expect(parseAnnouncedDuration("")).toBe(0);
    expect(parseAnnouncedDuration(" 10 ")).toBe(10);
    expect(parseAnnouncedDuration("1440")).toBe(1440);
  });
  it("refuse négatif, décimal, texte et plus de 1440", () => {
    for (const raw of ["-1", "1.5", "1,5", "dix", "1441", "1e2"]) expect(parseAnnouncedDuration(raw)).toBeNull();
  });
});

describe("rappel de démarrage : durée annoncée seulement", () => {
  it("ne recalcule plus la durée à partir des leçons", () => {
    const source = readFileSync("supabase/functions/process-free-course-start-reminders/index.ts", "utf8");
    expect(source).not.toContain("estimated_minutes");
    expect(source).not.toContain("lms_lessons");
  });
});
