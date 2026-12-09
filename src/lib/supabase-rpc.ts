/**
 * Typed wrappers for Supabase RPC functions.
 *
 * Each function mirrors a `SECURITY DEFINER` RPC in the database
 * and provides compile-time type-checking on both params and return values.
 *
 * Usage:
 *   import { rpc } from "@/lib/supabase-rpc";
 *   const training = await rpc.getTrainingPublicInfo(trainingId);
 */
import { supabase } from "@/integrations/supabase/client";

// ─── Helper ──────────────────────────────────────────────────────────

type RpcResult<T> = { data: T | null; error: Error | null };

type RpcFn = (fn: string, params: Record<string, unknown>) => Promise<{ data: unknown; error: Error | null }>;

async function call<T>(fnName: string, params: Record<string, unknown>): Promise<RpcResult<T>> {
  const { data, error } = await (supabase.rpc as unknown as RpcFn)(fnName, params);
  return { data: data as T | null, error };
}

async function callVoid(fnName: string, params: Record<string, unknown>): Promise<{ error: Error | null }> {
  const { error } = await (supabase.rpc as unknown as RpcFn)(fnName, params);
  return { error };
}

// ─── Public read types ───────────────────────────────────────────────

export interface TrainingPublicInfo {
  training_name: string;
  start_date: string | null;
  end_date: string | null;
  prerequisites: string[] | null;
  no_prerequisites?: boolean | null;
  program_file_url: string | null;
  format_formation: string | null;
  location: string | null;
  objectives: string[] | null;
  session_type: string | null;
}

export interface TrainingSummaryInfo extends TrainingPublicInfo {
  id: string;
  client_name: string | null;
  supports_url: string | null;
  supports_type: string | null;
  supports_lms_course_id: string | null;
  trainer_id: string | null;
  session_format: string | null;
  specific_instructions: string | null;
  participants_formal_address?: boolean | null;
  has_lives?: boolean;
  live_recording_notice?: string | null;
}

export interface ParticipantPublicInfo {
  first_name: string | null;
  last_name: string | null;
  email: string;
}

export interface SchedulePublicInfo {
  day_date: string;
  start_time: string;
  end_time: string;
}

export interface ScheduleForDate {
  start_time: string;
  end_time: string;
}

export interface TrainerPublicInfo {
  id: string;
  first_name: string;
  last_name: string;
  email: string;
  phone: string | null;
  photo_url: string | null;
  linkedin_url: string | null;
  cv_url: string | null;
}

export interface ParticipantListItem {
  first_name: string;
  last_name: string;
}

export interface PreviousTrainerEvaluation {
  points_forts: string | null;
  axes_amelioration: string | null;
  commentaires: string | null;
}

export interface PublicContact {
  email: string;
  name: string;
}

// ─── Signature / attendance types ────────────────────────────────────

export interface AttendanceByToken {
  id: string;
  training_id: string;
  participant_id: string;
  schedule_date: string;
  period: string;
  token: string;
  signature_data: string | null;
  signed_at: string | null;
  email_opened_at: string | null;
  email_sent_at: string | null;
}

export interface LocationSignatureByToken {
  id: string;
  token: string;
  recipient_email: string;
  recipient_name: string | null;
  game_name: string | null;
  contrat_reference: string | null;
  pdf_url: string;
  status: string;
  signed_at: string | null;
  email_opened_at: string | null;
  created_at: string;
  expires_at: string | null;
}

export interface ConventionSignatureByToken {
  id: string;
  token: string;
  recipient_email: string;
  recipient_name: string | null;
  client_name: string;
  formation_name: string;
  pdf_url: string;
  status: string;
  signed_at: string | null;
  email_opened_at: string | null;
  created_at: string;
  expires_at: string | null;
}

