import { describe, expect, it } from "vitest";
import { DEFAULT_STORY_PHRASES, resolveTrainerStoryPhrases } from "./trainer-story-phrases";

const phrases = [
  "Aujourd'hui, on explore la facilitation graphique ensemble.",
  "Un dessin simple peut faire avancer une discussion.",
  "On repart avec des idées à mettre en pratique.",
  "J'aime voir les participants oser dessiner leurs idées.",
  "Cette journée fait émerger de nouvelles façons de communiquer.",
];

describe("Suggestions de stories du rappel formateur", () => {
  it.each([3, 4, 5])("conserve %i phrases courtes, une par ligne", (count) => {
    expect(resolveTrainerStoryPhrases(phrases.slice(0, count).join("\n"))).toEqual(phrases.slice(0, count));
  });

  it("retire la numérotation, les puces et les guillemets", () => {
    expect(resolveTrainerStoryPhrases(`1. "${phrases[0]}"\r\n2) ${phrases[1]}\r\n• ${phrases[2]}`)).toEqual(phrases.slice(0, 3));
  });

  it("limite la sortie à cinq phrases", () => {
    expect(resolveTrainerStoryPhrases([...phrases, "Une dernière idée pour demain."].join("\n"))).toEqual(phrases);
  });

  it("remplace les restes de consigne du mail du 10 décembre 2026", () => {
    expect(resolveTrainerStoryPhrases("lines? Yes.\nOne per line, no numbering? Yes.")).toEqual(DEFAULT_STORY_PHRASES);
  });

  it.each(["Yes.", "lines?", "One per line", "No numbering", "Voici les phrases :", "<think>Je vérifie</think>", "Une par ligne", "Sans numérotation"])("remplace toute la sortie contenant du méta-texte : %s", (meta) => {
    expect(resolveTrainerStoryPhrases([...phrases, meta].join("\n"))).toEqual(DEFAULT_STORY_PHRASES);
  });

  it.each(["", "  \n", phrases[0], phrases.slice(0, 2).join("\n"), Array(3).fill(phrases[0]).join("\n")])("remplace une sortie vide ou insuffisante : %j", (raw) => {
    expect(resolveTrainerStoryPhrases(raw)).toEqual(DEFAULT_STORY_PHRASES);
  });

  it("rejette une phrase trop longue", () => {
    expect(resolveTrainerStoryPhrases([...phrases, Array(21).fill("mot").join(" ")].join("\n"))).toEqual(DEFAULT_STORY_PHRASES);
  });

  it("fournit quatre phrases de secours distinctes et courtes", () => {
    expect(resolveTrainerStoryPhrases("")).toHaveLength(4);
    expect(new Set(DEFAULT_STORY_PHRASES).size).toBe(4);
    expect(DEFAULT_STORY_PHRASES.every((phrase) => phrase.split(/\s+/).length <= 20)).toBe(true);
  });
});