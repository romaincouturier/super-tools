import { describe, expect, it } from "vitest";
import { accentTolerantPattern, nameMatchesWords, searchWords, trainingMatchesSearch } from "./trainingSearch";

const training = { training_name: "Facilitation graphique", client_name: "Aésio", sponsor_first_name: "Hélène", sponsor_last_name: "Martin", sponsor_email: "helene@aesio.fr" };
const clement = { first_name: "Clement", last_name: "Delalande", email: "c.delalande@example.com", sponsor_first_name: "Zoé", sponsor_last_name: "Durand", sponsor_email: null };

describe("trainingMatchesSearch", () => {
  it("trouve un participant enregistré sans accent avec un terme accentué", () => {
    expect(trainingMatchesSearch(training, [clement], "Clément")).toBe(true);
    expect(trainingMatchesSearch(training, [clement], "Clément Delalande")).toBe(true);
    expect(trainingMatchesSearch(training, [clement], "DELALANDE clement")).toBe(true);
  });

  it("trouve un champ accentué avec un terme sans accent", () => {
    expect(trainingMatchesSearch(training, [], "aesio")).toBe(true);
    expect(trainingMatchesSearch(training, [], "helene martin")).toBe(true);
    expect(trainingMatchesSearch(training, [clement], "zoe")).toBe(true);
  });

  it("cherche dans le nom de formation, l'email et le commanditaire", () => {
    expect(trainingMatchesSearch(training, [clement], "graphique")).toBe(true);
    expect(trainingMatchesSearch(training, [clement], "c.delalande@example")).toBe(true);
    expect(trainingMatchesSearch(training, [clement], "durand")).toBe(true);
  });

  it("exige chaque mot", () => {
    expect(trainingMatchesSearch(training, [clement], "Clément Dupont")).toBe(false);
    expect(trainingMatchesSearch(training, [], "Clément")).toBe(false);
  });

  it("accepte tout sans terme", () => {
    expect(trainingMatchesSearch(training, [], "   ")).toBe(true);
  });
});

describe("recherche par nom du parcours apprenant", () => {
  it("découpe et normalise les mots", () => {
    expect(searchWords("  Clément   DELALANDE ")).toEqual(["clement", "delalande"]);
  });

  it("produit un motif qui accepte les variantes accentuées", () => {
    expect(accentTolerantPattern("Clément")).toBe("%_l_m__t%");
    expect(accentTolerantPattern("o'neil,(x)")).toBe("%_____l__x_%");
  });

  it("exige chaque mot dans le prénom ou le nom", () => {
    expect(nameMatchesWords("Clement", "Delalande", ["clement", "delalande"])).toBe(true);
    expect(nameMatchesWords("Clément", "Delalande", ["delalande", "clement"])).toBe(true);
    expect(nameMatchesWords("Clara", "Delalande", ["clement", "delalande"])).toBe(false);
    expect(nameMatchesWords(null, "Delalande", ["delalande"])).toBe(true);
  });
});
