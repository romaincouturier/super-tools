/**
 * Statut global des prérequis d'un participant (Qualiopi, indicateur 8).
 * Partagé par le questionnaire public, la fiche participant et l'audit blanc.
 */
export type PrerequisiteAnswer = "oui" | "partiellement" | "non";
export type PrerequisiteStatus = "valides" | "partiellement" | "non_valides" | "sans_prerequis" | "a_confirmer";
export type PrerequisiteDecision = "admis" | "admis_avec_adaptation" | "reoriente" | "refuse" | "reporte";

/** Décision enregistrée par la base quand le questionnaire déclare tous les prérequis remplis (migration 0116). */
export const AUTO_PREREQUISITE_DECISION_REASON = "Prérequis déclarés remplis dans le questionnaire de positionnement";
export const AUTO_PREREQUISITE_DECISION_BY = "automatique (questionnaire)";

export const PREREQUISITE_STATUS_LABELS: Record<PrerequisiteStatus, string> = {
  valides: "Prérequis validés",
  partiellement: "Prérequis partiellement validés",
  non_valides: "Prérequis non validés",
  sans_prerequis: "Sans prérequis",
  a_confirmer: "Prérequis à confirmer",
};

export const PREREQUISITE_DECISION_LABELS: Record<PrerequisiteDecision, string> = {
  admis: "Admis",
  admis_avec_adaptation: "Admis avec adaptation",
  reoriente: "Repositionné",
  refuse: "Refusé",
  reporte: "Reporté",
};

export const PREREQUISITE_ANSWER_LABELS: Record<PrerequisiteAnswer, string> = {
  oui: "Oui",
  partiellement: "Partiellement",
  non: "Non",
};

const ANSWERS = new Set(["oui", "partiellement", "non"]);

export function prerequisiteAnswer(answers: unknown, prerequisite: string): PrerequisiteAnswer | null {
  if (!answers || typeof answers !== "object" || Array.isArray(answers)) return null;
  const value = (answers as Record<string, unknown>)[prerequisite];
  return typeof value === "string" && ANSWERS.has(value) ? (value as PrerequisiteAnswer) : null;
}

/** Une session est sans prérequis quand l'option est cochée ou qu'aucun prérequis n'est listé. */
export function hasRealPrerequisites(prerequisites: string[] | null | undefined, noPrerequisites: boolean | null | undefined): boolean {
  return !noPrerequisites && (prerequisites ?? []).length > 0;
}

export function computePrerequisiteStatus(input: {
  prerequisites: string[] | null | undefined;
  noPrerequisites: boolean | null | undefined;
  answers: unknown;
}): PrerequisiteStatus {
  if (!hasRealPrerequisites(input.prerequisites, input.noPrerequisites)) return "sans_prerequis";
  const values = (input.prerequisites ?? []).map((p) => prerequisiteAnswer(input.answers, p));
  if (values.some((v) => v === null)) return "a_confirmer";
  if (values.includes("non")) return "non_valides";
  if (values.includes("partiellement")) return "partiellement";
  return "valides";
}

/** Tout statut autre que « validés » ou « sans prérequis » exige une décision tracée. */
export function requiresPrerequisiteDecision(status: PrerequisiteStatus): boolean {
  return status !== "valides" && status !== "sans_prerequis";
}

/** Le formateur doit valider dès qu'une réponse n'est pas « Oui ». */
export function needsTrainerValidation(status: PrerequisiteStatus): boolean {
  return status === "partiellement" || status === "non_valides";
}
