import { supabase } from "@/integrations/supabase/client";
import { logActivity } from "@/services/activityLog";
import type { PrerequisiteDecision } from "../../supabase/functions/_shared/prerequisite-status";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const db = supabase as any;

export interface PositioningSurvey {
  id: string;
  etat: string;
  date_soumission: string | null;
  modalites_preferences: unknown;
  prerequis_validation: string | null;
  prerequis_details: string | null;
  experience_sujet: string | null;
  experience_details: string | null;
  niveau_actuel: number | null;
  lecture_programme: string | null;
  niveau_motivation: number | null;
  competences_actuelles: string | null;
  competences_visees: string | null;
  besoins_accessibilite: string | null;
  necessite_amenagement: boolean | null;
}

export interface ParticipantPositioning {
  prerequisites: string[];
  noPrerequisites: boolean;
  survey: PositioningSurvey | null;
  decision: PrerequisiteDecision | null;
  decisionReason: string | null;
  decisionDate: string | null;
  decisionBy: string | null;
  /** Questionnaire dont les réponses servent de preuve à la décision. */
  decisionQuestionnaireId: string | null;
  currentStaffName: string;
}

export interface PrerequisiteDecisionInput {
  decision: PrerequisiteDecision;
  reason: string;
  date: string;
  by: string;
  questionnaireId?: string | null;
}

const SURVEY_COLUMNS =
  "id, etat, date_soumission, modalites_preferences, prerequis_validation, prerequis_details, experience_sujet, experience_details, niveau_actuel, lecture_programme, niveau_motivation, competences_actuelles, competences_visees, besoins_accessibilite, necessite_amenagement";

const isSubmitted = (etat: string) => etat === "complete" || etat === "valide_formateur";

export async function fetchParticipantPositioning(participantId: string, trainingId: string): Promise<ParticipantPositioning> {
  const [trainingRes, participantRes, surveysRes, userRes] = await Promise.all([
    db.from("trainings").select("prerequisites, no_prerequisites").eq("id", trainingId).maybeSingle(),
    db.from("training_participants")
      .select("prerequisite_decision, prerequisite_decision_reason, prerequisite_decision_date, prerequisite_decision_by, prerequisite_decision_questionnaire_id")
      .eq("id", participantId).maybeSingle(),
    db.from("questionnaire_besoins").select(SURVEY_COLUMNS)
      .eq("participant_id", participantId).eq("training_id", trainingId)
      .order("date_soumission", { ascending: false, nullsFirst: false }),
    supabase.auth.getUser(),
  ]);
  if (trainingRes.error) throw trainingRes.error;
  if (participantRes.error) throw participantRes.error;
  if (surveysRes.error) throw surveysRes.error;

  const surveys = (surveysRes.data ?? []) as PositioningSurvey[];
  const user = userRes.data?.user;
  let currentStaffName = user?.email?.split("@")[0] ?? "";
  if (user) {
    const { data: profile } = await db.from("profiles").select("first_name, last_name").eq("user_id", user.id).maybeSingle();
    const name = [profile?.first_name, profile?.last_name].filter(Boolean).join(" ").trim();
    if (name) currentStaffName = name;
  }

  return {
    prerequisites: trainingRes.data?.prerequisites ?? [],
    noPrerequisites: !!trainingRes.data?.no_prerequisites,
    survey: surveys.find((s) => isSubmitted(s.etat)) ?? null,
    decision: participantRes.data?.prerequisite_decision ?? null,
    decisionReason: participantRes.data?.prerequisite_decision_reason ?? null,
    decisionDate: participantRes.data?.prerequisite_decision_date ?? null,
    decisionBy: participantRes.data?.prerequisite_decision_by ?? null,
    decisionQuestionnaireId: participantRes.data?.prerequisite_decision_questionnaire_id ?? null,
    currentStaffName,
  };
}

export async function savePrerequisiteDecision(
  participantId: string,
  trainingId: string,
  participantEmail: string,
  input: PrerequisiteDecisionInput,
): Promise<void> {
  const reason = input.reason.trim();
  const by = input.by.trim();
  if (!reason) throw new Error("Le motif est obligatoire.");
  if (!by) throw new Error("Le nom du décideur est obligatoire.");
  if (!input.date) throw new Error("La date de décision est obligatoire.");
  const { error } = await db.from("training_participants").update({
    prerequisite_decision: input.decision,
    prerequisite_decision_reason: reason,
    prerequisite_decision_date: input.date,
    prerequisite_decision_by: by,
    prerequisite_decision_questionnaire_id: input.questionnaireId ?? null,
  }).eq("id", participantId);
  if (error) throw error;
  const { data } = await supabase.auth.getUser();
  await logActivity({
    actionType: "prerequisite_decision_recorded",
    recipientEmail: participantEmail,
    userId: data.user?.id,
    details: { participant_id: participantId, training_id: trainingId, decision: input.decision, reason, date: input.date, decided_by: by, automatic: false, questionnaire_id: input.questionnaireId ?? null },
  });
}

export interface RecordedPrerequisiteDecision {
  decision: PrerequisiteDecision;
  reason: string;
  date: string;
  decided_by: string;
  questionnaire_id: string | null;
  survey_validated: boolean;
}

/**
 * Décision du formateur prise depuis le recueil des besoins : date du jour et auteur
 * (personne connectée) sont fixés par la base ; `validateSurvey` valide le dossier dans
 * la même opération.
 */
export async function recordPrerequisiteDecision(
  participantId: string,
  input: { decision: PrerequisiteDecision; reason: string; validateSurvey: boolean },
): Promise<RecordedPrerequisiteDecision> {
  const reason = input.reason.trim();
  if (!reason) throw new Error("Le motif est obligatoire.");
  const { data, error } = await db.rpc("set_prerequisite_decision", {
    p_participant_id: participantId,
    p_decision: input.decision,
    p_reason: reason,
    p_validate_survey: input.validateSurvey,
  });
  if (error) throw error;
  return data as RecordedPrerequisiteDecision;
}
