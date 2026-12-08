import { describe, it, expect } from "vitest";
import { academyIllustration, academyIllustrations, lessonIllustrationTheme, showLessonIntro } from "./academyIllustrations";

describe("Sélection des illustrations Academy", () => {
  it("réserve les pictos d’action aux exercices et quiz", () => {
    expect(lessonIllustrationTheme("Pause", "quiz", true)).toBe("action");
    expect(lessonIllustrationTheme("Votre exercice", "text", false)).toBe("action");
  });
  it("sélectionne les ressources pour un document", () => {
    expect(lessonIllustrationTheme("Guide", "file", true)).toBe("ressources");
  });
  it("reconnaît le thème sans accents ni casse", () => {
    expect(lessonIllustrationTheme("COMMUNAUTÉ", "text", false)).toBe("communaute");
  });
  it("distingue les premières leçons et les lectures suivantes", () => {
    expect(lessonIllustrationTheme("Le cadre", "text", true)).toBe("parcours");
    expect(lessonIllustrationTheme("Le cadre", "text", false)).toBe("comprendre");
  });
  it("garde le même picto pour la même leçon", () => {
    expect(academyIllustration("action", "lesson-19")).toBe(academyIllustrations.action[2]);
    expect(academyIllustration("action", "lesson-20")).toBe(academyIllustrations.action[0]);
  });
  it("réserve l’accroche aux débuts de module et introductions", () => {
    expect(showLessonIntro("Introduction", false)).toBe(true);
    expect(showLessonIntro("Bienvenue", false)).toBe(true);
    expect(showLessonIntro("Cadre", true)).toBe(true);
    expect(showLessonIntro("Cadre", false)).toBe(false);
  });
});