export interface DevisSignatureByToken {
  id: string;
  token: string;
  recipient_email: string;
  recipient_name: string | null;
  client_name: string;
  formation_name: string;
  devis_type: string;
  pdf_url: string;
  status: string;
  signed_at: string | null;
  email_opened_at: string | null;
  created_at: string;
  expires_at: string | null;
}

// ─── Evaluation / questionnaire types ────────────────────────────────

export interface TrainerEvaluationByToken {
  id: string;
  training_id: string;
  trainer_email: string | null;
  trainer_name: string | null;
  satisfaction_globale: number | null;
  points_forts: string | null;
  axes_amelioration: string | null;
  commentaires: string | null;
  status: string;
  date_submitted: string | null;
  trainings: {
    training_name: string;
    start_date: string;
    end_date: string | null;
    location: string | null;
  } | null;
}

export interface ReclamationByToken {
  id: string;
  token: string;
  client_name: string | null;
  client_email: string | null;
  canal: string | null;
  nature: string | null;
  problem_type: string | null;
  attendu_initial: string | null;
  resultat_constate: string | null;
  description: string | null;
  severity: string | null;
  status: string;
  date_reclamation: string | null;
}

export interface SponsorEvaluationByToken {
  id: string;
  training_id: string;
  participant_id: string | null;
  token: string;
  etat: string;
  sponsor_email: string | null;
  sponsor_name: string | null;
  company: string | null;
  training_name: string | null;
  training_start_date: string | null;
  training_end_date: string | null;
  satisfaction_globale: number | null;
  attentes_satisfaites: string | null;
  objectifs_atteints: string | null;
  impact_competences: string | null;
  description_impact: string | null;
  organisation_satisfaisante: boolean | null;
  communication_satisfaisante: boolean | null;
  recommandation: string | null;
  message_recommandation: string | null;
  consent_publication: boolean | null;
  points_forts: string | null;
  axes_amelioration: string | null;
  commentaires_libres: string | null;
  date_premiere_ouverture: string | null;
  date_soumission: string | null;
}

// ─── Mission types ───────────────────────────────────────────────────

export interface MissionPublicSummary {
  id: string;
  title: string;
  description: string | null;
  client_name: string | null;
  status: string;
  start_date: string | null;
  end_date: string | null;
  initial_amount: number | null;
  daily_rate: number | null;
  total_days: number | null;
  emoji: string | null;
  location: string | null;
}

export interface MissionActivityPublic {
  id: string;
  description: string;
  activity_date: string;
  duration_type: string;
  duration: number;
  billable_amount: number | null;
  invoice_url: string | null;
  invoice_number: string | null;
  is_billed: boolean;
  notes: string | null;
}

export interface MissionDocumentPublic {
  id: string;
  file_name: string;
  file_url: string;
  file_size: number | null;
  is_deliverable: boolean;
}

export interface MissionActionPublic {
  id: string;
  title: string;
  status: string;
  position: number;
}

export interface MissionMediaPublic {
  id: string;
  file_name: string;
  file_url: string;
  file_size: number | null;
  file_type: string;
  is_deliverable: boolean;
}

export interface MissionPagePublic {
  id: string;
  title: string;
  icon: string | null;
  content: string | null;
  comments_enabled: boolean;
  created_at: string;
}

/** Contact identifié par le token du lien de livraison (?c=...). */
export interface MissionContactByToken {
  id: string;
  mission_id: string;
  first_name: string | null;
  last_name: string | null;
  email: string | null;
  /** Commanditaire : accès au suivi de mission et aux informations financières. */
  is_sponsor?: boolean;
}

export interface MissionPageCommentPublic {
  id: string;
  page_id: string;
  parent_comment_id: string | null;
  block_id: string | null;
  quoted_text: string | null;
  author_name: string;
  author_contact_id: string | null;
  is_staff: boolean;
  body: string;
  is_resolved: boolean;
  created_at: string;
}

// ─── DB utilities ────────────────────────────────────────────────────

