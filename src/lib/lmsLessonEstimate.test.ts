import { describe, expect, it } from "vitest";
import { computeLessonEstimate, countWords, lessonKindLabel, lessonVideos, looksLikePlaceholderDurations, minutesToStore, pickLessonDurations, videoKey } from "./lmsLessonEstimate";

const words = (n: number) => `<p>${Array.from({ length: n }, () => "mot").join(" ")}</p>`;
const video = (url: string, duration_seconds: number | null = null) => ({ type: "video", content: { url, duration_seconds } });

describe("computeLessonEstimate", () => {
  it("donne 5 min au minimum", () => {
    expect(computeLessonEstimate([{ type: "text", content: { html: words(20) } }]).minutes).toBe(5);
  });

  it("additionne vidéo connue et lecture, arrondi aux 5 min supérieures", () => {
    // 7 min de vidéo + 400 mots (2 min) = 9 min -> 10
    const r = computeLessonEstimate(
      [video("https://youtu.be/abcdef12345?si=x"), { type: "text", content: { html: words(400) } }],
      { "youtube:abcdef12345": 420 },
    );
    expect(r.minutes).toBe(10);
    expect(r.unknownVideoCount).toBe(0);
  });

  it("compte 10 min par exercice et 15 min avec dépôt", () => {
    expect(computeLessonEstimate([{ type: "exercise", content: {} }]).minutes).toBe(10);
    expect(computeLessonEstimate([{ type: "exercise", content: { work_deposit_enabled: true } }]).minutes).toBe(15);
  });

  it("compte 2 min par bloc interactif", () => {
    // 10 (exercice) + 3 x 2 = 16 -> 20
    const r = computeLessonEstimate([
      { type: "exercise", content: {} },
      { type: "quiz", content: { quiz_id: "q" } },
      { type: "fill_blanks", content: {} },
      { type: "drag_words", content: {} },
    ]);
    expect(r.minutes).toBe(20);
  });

  it("applique 5 min par vidéo de durée inconnue et le signale", () => {
    const r = computeLessonEstimate([video("https://youtu.be/aaaaaa11111"), video("https://youtu.be/bbbbbb22222")]);
    expect(r.minutes).toBe(10);
    expect(r.unknownVideoCount).toBe(2);
  });

  it("ignore les blocs masqués", () => {
    expect(computeLessonEstimate([{ type: "exercise", hidden: true, content: {} }]).minutes).toBe(5);
  });

  it("classe la leçon : Vidéo, Exercice, Mixte, Lecture, Quiz à part", () => {
    expect(computeLessonEstimate([video("https://youtu.be/aaaaaa11111")]).kind).toBe("video");
    expect(computeLessonEstimate([{ type: "exercise", content: {} }]).kind).toBe("exercise");
    expect(computeLessonEstimate([video("https://youtu.be/aaaaaa11111"), { type: "exercise", content: {} }]).kind).toBe("mixed");
    expect(computeLessonEstimate([{ type: "text", content: { html: words(10) } }]).kind).toBe("reading");
    expect(computeLessonEstimate([{ type: "quiz", content: { quiz_id: "q" } }]).kind).toBe("quiz");
  });
});

describe("helpers", () => {
  it("ne compte ni les balises ni les adresses", () => {
    expect(countWords({ html: "<p>Deux <strong>mots</strong></p>", url: "https://exemple.fr/a/b" })).toBe(2);
  });
  it("reconnaît la même vidéo YouTube malgré le paramètre de suivi", () => {
    expect(videoKey("https://youtu.be/_LbBPxXOz_4?si=abc")).toBe(videoKey("https://www.youtube.com/watch?v=_LbBPxXOz_4"));
  });
});

describe("relevé des durées", () => {
  const blocks = [
    video("https://youtu.be/aaaaaa11111?si=x"),
    video("https://www.youtube.com/watch?v=aaaaaa11111"),
    { type: "exercise", content: { video_url: "https://youtu.be/bbbbbb22222" } },
    { type: "video", hidden: true, content: { url: "https://youtu.be/cccccc33333" } },
  ];

  it("liste chaque vidéo visible une seule fois, exercices compris", () => {
    expect(lessonVideos(blocks).map((v) => v.key)).toEqual(["youtube:aaaaaa11111", "youtube:bbbbbb22222"]);
  });

  it("ne garde que les durées des vidéos de la leçon", () => {
    expect(pickLessonDurations(blocks, { "youtube:aaaaaa11111": 421.6, "youtube:zzzzzz99999": 60, "youtube:bbbbbb22222": null }))
      .toEqual({ "youtube:aaaaaa11111": 422 });
  });

  it("la durée saisie à la main reste prioritaire sur le calcul", () => {
    expect(minutesToStore(40, true, 25)).toBe(40);
    expect(minutesToStore(5, false, 25)).toBe(25);
  });

  it("refuse un relevé où toutes les vidéos ont la même durée", () => {
    expect(looksLikePlaceholderDurations({ a: 120, b: 120, c: 120 })).toBe(true);
    expect(looksLikePlaceholderDurations({ a: 120, b: 120 })).toBe(false);
    expect(looksLikePlaceholderDurations({ a: 120, b: 300, c: 120 })).toBe(false);
  });

  it("utilise la durée relevée dans le calcul", () => {
    // 22 min de vidéo -> 25 ; sans relevé : forfait 5 min
    expect(computeLessonEstimate([video("https://youtu.be/aaaaaa11111")], { "youtube:aaaaaa11111": 1320 }).minutes).toBe(25);
    expect(computeLessonEstimate([video("https://youtu.be/aaaaaa11111")]).minutes).toBe(5);
  });

  it("affiche le type calculé, sinon l'ancien libellé", () => {
    expect(lessonKindLabel("mixed", "Lecture")).toBe("Vidéo + exercice");
    expect(lessonKindLabel(null, "Lecture")).toBe("Lecture");
  });
});
