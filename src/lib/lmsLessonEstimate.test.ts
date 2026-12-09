import { describe, expect, it } from "vitest";
import { computeLessonEstimate, countWords, videoKey } from "./lmsLessonEstimate";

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