export interface DbSize {
  total_size_bytes: number;
  table_sizes: Record<string, number>;
}

// ─── RPC wrappers ────────────────────────────────────────────────────

// ─── Consommation des APIs payantes (Monitoring → Usage) ─────────────

export interface ApiUsageDailyRow {
  day: string;
  provider: string;
  origin: string;
  operation: string;
  model: string;
  trigger_source: string;
  calls: number;
  errors: number;
  input_tokens: number;
  output_tokens: number;
  cache_read_tokens: number;
  cache_write_tokens: number;
  audio_seconds: number;
  cost_usd: number;
  avg_duration_ms: number;
}

export interface ApiUsageTopCall {
  id: string;
  created_at: string;
  provider: string;
  origin: string;
  operation: string;
  model: string;
  trigger_source: string;
  input_tokens: number;
  output_tokens: number;
  cache_read_tokens: number;
  audio_seconds: number;
  cost_usd: number;
  duration_ms: number | null;
  status: string;
  error_message: string | null;
}

/**
 * Une ligne = un tour utilisateur d'un agent, tous ses appels confondus.
 * `errors > 0` marque une tâche qui n'a pas abouti : le coût d'un agent se
 * juge sur les tâches réussies.
 */
export interface ApiUsageTask {
  task_id: string;
  origin: string;
  started_at: string;
  calls: number;
  errors: number;
  input_tokens: number;
  output_tokens: number;
  cache_read_tokens: number;
  cache_write_tokens: number;
  cost_usd: number;
  duration_ms: number;
}

/**
 * Procédure de prévention en vigueur, telle que publiée aux apprenants.
 * Le RPC ne rend jamais les brouillons ni les versions archivées.
 */
export interface ActiveVhdProcedure {
  version: string;
  content: string;
  contact_name: string | null;
  contact_email: string | null;
  effective_from: string | null;
}

/** Une consultation du récit d'un signalement. */
export interface VhdNarrativeAccess {
  accessed_at: string;
  user_id: string | null;
  reader: string;
}

