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

/** Choix proposés au formateur dans la modale « Recueil des besoins » et à l'assistant. */
export const TRAINER_DECISION_CHOICES: Array<{ value: PrerequisiteDecision; label: string }> = [
  { value: "admis", label: "Validé" },
  { value: "reoriente", label: "Repositionné" },
  { value: "refuse", label: "Refusé" },
];

/**
 * Vrai quand la validation des prérequis enregistrée sur le questionnaire les déclare remplis
 * (ou sans objet) : la décision est alors tracée automatiquement par la base. Toute autre
 * valeur (« a_confirmer », « non », « partiellement », vide) attend la décision du formateur.
 */
export function declaresPrerequisitesMet(validation: string | null | undefined): boolean {
  const value = (validation ?? "").trim();
  if (!value) return false;
  if (value.startsWith("{")) {
    try {
      const answers = Object.values(JSON.parse(value) as Record<string, unknown>);
      return answers.length > 0 && answers.every((answer) => answer === "oui");
    } catch {
      return false;
    }
  }
  return ["oui", "valides", "sans_prerequis"].includes(value.toLowerCase());
}

const shorten = (text: string, max: number) => (text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text);

/** Proposition de motif tirée de la fonction et de l'expérience déclarées ; vide si rien n'est déclaré. */
export function suggestPrerequisiteDecisionReason(input: { fonction?: string | null; experienceDetails?: string | null }): string {
  const fonction = (input.fonction ?? "").replace(/\s+/g, " ").trim();
  const experience = (input.experienceDetails ?? "").replace(/\s+/g, " ").trim();
  const parts: string[] = [];
  if (fonction) parts.push(`Fonction déclarée : ${shorten(fonction, 120)}.`);
  if (experience) parts.push(`Expérience déclarée : ${shorten(experience, 400)}`);
  const text = parts.join(" ");
  return text && !/[.!?…]$/.test(text) ? `${text}.` : text;
}
