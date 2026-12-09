import { describe, it, expect } from "vitest";
import { academyIllustration, academyIllustrations, customHeaderIllustration, isLearnerVisibleImageUrl, lessonIllustrationTheme, showLessonIntro } from "./academyIllustrations";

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
  it("utilise l’illustration d’en-tête du cours seulement si elle est renseignée", () => {
    expect(customHeaderIllustration({ header_illustration_url: " https://exemple.fr/picto.webp " })).toBe("https://exemple.fr/picto.webp");
    expect(customHeaderIllustration({ header_illustration_url: "" })).toBeNull();
    expect(customHeaderIllustration({ header_illustration_url: "javascript:alert(1)" })).toBeNull();
    expect(customHeaderIllustration({})).toBeNull();
    expect(customHeaderIllustration(null)).toBeNull();
  });
  it("écarte les images de la médiathèque que les apprenant·es ne peuvent pas charger", () => {
    expect(isLearnerVisibleImageUrl("https://x.supabase.co/storage/v1/object/public/lms-content/images/a.png")).toBe(true);
    expect(isLearnerVisibleImageUrl("https://x.supabase.co/storage/v1/object/public/crm-attachments/a.png")).toBe(false);
    expect(isLearnerVisibleImageUrl("https://x.supabase.co/storage/v1/object/public/book-productions/a.png")).toBe(false);
  });
});