export const rpc = {
  // --- Training public ---
  getTrainingPublicInfo: (trainingId: string) =>
    call<TrainingPublicInfo>("get_training_public_info", { p_training_id: trainingId }),

  getTrainingSummaryInfo: (trainingId: string) =>
    call<TrainingSummaryInfo>("get_training_summary_info", { p_training_id: trainingId }),

  getTrainingSchedulesPublic: (trainingId: string) =>
    call<SchedulePublicInfo[]>("get_training_schedules_public", { p_training_id: trainingId }),

  getTrainingScheduleForDate: (trainingId: string, dayDate: string) =>
    call<ScheduleForDate>("get_training_schedule_for_date", { p_training_id: trainingId, p_day_date: dayDate }),

  getTrainingParticipantsList: (trainingId: string) =>
    call<ParticipantListItem[]>("get_training_participants_list", { p_training_id: trainingId }),

  getTrainerPublic: (trainerId: string) =>
    call<TrainerPublicInfo>("get_trainer_public", { p_trainer_id: trainerId }),

  getParticipantPublicInfo: (participantId: string) =>
    call<ParticipantPublicInfo>("get_participant_public_info", { p_participant_id: participantId }),

  getAppSettingPublic: (key: string) =>
    call<string>("get_app_setting_public", { p_key: key }),

  getPublicContact: () =>
    call<PublicContact>("get_public_contact", {}),

  // --- Questionnaire ---
  getQuestionnaireByToken: (token: string) =>
    call<Record<string, unknown>[]>("get_questionnaire_by_token", { p_token: token }),

  updateQuestionnaireByToken: (token: string, data: Record<string, unknown>) =>
    callVoid("update_questionnaire_by_token", { p_token: token, p_data: data }),

  insertQuestionnaireEvent: (questionnaireId: string, typeEvenement: string, metadata?: Record<string, unknown>) =>
    callVoid("insert_questionnaire_event", {
      p_questionnaire_id: questionnaireId,
      p_type_evenement: typeEvenement,
      p_metadata: metadata ?? {},
    }),

  updateParticipantAfterQuestionnaire: (token: string, company?: string) =>
    callVoid("update_participant_after_questionnaire", { p_token: token, p_company: company }),

  // --- Evaluation ---
  getEvaluationByToken: (token: string) =>
    call<Record<string, unknown>[]>("get_evaluation_by_token", { p_token: token }),

  updateEvaluationByToken: (token: string, data: Record<string, unknown>) =>
    callVoid("update_evaluation_by_token", { p_token: token, p_data: data }),

  // --- Trainer evaluation ---
  getTrainerEvaluationByToken: (token: string) =>
    call<TrainerEvaluationByToken>("get_trainer_evaluation_by_token", { p_token: token }),

  updateTrainerEvaluationByToken: (token: string, data: Record<string, unknown>) =>
    callVoid("update_trainer_evaluation_by_token", { p_token: token, p_data: data }),

  getPreviousTrainerEvaluations: (trainerEmail: string, excludeId: string) =>
    call<PreviousTrainerEvaluation[]>("get_previous_trainer_evaluations", {
      p_trainer_email: trainerEmail,
      p_exclude_id: excludeId,
    }),

  // --- Réclamations (espace apprenant) ---
  /**
   * Dépôt par un apprenant connecté. L'identité vient du compte côté base :
   * ni l'adresse ni le nom ne transitent par l'appelant, et le jeton de la
   * réclamation ne redescend pas au navigateur.
   */
  createLearnerReclamation: (input: {
    subject: string;
    description: string;
    nature: string;
    problemType: string;
    trainingId?: string | null;
  }) =>
    call<{ id: string }>("create_learner_reclamation", {
      p_subject: input.subject,
      p_description: input.description,
      p_nature: input.nature,
      p_problem_type: input.problemType,
      p_training_id: input.trainingId ?? null,
    }),

  // --- Sponsor evaluation ---
  getSponsorEvaluationByToken: (token: string) =>
    call<SponsorEvaluationByToken>("get_sponsor_evaluation_by_token", { p_token: token }),

  updateSponsorEvaluationByToken: (token: string, data: Record<string, unknown>) =>
    callVoid("update_sponsor_evaluation_by_token", { p_token: token, p_data: data }),

  // --- Participant cold evaluation ---
  getParticipantColdEvaluationByToken: (token: string) =>
    call<Record<string, unknown>>("get_participant_cold_evaluation_by_token", { p_token: token }),

  markParticipantColdEvaluationOpened: (token: string) =>
    callVoid("mark_participant_cold_evaluation_opened", { p_token: token }),

  submitParticipantColdEvaluation: (token: string, data: Record<string, unknown>) =>
    callVoid("submit_participant_cold_evaluation", { p_token: token, p_data: data }),

  // --- Stakeholder appreciation ---
  getStakeholderAppreciationByToken: (token: string) =>
    call<Record<string, unknown>>("get_stakeholder_appreciation_by_token", { p_token: token }),

  updateStakeholderAppreciationByToken: (token: string, data: Record<string, unknown>) =>
    callVoid("update_stakeholder_appreciation_by_token", { p_token: token, p_data: data }),

  // --- Reclamation ---
  getReclamationByToken: (token: string) =>
    call<ReclamationByToken>("get_reclamation_by_token", { p_token: token }),

  updateReclamationByToken: (token: string, data: Record<string, unknown>) =>
    callVoid("update_reclamation_by_token", { p_token: token, p_data: data }),

  // --- Attendance signatures ---
  getAttendanceByToken: (token: string) =>
    call<AttendanceByToken>("get_attendance_by_token", { p_token: token }),

  markAttendanceOpened: (token: string, timestamp: string) =>
    callVoid("mark_attendance_opened", { p_token: token, p_timestamp: timestamp }),

  // --- Convention signatures ---
  getConventionSignatureByToken: (token: string) =>
    call<ConventionSignatureByToken>("get_convention_signature_by_token", { p_token: token }),

  markConventionOpened: (token: string, timestamp: string) =>
    callVoid("mark_convention_opened", { p_token: token, p_timestamp: timestamp }),

  // --- Location contract signatures ---
  getLocationSignatureByToken: (token: string) =>
    call<LocationSignatureByToken>("get_location_signature_by_token", { p_token: token }),

  markLocationSignatureOpened: (token: string, openedAt: string) =>
    callVoid("mark_location_signature_opened", { p_token: token, p_opened_at: openedAt }),

  // --- Devis signatures ---
  getDevisSignatureByToken: (token: string) =>
    call<DevisSignatureByToken>("get_devis_signature_by_token", { p_token: token }),

  markDevisOpened: (token: string, timestamp: string) =>
    callVoid("mark_devis_opened", { p_token: token, p_timestamp: timestamp }),

  // --- Mission public ---
  getMissionPublicSummary: (missionId: string) =>
    call<MissionPublicSummary>("get_mission_public_summary", { p_mission_id: missionId }),

  getMissionActivitiesPublic: (missionId: string) =>
    call<MissionActivityPublic[]>("get_mission_activities_public", { p_mission_id: missionId }),

  getMissionDocumentsPublic: (missionId: string) =>
    call<MissionDocumentPublic[]>("get_mission_documents_public", { p_mission_id: missionId }),

  getMissionActionsPublic: (missionId: string) =>
    call<MissionActionPublic[]>("get_mission_actions_public", { p_mission_id: missionId }),

  getMissionMediaPublic: (missionId: string) =>
    call<MissionMediaPublic[]>("get_mission_media_public", { p_mission_id: missionId }),

  getMissionPagesPublicDeliverables: (missionId: string) =>
    call<MissionPagePublic[]>("get_mission_pages_public_deliverables", { p_mission_id: missionId }),

  getMissionContactByToken: (token: string) =>
    call<MissionContactByToken>("get_mission_contact_by_token", { p_token: token }),

  getMissionPageCommentsPublic: (missionId: string) =>
    call<MissionPageCommentPublic[]>("get_mission_page_comments_public", { p_mission_id: missionId }),

  // --- DB utilities ---
  getDbSize: () =>
    call<DbSize>("get_db_size", {}),

  // --- Consommation API ---
  getApiUsageDaily: (days: number) =>
    call<ApiUsageDailyRow[]>("get_api_usage_daily", { p_days: days }),

  getApiUsageTopCalls: (days: number, limit: number) =>
    call<ApiUsageTopCall[]>("get_api_usage_top_calls", { p_days: days, p_limit: limit }),

  getApiUsageByTask: (days: number, limit: number) =>
    call<ApiUsageTask[]>("get_api_usage_by_task", { p_days: days, p_limit: limit }),

  /** Procédure de prévention en vigueur, pour la page publique de session. */
  getActiveVhdProcedure: () =>
    call<ActiveVhdProcedure | null>("get_active_vhd_procedure", {}),

  /** Récit d'un signalement. La lecture est journalisée par la base. */
  readVhdNarrative: (reportId: string) =>
    call<string | null>("read_vhd_narrative", { p_report_id: reportId }),

  getVhdNarrativeAccess: (reportId: string) =>
    call<VhdNarrativeAccess[]>("get_vhd_narrative_access", { p_report_id: reportId }),

  // --- Rate limiting ---
  checkFormulairRateLimit: (ipAddress: string, maxRequests: number, windowSeconds: number) =>
    call<boolean>("check_formulaire_rate_limit", {
      p_ip_address: ipAddress,
      p_max_requests: maxRequests,
      p_window_seconds: windowSeconds,
    }),
};
