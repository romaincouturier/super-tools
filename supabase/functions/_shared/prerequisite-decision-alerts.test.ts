import { describe, expect, it } from "vitest";
import { buildPrerequisiteDecisionActions, type PendingPrerequisiteData } from "./prerequisite-decision-alerts.ts";

const training = { id: "t", training_name: "Sketchnote avancé", prerequisites: ["Savoir dessiner", "Avoir une tablette"], no_prerequisites: false };
const participant = { id: "p", first_name: "Anne", last_name: "Martin", email: "anne@example.org", prerequisite_decision: null };
const survey = (answers: unknown, extra = {}) => ({ id: "q", training_id: "t", participant_id: "p", date_soumission: "2026-11-02T09:00:00Z", modalites_preferences: answers, ...extra });
const build = (data: Partial<PendingPrerequisiteData>) =>
  buildPrerequisiteDecisionActions({ surveys: [], trainings: [training], participants: [participant], ...data }, "https://app.test");

describe("Alerte « Prérequis non rempli : décision à prendre »", () => {
  it("remonte la personne dont un prérequis n'est pas déclaré rempli, avec un lien vers sa fiche", () => {
    const actions = build({ surveys: [survey({ "Savoir dessiner": "oui", "Avoir une tablette": "non" })] });
    expect(actions).toHaveLength(1);
    expect(actions[0]).toMatchObject({
      category: "prerequis_decision", entityType: "training_participant", entityId: "p", scope: "global",
      link: "https://app.test/formations/t?participant=p",
    });
    expect(actions[0].title).toBe("🎯 Prérequis non rempli : décision à prendre — Anne Martin");
  });

  it("remonte aussi une réponse partielle ou un questionnaire sans réponse par prérequis", () => {
    expect(build({ surveys: [survey({ "Savoir dessiner": "partiellement", "Avoir une tablette": "oui" })] })).toHaveLength(1);
    expect(build({ surveys: [survey(null)] })).toHaveLength(1);
  });

  it("ne remonte rien quand tous les prérequis sont déclarés remplis", () => {
    expect(build({ surveys: [survey({ "Savoir dessiner": "oui", "Avoir une tablette": "oui" })] })).toEqual([]);
  });

  it("ne remonte rien une fois la décision prise", () => {
    expect(build({
      surveys: [survey({ "Savoir dessiner": "non", "Avoir une tablette": "oui" })],
      participants: [{ ...participant, prerequisite_decision: "refuse" }],
    })).toEqual([]);
  });

  it("ne touche pas aux formations sans prérequis", () => {
    const answers = { "Savoir dessiner": "non" };
    expect(build({ surveys: [survey(answers)], trainings: [{ ...training, no_prerequisites: true }] })).toEqual([]);
    expect(build({ surveys: [survey(answers)], trainings: [{ ...training, prerequisites: [] }] })).toEqual([]);
  });

  it("ne garde que le dernier questionnaire de la personne", () => {
    const actions = build({ surveys: [
      survey({ "Savoir dessiner": "non", "Avoir une tablette": "oui" }, { id: "old", date_soumission: "2026-10-01T09:00:00Z" }),
      survey({ "Savoir dessiner": "oui", "Avoir une tablette": "oui" }, { id: "new", date_soumission: "2026-11-01T09:00:00Z" }),
    ] });
    expect(actions).toEqual([]);
  });
});
