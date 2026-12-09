import { describe, expect, it } from "vitest";
import { computePrerequisiteStatus, needsTrainerValidation, requiresPrerequisiteDecision } from "./prerequisite-status.ts";

const prerequisites = ["Avoir 2 ans d'expérience", "Avoir déjà prompté"];

describe("statut global des prérequis", () => {
  it("est sans prérequis quand l'option est cochée, même avec une phrase d'information", () => {
    expect(computePrerequisiteStatus({ prerequisites: ["Il n'est pas nécessaire de savoir dessiner"], noPrerequisites: true, answers: {} })).toBe("sans_prerequis");
  });

  it("est validé quand chaque prérequis reçoit Oui", () => {
    expect(computePrerequisiteStatus({ prerequisites, noPrerequisites: false, answers: { [prerequisites[0]]: "oui", [prerequisites[1]]: "oui" } })).toBe("valides");
  });

  it("est partiel dès qu'une réponse est Partiellement, non validé dès qu'une réponse est Non", () => {
    expect(computePrerequisiteStatus({ prerequisites, noPrerequisites: false, answers: { [prerequisites[0]]: "oui", [prerequisites[1]]: "partiellement" } })).toBe("partiellement");
    expect(computePrerequisiteStatus({ prerequisites, noPrerequisites: false, answers: { [prerequisites[0]]: "non", [prerequisites[1]]: "partiellement" } })).toBe("non_valides");
  });

  it("reste à confirmer quand une réponse manque", () => {
    expect(computePrerequisiteStatus({ prerequisites, noPrerequisites: false, answers: { [prerequisites[0]]: "oui" } })).toBe("a_confirmer");
    expect(computePrerequisiteStatus({ prerequisites, noPrerequisites: false, answers: [] })).toBe("a_confirmer");
  });

  it("demande la validation du formateur si la réponse n'est pas Oui", () => {
    expect(needsTrainerValidation("valides")).toBe(false);
    expect(needsTrainerValidation("partiellement")).toBe(true);
    expect(needsTrainerValidation("non_valides")).toBe(true);
  });

  it("exige une décision quand les prérequis ne sont pas tous validés", () => {
    expect(requiresPrerequisiteDecision("valides")).toBe(false);
    expect(requiresPrerequisiteDecision("sans_prerequis")).toBe(false);
    expect(requiresPrerequisiteDecision("partiellement")).toBe(true);
    expect(requiresPrerequisiteDecision("non_valides")).toBe(true);
    expect(requiresPrerequisiteDecision("a_confirmer")).toBe(true);
  });
});
