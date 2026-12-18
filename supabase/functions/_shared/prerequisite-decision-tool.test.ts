import { describe, expect, it, vi } from "vitest";
import { normalizePrerequisiteDecisionInput, PREREQUISITE_DECISION_MCP_TOOL, setPrerequisiteDecisionTool } from "./prerequisite-decision-tool";
import { declaresPrerequisitesMet, suggestPrerequisiteDecisionReason } from "./prerequisite-status";

const id = "04602219-ff71-4749-9ff1-16c686690c20";

describe("declaresPrerequisitesMet", () => {
  it.each(["oui", "valides", "sans_prerequis", '{"A":"oui","B":"oui"}'])("%s : décision automatique", (v) => {
    expect(declaresPrerequisitesMet(v)).toBe(true);
  });
  it.each(["a_confirmer", "non", "partiellement", "non_valides", "", null, '{"A":"oui","B":"non"}', "{}", "{cassé"])("%s : décision du formateur attendue", (v) => {
    expect(declaresPrerequisitesMet(v)).toBe(false);
  });
});

describe("suggestPrerequisiteDecisionReason", () => {
  it("reprend la fonction et l'expérience déclarées", () => {
    expect(suggestPrerequisiteDecisionReason({ fonction: "Cheffe de projet", experienceDetails: "Anime des ateliers\ndepuis 3 ans" }))
      .toBe("Fonction déclarée : Cheffe de projet. Expérience déclarée : Anime des ateliers depuis 3 ans.");
  });
  it("ne propose rien quand rien n'est déclaré", () => {
    expect(suggestPrerequisiteDecisionReason({ fonction: " ", experienceDetails: null })).toBe("");
  });
  it("raccourcit une expérience très longue", () => {
    expect(suggestPrerequisiteDecisionReason({ experienceDetails: "a".repeat(900) }).length).toBeLessThan(430);
  });
});

describe("outil set_prerequisite_decision", () => {
  it("exige participant_id, decision et reason", () => {
    expect(PREREQUISITE_DECISION_MCP_TOOL.inputSchema.required).toEqual(["participant_id", "decision", "reason"]);
    expect(() => normalizePrerequisiteDecisionInput({ participant_id: "abc", decision: "admis", reason: "x" })).toThrow(/participant_id/);
    expect(() => normalizePrerequisiteDecisionInput({ participant_id: id, decision: "peut-être", reason: "x" })).toThrow(/decision/);
    expect(() => normalizePrerequisiteDecisionInput({ participant_id: id, decision: "admis", reason: "  " })).toThrow(/motif/);
  });
  it("accepte les libellés de l'écran", () => {
    expect(normalizePrerequisiteDecisionInput({ participant_id: id, decision: "Repositionné", reason: " ok " }))
      .toEqual({ participantId: id, decision: "reoriente", reason: "ok" });
  });
  it("appelle l'opération de l'écran sans valider le dossier, au nom de l'appelant", async () => {
    const rpc = vi.fn().mockResolvedValue({ data: { decision: "admis" }, error: null });
    await expect(setPrerequisiteDecisionTool({ rpc }, { participant_id: id, decision: "admis", reason: "Expérience confirmée" }, "Romain Couturier"))
      .resolves.toEqual({ decision: "admis" });
    expect(rpc).toHaveBeenCalledWith("set_prerequisite_decision", {
      p_participant_id: id, p_decision: "admis", p_reason: "Expérience confirmée", p_validate_survey: false, p_decided_by: "Romain Couturier",
    });
  });
  it("remonte le refus de la base", async () => {
    const rpc = vi.fn().mockResolvedValue({ data: null, error: { message: "Participant introuvable" } });
    await expect(setPrerequisiteDecisionTool({ rpc }, { participant_id: id, decision: "refuse", reason: "x" }, "Romain")).rejects.toThrow("Participant introuvable");
  });
});
