/**
 * Alerte du récap quotidien « Prérequis non rempli : décision à prendre » (Qualiopi, indicateur 8).
 * Un questionnaire complété qui déclare tous les prérequis remplis est tracé par la base (migration 0116) ;
 * seuls les autres demandent une décision du formateur.
 */
import { computePrerequisiteStatus, requiresPrerequisiteDecision, PREREQUISITE_STATUS_LABELS } from "./prerequisite-status.ts";

/** Début de la période suivie par l'audit blanc : les questionnaires plus anciens ne sont pas remontés. */
export const PREREQUISITE_ALERTS_SINCE = "2026-06-01";

export interface PendingPrerequisiteSurvey {
  id: string;
  training_id: string;
  participant_id: string | null;
  date_soumission: string | null;
  modalites_preferences: unknown;
}
export interface PendingPrerequisiteTraining {
  id: string;
  training_name: string | null;
  prerequisites: string[] | null;
  no_prerequisites: boolean | null;
}
export interface PendingPrerequisiteParticipant {
  id: string;
  first_name: string | null;
  last_name: string | null;
  email: string | null;
  prerequisite_decision: string | null;
}
export interface PendingPrerequisiteData {
  surveys: PendingPrerequisiteSurvey[];
  trainings: PendingPrerequisiteTraining[];
  participants: PendingPrerequisiteParticipant[];
}
export interface PrerequisiteDecisionAction {
  category: "prerequis_decision";
  title: string;
  description: string;
  link: string;
  entityType: "training_participant";
  entityId: string;
  scope: "global";
}

export function buildPrerequisiteDecisionActions(data: PendingPrerequisiteData, appUrl: string): PrerequisiteDecisionAction[] {
  const trainings = new Map(data.trainings.map((t) => [t.id, t]));
  const participants = new Map(data.participants.map((p) => [p.id, p]));
  const latest = new Map<string, PendingPrerequisiteSurvey>();
  for (const survey of data.surveys) {
    if (!survey.participant_id) continue;
    const current = latest.get(survey.participant_id);
    if (!current || (survey.date_soumission ?? "") > (current.date_soumission ?? "")) latest.set(survey.participant_id, survey);
  }
  const actions: PrerequisiteDecisionAction[] = [];
  for (const survey of latest.values()) {
    const training = trainings.get(survey.training_id);
    const participant = participants.get(survey.participant_id!);
    if (!training || !participant || participant.prerequisite_decision) continue;
    const status = computePrerequisiteStatus({
      prerequisites: training.prerequisites, noPrerequisites: training.no_prerequisites, answers: survey.modalites_preferences,
    });
    if (!requiresPrerequisiteDecision(status)) continue;
    const name = [participant.first_name, participant.last_name].filter(Boolean).join(" ").trim() || participant.email || "Participant";
    actions.push({
      category: "prerequis_decision",
      title: `🎯 Prérequis non rempli : décision à prendre — ${name}`,
      description: `${training.training_name || "Formation"} — ${PREREQUISITE_STATUS_LABELS[status]} : choisir admis, repositionné ou refusé, avec un motif, sur la fiche de la personne.`,
      link: `${appUrl}/formations/${training.id}?participant=${participant.id}`,
      entityType: "training_participant",
      entityId: participant.id,
      scope: "global",
    });
  }
  return actions;
}

// deno-lint-ignore no-explicit-any
export async function fetchPendingPrerequisiteDecisions(supabase: any): Promise<PendingPrerequisiteData> {
  const empty: PendingPrerequisiteData = { surveys: [], trainings: [], participants: [] };
  const { data: surveys, error } = await supabase
    .from("questionnaire_besoins")
    .select("id, training_id, participant_id, date_soumission, modalites_preferences")
    .in("etat", ["complete", "valide_formateur"])
    .not("participant_id", "is", null)
    .gte("date_soumission", PREREQUISITE_ALERTS_SINCE);
  if (error) { console.error("[prerequis_decision] lecture des questionnaires impossible", error.message); return empty; }
  if (!surveys?.length) return empty;
  const trainingIds = [...new Set(surveys.map((s: PendingPrerequisiteSurvey) => s.training_id))];
  const participantIds = [...new Set(surveys.map((s: PendingPrerequisiteSurvey) => s.participant_id))];
  const [{ data: trainings }, { data: participants }] = await Promise.all([
    supabase.from("trainings").select("id, training_name, prerequisites, no_prerequisites").in("id", trainingIds).eq("no_prerequisites", false),
    supabase.from("training_participants").select("id, first_name, last_name, email, prerequisite_decision").in("id", participantIds).is("prerequisite_decision", null),
  ]);
  return { surveys, trainings: trainings ?? [], participants: participants ?? [] };
}
