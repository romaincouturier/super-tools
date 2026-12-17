/**
 * Shared data fetchers for daily digest (email) and daily actions (TODO).
 *
 * Each function returns raw, format-agnostic data so consumers can render
 * however they need (HTML for emails, ActionItem for the TODO table).
 */

import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.49.4";
import { cfpAlertWindow, cfpDaysUntil, isCfpToSubmit } from "./cfp-alerts.ts";
import { daysUntil } from "./tender-tools.ts";
import { AWARD_NATURES_FILTER } from "./tender-natures.ts";
import { fetchTenderSourceHealth, type TenderSourceHealth } from "./tender-health.ts";
import { loadProjectAssignees, projectAssignmentTargets } from "./project-assignee.ts";
import { isConventionRequired } from "./convention-requirement.ts";
import { isActiveParticipant } from "./training-capacity.ts";
import { isConventionTask } from "./logistics-convention.ts";
import { travelCoveredIds, travelOverview, type TravelAlertLine } from "./travel-trips.ts";
import { isGenericTravelItem } from "./travel-rules.ts";
import {
  buildInvoiceLines,
  fetchPostTrainingChecks,
  invoiceTotalHt,
  isInterBilling,
  isPastTraining,
  POST_TRAINING_PARTICIPANT_COLUMNS,
  readAllRows,
  trainingEndDate,
  type InvoiceLine,
  type PostTrainingChecks,
  type PostTrainingParticipant,
  type PostTrainingRow,
} from "./post-training-actions.ts";

// ─── Types ───────────────────────────────────────────────────────────
export interface Recipient {
  userId: string;
  email: string;
  firstName: string;
  isAdmin: boolean;
}

export interface MissionActionItem {
  id: string;
  title: string;
  clientName: string | null;
  emoji: string | null;
  assignedTo: string | null;
  actionText: string;
  actionDate: string;
  isOverdue: boolean;
}

export interface ElearningGroupItem {
  id: string;
  trainingName: string;
  privateGroupUrl: string;
  assignedTo: string | null;
}

export interface MissionInvoiceItem {
  id: string;
  title: string;
  clientName: string | null;
  emoji: string | null;
  assignedTo: string | null;
  consumed: number;
  billed: number;
  remaining: number;
}

export interface MissionInvoiceFlagItem {
  id: string;
  title: string;
  clientName: string | null;
  emoji: string | null;
  assignedTo: string | null;
  note: string | null;
  amount: number | null;
}

/** Missions signalées « Facture à émettre » (facturation intermédiaire). */
export async function fetchMissionInvoiceFlags(supabase: SupabaseClient): Promise<MissionInvoiceFlagItem[]> {
  const { data } = await supabase
    .from("missions")
    .select("id, title, client_name, emoji, assigned_to, invoice_to_issue_note, invoice_to_issue_amount")
    .eq("invoice_to_issue", true)
    .or("archived.is.null,archived.eq.false");
  return (data || []).map((m: any) => ({
    id: m.id,
    title: m.title,
    clientName: m.client_name,
    emoji: m.emoji,
    assignedTo: m.assigned_to,
    note: m.invoice_to_issue_note,
    amount: m.invoice_to_issue_amount === null ? null : Number(m.invoice_to_issue_amount),
  }));
}

export interface UnbilledActivityItem {
  missionId: string;
  title: string;
  clientName: string | null;
  emoji: string | null;
  assignedTo: string | null;
  activityCount: number;
  totalUnbilled: number;
}

export interface MissionNoDateItem {
  id: string;
  title: string;
  clientName: string | null;
  emoji: string | null;
  assignedTo: string | null;
}

export interface CrmCardItem {
  id: string;
  title: string;
  company: string | null;
  firstName: string | null;
  lastName: string | null;
  email: string | null;
  phone: string | null;
  columnId: string;
  estimatedValue: number | null;
  emoji: string | null;
  assignedTo: string | null;
  category: "devis_a_faire" | "opportunites" | "devis_a_relancer";
}

export interface TrainingConventionItem {
  trainingId: string;
  trainingName: string;
  startDate: string;
  assignedTo: string | null;
  issue: "not_generated" | "not_signed" | "pending_signature";
  participantNames?: string[];
}

export interface ReviewArticleItem {
  id: string;
  title: string;
  columnId: string;
  columnName: string;
  createdAt: string;
  assignedUserIds: string[];
}

export interface BlockedArticleItem {
  id: string;
  title: string;
  columnName: string;
}

export interface UnresolvedCommentItem {
  cardId: string;
  cardTitle: string;
  commentCount: number;
  targetUserIds: string[];
}

export interface EventItem {
  id: string;
  title: string;
  eventDate: string;
  eventTime: string | null;
  location: string | null;
  assignedTo: string | null;
  daysUntil: number;
}

export interface EventNoSummaryItem {
  id: string;
  title: string;
  eventDate: string;
  assignedTo: string | null;
  daysAgo: number;
}

export interface CfpItem {
  id: string;
  title: string;
  cfpDeadline: string;
  cfpUrl: string | null;
  eventUrl: string | null;
  eventDate: string;
  location: string | null;
  assignedTo: string | null;
  daysUntil: number;
}

export interface CfpReminderItem {
  id: string;
  title: string;
  cfpDeadline: string;
  eventUrl: string | null;
  assignedTo: string | null;
}

export interface TrainingInvoiceItem {
  trainingId: string;
  trainingName: string;
  endDate: string;
  assignedTo: string | null;
  daysAgo: number;
  /** Détail des factures à émettre ; vide quand seule la règle historique (formation sans facture) s'applique. */
  lines: InvoiceLine[];
  totalHt: number;
}

export interface ReservationItem {
  entityType: "mission" | "training" | "event";
  entityId: string;
  title: string;
  emoji: string | null;
  location: string;
  startDate: string;
  assignedTo: string | null;
  /**
   * Display-ready list of pending checklist labels (emoji prefixed when
   * known). Source: `logistics_checklist_items` (is_done=false) for
   * missions/trainings; legacy booleans for events and as fallback when
   * an entity has no checklist yet.
   */
  pendingItems: string[];
}

// Map known legacy fields to a display emoji so the new (configurable)
// checklist still renders with familiar pictograms in alerts.
const LEGACY_FIELD_EMOJI: Record<string, string> = {
  train_booked: "🚄",
  hotel_booked: "🏨",
  restaurant_booked: "🍽️",
  room_rental_booked: "🚪",
  equipment_ready: "📦",
};

function emojiForChecklistItem(label: string, legacyField: string | null): string {
  if (legacyField && LEGACY_FIELD_EMOJI[legacyField]) return LEGACY_FIELD_EMOJI[legacyField];
  // Soft heuristic on label keywords (case-insensitive, accent-tolerant)
  const l = label.toLowerCase();
  if (l.includes("train")) return "🚄";
  if (l.includes("hôtel") || l.includes("hotel")) return "🏨";
  if (l.includes("restau")) return "🍽️";
  if (l.includes("salle")) return "🚪";
  if (l.includes("matériel") || l.includes("materiel") || l.includes("paperboard") || l.includes("vidéo")) return "📦";
  if (l.includes("buffet") || l.includes("pause")) return "☕";
  if (l.includes("email") || l.includes("logistique")) return "✉️";
  if (l.includes("visio") || l.includes("lien")) return "🔗";
  return "📋";
}

export interface OkrInitiativeItem {
  id: string;
  title: string;
  objectiveTitle: string;
  keyResultTitle: string;
  progressPercentage: number;
}

export interface TenderItem {
  id: string;
  objet: string;
  acheteur: string | null;
  source: string;
  deadline: string | null;
  daysLeft: number | null;
}

export interface TenderBacklogItem {
  /** Avis reçus mais jamais analysés, et depuis combien de jours. */
  count: number;
  oldestDays: number;
}

export interface SupportTicketItem {
  id: string;
  ticketNumber: string;
  title: string;
  type: string;
  priority: string;
  status: string;
  createdAt: string;
  daysOpen: number;
}

export interface MissionEmailDraftItem {
  id: string;
  missionId: string;
  missionTitle: string;
  emailType: string;
  contactEmail: string;
  contactName: string | null;
  subject: string;
  createdAt: string;
  status: string;
  scheduledFor: string | null;
}

export interface LogisticsReminderItem {
  id: string;
  entityType: "mission" | "training" | "event";
  entityId: string;
  entityTitle: string;
  label: string;
  dueDate: string;
  daysUntilDue: number;
  assignedTo: string | null;
  startDate: string | null;
  endDate: string | null;
}

/** Fetch columns that have at least one assigned user (dynamic review columns) */
export async function fetchAssignedColumns(supabase: SupabaseClient): Promise<Map<string, string[]>> {
  const { data } = await supabase
    .from("content_columns")
    .select("id, assigned_user_ids")
    .not("assigned_user_ids", "eq", "{}");
  const map = new Map<string, string[]>();
  if (data) {
    for (const col of data as any[]) {
      if (col.assigned_user_ids?.length) {
        map.set(col.id, col.assigned_user_ids);
      }
    }
  }
  return map;
}

// ─── Data Fetchers ───────────────────────────────────────────────────

export async function fetchRecipients(supabase: SupabaseClient): Promise<Recipient[]> {
  const { data: allProfiles } = await supabase
    .from("profiles")
    .select("user_id, email, first_name, is_admin");

  const { data: moduleAccess } = await supabase
    .from("user_module_access")
    .select("user_id, module");

  const moduleUserIds = new Set<string>();
  (moduleAccess || []).forEach((m: any) => {
    if (["formations", "crm", "missions", "supertilt_fr", "projets_transverses", "events"].includes(m.module)) {
      moduleUserIds.add(m.user_id);
    }
  });

  return (allProfiles || [])
    .filter((p: any) => p.is_admin || moduleUserIds.has(p.user_id))
    .map((p: any) => ({
      userId: p.user_id,
      email: p.email,
      firstName: p.first_name || p.email.split("@")[0],
      isAdmin: p.is_admin === true,
    }));
}

export async function fetchMissionActions(supabase: SupabaseClient, today: string): Promise<MissionActionItem[]> {
  // Visibility parity with the Kanban: include all missions still visible on
  // the board (in progress) and completed missions not yet archived (no end_date).
  const { data } = await supabase
    .from("missions")
    .select("id, title, client_name, emoji, assigned_to, waiting_next_action_date, waiting_next_action_text, status, end_date")
    .not("waiting_next_action_text", "is", null)
    .lte("waiting_next_action_date", today)
    .in("status", ["not_started", "in_progress", "pending", "completed"])
    .or("archived.is.null,archived.eq.false");

  if (!data) return [];
  return data
    .filter((m: any) => m.waiting_next_action_text?.trim())
    .filter((m: any) => !(m.status === "completed" && m.end_date))
    .map((m: any) => ({
      id: m.id,
      title: m.title,
      clientName: m.client_name,
      emoji: m.emoji,
      assignedTo: m.assigned_to,
      actionText: m.waiting_next_action_text,
      actionDate: m.waiting_next_action_date,
      isOverdue: m.waiting_next_action_date < today,
    }));
}

export async function fetchElearningGroups(supabase: SupabaseClient, today: string): Promise<ElearningGroupItem[]> {
  const { data } = await supabase
    .from("trainings")
    .select("id, training_name, start_date, end_date, private_group_url, community_lms_course_id, assigned_to, is_cancelled")
    .in("format_formation", ["e_learning"])
    .not("private_group_url", "is", null)
    .or(`start_date.is.null,start_date.lte.${today}`);

  if (!data) return [];
  return data
    .filter((t: any) => !t.is_cancelled && !t.community_lms_course_id && !(t.end_date && t.end_date < today) && t.private_group_url?.trim())
    .map((t: any) => ({
      id: t.id,
      trainingName: t.training_name,
      privateGroupUrl: t.private_group_url.trim(),
      assignedTo: t.assigned_to,
    }));
}

export async function fetchMissionsToInvoice(supabase: SupabaseClient, today: string): Promise<MissionInvoiceItem[]> {
  const { data } = await supabase
    .from("missions")
    .select("id, title, client_name, consumed_amount, billed_amount, emoji, assigned_to, waiting_next_action_date")
    .in("status", ["in_progress", "completed"])
    .or("archived.is.null,archived.eq.false");

  if (!data) return [];
  const results: MissionInvoiceItem[] = [];
  for (const m of data) {
    const consumed = Number(m.consumed_amount) || 0;
    const billed = Number(m.billed_amount) || 0;
    if (consumed <= 0 || billed >= consumed) continue;
    if (m.waiting_next_action_date && m.waiting_next_action_date > today) continue;
    results.push({
      id: m.id,
      title: m.title,
      clientName: m.client_name,
      emoji: m.emoji,
      assignedTo: m.assigned_to,
      consumed,
      billed,
      remaining: consumed - billed,
    });
  }
  return results;
}

export async function fetchUnbilledActivities(supabase: SupabaseClient, today: string): Promise<UnbilledActivityItem[]> {
  const { data: unbilledActivities } = await supabase
    .from("mission_activities")
    .select("id, mission_id, billable_amount")
    .eq("is_billed", false)
    .gt("billable_amount", 0);

  if (!unbilledActivities || unbilledActivities.length === 0) return [];

  const byMission = new Map<string, any[]>();
  for (const a of unbilledActivities) {
    const list = byMission.get(a.mission_id) || [];
    list.push(a);
    byMission.set(a.mission_id, list);
  }

  const missionIds = [...byMission.keys()];
  const { data: missions } = await supabase
    .from("missions")
    .select("id, title, client_name, emoji, assigned_to, waiting_next_action_date, archived")
    .in("id", missionIds)
    .or("archived.is.null,archived.eq.false");

  if (!missions) return [];
  const results: UnbilledActivityItem[] = [];
  for (const m of missions) {
    if (m.waiting_next_action_date && m.waiting_next_action_date > today) continue;
    const activities = byMission.get(m.id) || [];
    const totalUnbilled = activities.reduce((sum: number, a: any) => sum + (Number(a.billable_amount) || 0), 0);
    results.push({
      missionId: m.id,
      title: m.title,
      clientName: m.client_name,
      emoji: m.emoji,
      assignedTo: m.assigned_to,
      activityCount: activities.length,
      totalUnbilled,
    });
  }
  return results;
}

export async function fetchMissionsNoStartDate(supabase: SupabaseClient, today: string): Promise<MissionNoDateItem[]> {
  // Aligned with Kanban visibility: in progress + completed (still visible, no end_date).
  const { data } = await supabase
    .from("missions")
    .select("id, title, client_name, emoji, assigned_to, waiting_next_action_date, status, end_date")
    .in("status", ["not_started", "in_progress", "completed"])
    .is("start_date", null)
    .or("archived.is.null,archived.eq.false");

  if (!data) return [];
  return data
    .filter((m: any) => !(m.status === "completed" && m.end_date))
    .filter((m: any) => !(m.waiting_next_action_date && m.waiting_next_action_date > today))
    .map((m: any) => ({
      id: m.id,
      title: m.title,
      clientName: m.client_name,
      emoji: m.emoji,
      assignedTo: m.assigned_to,
    }));
}

export interface SupertiltActionItem {
  id: string;
  userId: string;
  assignedTo: string | null;
  targetUserIds: string[];
  assignmentWarning: string | null;
  assigneeName: string | null;
  title: string;
  description: string | null;
  deadline: string | null;
  isOverdue: boolean;
  missionId: string | null;
  board: "transverse" | "site";
}

export async function fetchSupertiltActions(supabase: SupabaseClient, today: string): Promise<SupertiltActionItem[]> {
  // Toutes les actions en attente des tableaux projets, pas seulement celles
  // dont la deadline est échue : chaque carte non terminée remonte chaque jour.
  const { data, error } = await supabase
    .from("supertilt_actions")
    .select("id, user_id, title, description, assigned_to, deadline, mission_id, board")
    .eq("is_completed", false);

  if (error) throw error;
  if (!data || data.length === 0) return [];
  const users = await loadProjectAssignees(supabase);

  return data.map((a: any) => {
    const assigneeName = a.assigned_to ? String(a.assigned_to).trim() : null;
    return {
      id: a.id,
      userId: a.user_id,
      ...projectAssignmentTargets(a, users),
      assigneeName,
      title: a.title,
      description: a.description,
      deadline: a.deadline,
      isOverdue: !!a.deadline && a.deadline < today,
      missionId: a.mission_id,
      board: a.board,
    };
  });
}

export async function fetchCrmAlerts(supabase: SupabaseClient, today: string): Promise<CrmCardItem[]> {
  const { data: crmColumns } = await supabase
    .from("crm_columns")
    .select("id, name, position")
    .eq("is_archived", false)
    .order("position", { ascending: true });

  const columns = crmColumns || [];
  const firstColumn = columns.length > 0 ? columns[0] : null;
  const contacteColumn = columns.find((c: any) => c.name.toLowerCase().includes("contact"));
  const devisEnvoyeColumn = columns.find((c: any) => c.name.toLowerCase().includes("devis envoy"));

  const targetColumnIds = new Set<string>();
  if (firstColumn) targetColumnIds.add(firstColumn.id);
  if (contacteColumn) targetColumnIds.add(contacteColumn.id);
  if (devisEnvoyeColumn) targetColumnIds.add(devisEnvoyeColumn.id);

  if (targetColumnIds.size === 0) return [];

  const { data: cards } = await supabase
    .from("crm_cards")
    .select("id, title, company, first_name, last_name, email, phone, column_id, estimated_value, emoji, assigned_to, waiting_next_action_date, next_action_done")
    .eq("sales_status", "OPEN")
    .in("column_id", [...targetColumnIds])
    // Fiches importées de noCRM : aucune action quotidienne.
    .or("source_metadata->>import_source.is.null,source_metadata->>import_source.neq.nocrm");

  const filteredCards = (cards || []).filter((c: any) => {
    if (c.next_action_done === true) return false;
    if (!c.waiting_next_action_date) return true;
    return c.waiting_next_action_date <= today;
  });

  return filteredCards.map((card: any) => {
    let category: CrmCardItem["category"];
    if (contacteColumn && card.column_id === contacteColumn.id) {
      category = "devis_a_faire";
    } else if (devisEnvoyeColumn && card.column_id === devisEnvoyeColumn.id) {
      category = "devis_a_relancer";
    } else if (firstColumn && card.column_id === firstColumn.id) {
      category = "opportunites";
    } else {
      category = "opportunites"; // fallback
    }
    return {
      id: card.id,
      title: card.title,
      company: card.company,
      firstName: card.first_name,
      lastName: card.last_name,
      email: card.email,
      phone: card.phone,
      columnId: card.column_id,
      estimatedValue: card.estimated_value ? Number(card.estimated_value) : null,
      emoji: card.emoji,
      assignedTo: card.assigned_to,
      category,
    };
  });
}

export async function fetchTrainingConventions(supabase: SupabaseClient, today: string): Promise<TrainingConventionItem[]> {
  const { data: allTrainings } = await supabase
    .from("trainings")
    .select("id, training_name, start_date, format_formation, session_type, convention_file_url, signed_convention_urls, sponsor_email, assigned_to, is_cancelled, is_free, excluded_from_bpf_and_audit")
    .gt("start_date", today)
    .or("is_cancelled.is.null,is_cancelled.eq.false");

  const trainings = (allTrainings || []).filter((t: any) => isConventionRequired(t));
  const trainingIds = trainings.map((t: any) => t.id);

  const { data: allParticipants } = trainingIds.length > 0
    ? await supabase
        .from("training_participants")
        .select("id, training_id, first_name, last_name, email, convention_file_url, signed_convention_url, sponsor_email, payment_mode")
        .in("training_id", trainingIds)
    : { data: [] };

  const { data: allSignatures } = trainingIds.length > 0
    ? await supabase
        .from("convention_signatures")
        .select("training_id, recipient_email, status")
        .in("training_id", trainingIds)
    : { data: [] };

  const participantsByTraining = new Map<string, any[]>();
  for (const p of (allParticipants || [])) {
    const list = participantsByTraining.get(p.training_id) || [];
    list.push(p);
    participantsByTraining.set(p.training_id, list);
  }

  // Un même destinataire peut avoir plusieurs lignes (relances) : "signed" prime
  // sur "pending", sinon une ancienne demande en attente masque la signature.
  const signaturesByKey = new Map<string, string>();
  for (const sig of (allSignatures || [])) {
    const key = `${sig.training_id}:${sig.recipient_email}`;
    if (signaturesByKey.get(key) === "signed") continue;
    signaturesByKey.set(key, sig.status);
  }


  const results: TrainingConventionItem[] = [];

  for (const t of trainings) {
    // session_type is the source of truth for inter vs intra (classe_virtuelle can be either)
    const isInter = t.session_type === "inter" || t.format_formation === "inter-entreprises" || t.format_formation === "e_learning";
    const isIntra = !isInter && (t.format_formation === "intra" || t.format_formation === "classe_virtuelle");

    // Convention non générée
    if (isIntra && !t.convention_file_url) {
      results.push({
        trainingId: t.id,
        trainingName: t.training_name,
        startDate: t.start_date,
        assignedTo: t.assigned_to,
        issue: "not_generated",
      });
    } else if (isInter) {
      const tParticipants = participantsByTraining.get(t.id) || [];
      const missing = tParticipants.filter((p: any) => !p.convention_file_url && p.payment_mode !== "online");
      if (missing.length > 0) {
        results.push({
          trainingId: t.id,
          trainingName: t.training_name,
          startDate: t.start_date,
          assignedTo: t.assigned_to,
          issue: "not_generated",
          participantNames: missing.map((p: any) => `${p.first_name || ""} ${p.last_name || ""}`.trim() || p.email),
        });
      }
    }

    // Convention non signée
    if (isIntra && t.convention_file_url) {
      const signedUrls = t.signed_convention_urls || [];
      if (signedUrls.length === 0) {
        const sigKey = `${t.id}:${t.sponsor_email}`;
        const sigStatus = signaturesByKey.get(sigKey);
        if (sigStatus !== "signed") {
          results.push({
            trainingId: t.id,
            trainingName: t.training_name,
            startDate: t.start_date,
            assignedTo: t.assigned_to,
            issue: sigStatus === "pending" ? "pending_signature" : "not_signed",
          });
        }
      }
    } else if (isInter) {
      const tParticipants = participantsByTraining.get(t.id) || [];
      const unsignedNames: string[] = [];
      for (const p of tParticipants) {
        if (p.payment_mode === "online") continue;
        if (!p.convention_file_url) continue;
        if (p.signed_convention_url) continue;
        const sigKey = `${t.id}:${p.sponsor_email}`;
        const sigStatus = signaturesByKey.get(sigKey);
        if (sigStatus === "signed") continue;
        unsignedNames.push(`${p.first_name || ""} ${p.last_name || ""}`.trim() || p.email);
      }
      if (unsignedNames.length > 0) {
        results.push({
          trainingId: t.id,
          trainingName: t.training_name,
          startDate: t.start_date,
          assignedTo: t.assigned_to,
          issue: "not_signed",
          participantNames: unsignedNames,
        });
      }
    }
  }

  return results;
}

/**
 * Fetch content cards located in kanban columns that have at least one
 * assigned user. Each card's `assignedUserIds` mirrors the column's
 * `assigned_user_ids`, so downstream per-user routing only notifies the
 * staff member(s) responsible for that column.
 */
export async function fetchReviewArticles(supabase: SupabaseClient): Promise<ReviewArticleItem[]> {
  const { data: columns, error: colErr } = await supabase
    .from("content_columns")
    .select("id, name, assigned_user_ids")
    .not("assigned_user_ids", "eq", "{}");

  if (colErr) {
    console.error("fetchReviewArticles columns error:", colErr.message);
    return [];
  }
  if (!columns || columns.length === 0) return [];

  const colMap = new Map<string, { name: string; users: string[] }>();
  for (const c of columns as any[]) {
    if (c.assigned_user_ids?.length) {
      const nameLower = (c.name || "").toLowerCase();
      if (nameLower.includes("bloqu") || nameLower.includes("attente")) continue;
      colMap.set(c.id, { name: c.name, users: c.assigned_user_ids });
    }
  }
  if (colMap.size === 0) return [];

  const { data: cards, error: cardsErr } = await supabase
    .from("content_cards")
    .select("id, title, column_id, created_at")
    .in("column_id", Array.from(colMap.keys()));

  if (cardsErr) {
    console.error("fetchReviewArticles cards error:", cardsErr.message);
    return [];
  }
  if (!cards) return [];

  return (cards as any[]).map((card) => {
    const col = colMap.get(card.column_id)!;
    return {
      id: card.id,
      title: card.title,
      columnId: card.column_id,
      columnName: col.name,
      createdAt: card.created_at,
      assignedUserIds: col.users,
    };
  });
}

export async function fetchBlockedArticles(supabase: SupabaseClient): Promise<BlockedArticleItem[]> {
  const { data } = await supabase
    .from("content_cards")
    .select("id, title, column_id, content_columns:column_id(name)")
    .not("column_id", "is", null);

  if (!data) return [];
  return data
    .filter((card: any) => {
      const name = ((card as any).content_columns?.name || "").toLowerCase();
      return name.includes("bloqu") || name.includes("attente");
    })
    .map((card: any) => ({
      id: card.id,
      title: card.title,
      columnName: (card as any).content_columns?.name || "",
    }));
}

export async function fetchUnresolvedComments(supabase: SupabaseClient, assignedColumns: Map<string, string[]>): Promise<UnresolvedCommentItem[]> {
  const { data } = await supabase
    .from("review_comments")
    .select("id, card_id, author_id, content, mentioned_user_ids, assigned_to, content_cards:card_id(title, column_id, content_columns:column_id(name))")
    .eq("status", "pending")
    .is("parent_comment_id", null);

  if (!data) return [];

  // Group comments by card (article)
  const byCard = new Map<string, { cardTitle: string; commentCount: number; targetUserIds: Set<string> }>();
  for (const c of data as any[]) {
    const card = c.content_cards;
    if (!card?.column_id) continue;
    const columnUserIds = assignedColumns.get(card.column_id);
    if (!columnUserIds?.length) continue;

    const cardId = c.card_id as string;
    let group = byCard.get(cardId);
    if (!group) {
      group = { cardTitle: card?.title || "Sans titre", commentCount: 0, targetUserIds: new Set<string>() };
      byCard.set(cardId, group);
    }
    group.commentCount++;
    for (const uid of columnUserIds) group.targetUserIds.add(uid);
    if (c.author_id) group.targetUserIds.add(c.author_id);
    if (c.assigned_to) group.targetUserIds.add(c.assigned_to);
    if (c.mentioned_user_ids && Array.isArray(c.mentioned_user_ids)) {
      for (const uid of c.mentioned_user_ids) group.targetUserIds.add(uid);
    }
  }

  const results: UnresolvedCommentItem[] = [];
  for (const [cardId, group] of byCard) {
    results.push({
      cardId,
      cardTitle: group.cardTitle,
      commentCount: group.commentCount,
      targetUserIds: [...group.targetUserIds],
    });
  }
  return results;
}

export async function fetchUpcomingEvents(supabase: SupabaseClient, today: string): Promise<EventItem[]> {
  const todayDate = new Date(today);
  const fifteenDays = new Date(todayDate);
  fifteenDays.setDate(fifteenDays.getDate() + 15);
  const maxDate = fifteenDays.toISOString().split("T")[0];

  const { data } = await supabase
    .from("events")
    .select("id, title, event_date, event_time, location, assigned_to")
    .gte("event_date", today)
    .lte("event_date", maxDate)
    .eq("status", "active")
    .order("event_date", { ascending: true });

  if (!data) return [];
  return data.map((ev: any) => ({
    id: ev.id,
    title: ev.title,
    eventDate: ev.event_date,
    eventTime: ev.event_time,
    location: ev.location,
    assignedTo: ev.assigned_to,
    daysUntil: Math.ceil((new Date(ev.event_date).getTime() - todayDate.getTime()) / (1000 * 60 * 60 * 24)),
  }));
}

export async function fetchPastEventsNoSummary(supabase: SupabaseClient, today: string): Promise<EventNoSummaryItem[]> {
  const todayDate = new Date(today);
  // Events in the last 60 days without summary notes
  const sixtyDaysAgo = new Date(todayDate);
  sixtyDaysAgo.setDate(sixtyDaysAgo.getDate() - 60);
  const minDate = sixtyDaysAgo.toISOString().split("T")[0];

  const { data } = await supabase
    .from("events")
    .select("id, title, event_date, assigned_to, summary_notes")
    .eq("status", "active")
    .lt("event_date", today)
    .gte("event_date", minDate)
    .is("summary_notes", null)
    .order("event_date", { ascending: false });

  if (!data) return [];
  return data.map((ev: any) => ({
    id: ev.id,
    title: ev.title,
    eventDate: ev.event_date,
    assignedTo: ev.assigned_to,
    daysAgo: Math.ceil((todayDate.getTime() - new Date(ev.event_date).getTime()) / (1000 * 60 * 60 * 24)),
  }));
}

export async function fetchCfpAlerts(supabase: SupabaseClient, today: string): Promise<CfpItem[]> {
  const { from, to } = cfpAlertWindow(today);

  const { data } = await supabase
    .from("events")
    .select("id, title, status, event_date, location, cfp_deadline, cfp_submitted_at, cfp_url, event_url, assigned_to")
    .eq("status", "active")
    .is("cfp_submitted_at", null)
    .not("cfp_deadline", "is", null)
    .gte("cfp_deadline", from)
    .lte("cfp_deadline", to)
    .order("cfp_deadline", { ascending: true });

  if (!data) return [];
  return data.filter((ev: any) => isCfpToSubmit(ev, today)).map((ev: any) => ({
    id: ev.id,
    title: ev.title,
    cfpDeadline: ev.cfp_deadline,
    cfpUrl: ev.cfp_url,
    eventUrl: ev.event_url,
    eventDate: ev.event_date,
    location: ev.location,
    assignedTo: ev.assigned_to,
    daysUntil: cfpDaysUntil(ev.cfp_deadline, today),
  }));
}

export async function fetchCfpReminders(supabase: SupabaseClient, today: string): Promise<CfpReminderItem[]> {
  const todayDate = new Date(today);
  const tenMonthsAgo = new Date(todayDate);
  tenMonthsAgo.setMonth(tenMonthsAgo.getMonth() - 10);
  const tenMonthsAgoStr = tenMonthsAgo.toISOString().split("T")[0];
  const tenMonthsAgoMinus7 = new Date(tenMonthsAgo);
  tenMonthsAgoMinus7.setDate(tenMonthsAgoMinus7.getDate() - 7);
  const tenMonthsAgoMinus7Str = tenMonthsAgoMinus7.toISOString().split("T")[0];

  const { data } = await supabase
    .from("events")
    .select("id, title, cfp_deadline, event_url, assigned_to")
    .eq("event_type", "external")
    .is("cfp_submitted_at", null)
    .not("cfp_deadline", "is", null)
    .gte("cfp_deadline", tenMonthsAgoMinus7Str)
    .lte("cfp_deadline", tenMonthsAgoStr);

  if (!data) return [];
  return data.map((ev: any) => ({
    id: ev.id,
    title: ev.title,
    cfpDeadline: ev.cfp_deadline,
    eventUrl: ev.event_url,
    assignedTo: ev.assigned_to,
  }));
}

export async function fetchPastTrainingsNoInvoice(supabase: SupabaseClient, today: string): Promise<TrainingInvoiceItem[]> {
  try {
    return await readPastTrainingsNoInvoice(supabase, today);
  } catch (e) {
    console.error("fetchPastTrainingsNoInvoice error:", e instanceof Error ? e.message : e);
    return [];
  }
}

async function readPastTrainingsNoInvoice(supabase: SupabaseClient, today: string): Promise<TrainingInvoiceItem[]> {
  const pastTrainings = await readAllRows<PostTrainingRow>((from, to) =>
    supabase
      .from("trainings")
      .select("id, training_name, client_name, start_date, end_date, invoice_file_url, sold_price_ht, assigned_to, format_formation, session_type, is_cancelled, is_free")
      .lt("start_date", today)
      .eq("no_invoice_required", false)
      .or("is_cancelled.is.null,is_cancelled.eq.false")
      .order("id")
      .range(from, to));

  const billableTrainings = pastTrainings.filter((t) => !t.is_free && isPastTraining(t, today));
  if (billableTrainings.length === 0) return [];

  // Toutes les inscriptions, par pages : au-delà de 1 000 lignes une lecture
  // unique est tronquée et des factures à émettre disparaissent du récap.
  const billableIds = new Set(billableTrainings.map((t) => t.id));
  const participantsByTraining = new Map<string, PostTrainingParticipant[]>();
  const allParticipants = await readAllRows<PostTrainingParticipant>((from, to) =>
    supabase.from("training_participants").select(POST_TRAINING_PARTICIPANT_COLUMNS).order("id").range(from, to));
  for (const p of allParticipants) {
    // Une personne repositionnée est facturée sur sa session d'arrivée.
    if (!billableIds.has(p.training_id) || !isActiveParticipant(p)) continue;
    const list = participantsByTraining.get(p.training_id) || [];
    list.push(p);
    participantsByTraining.set(p.training_id, list);
  }

  const results: TrainingInvoiceItem[] = [];
  for (const t of billableTrainings) {
    const endDate = trainingEndDate(t) as string;
    const participants = participantsByTraining.get(t.id) || [];
    const allPaidOnline = participants.length > 0 && participants.every((p) => p.payment_mode === "online");
    const lines = allPaidOnline ? [] : buildInvoiceLines(t, participants);

    if (lines.length === 0) {
      // Règle historique : formation terminée sans facture, hors paiements en
      // ligne et hors inter dont chaque inscription sur facture est facturée.
      if (t.invoice_file_url || t.session_type === "intra" || allPaidOnline) continue;
      if (participants.length > 0 && isInterBilling(t)) {
        const invoiceParticipants = participants.filter((p) => p.payment_mode !== "online");
        if (invoiceParticipants.length > 0 && invoiceParticipants.every((p) => p.invoice_file_url)) continue;
      }
    }

    results.push({
      trainingId: t.id,
      trainingName: t.training_name || "Formation",
      endDate,
      assignedTo: t.assigned_to,
      daysAgo: Math.ceil((Date.now() - new Date(endDate).getTime()) / (1000 * 60 * 60 * 24)),
      lines,
      totalHt: invoiceTotalHt(lines),
    });
  }
  return results;
}

export async function fetchReservationAlerts(supabase: SupabaseClient, today: string): Promise<ReservationItem[]> {
  const todayDate = new Date(today);
  const sixtyDaysLater = new Date(todayDate);
  sixtyDaysLater.setDate(sixtyDaysLater.getDate() + 60);
  const sixtyDaysStr = sixtyDaysLater.toISOString().split("T")[0];

  const results: ReservationItem[] = [];
  const coveredByTravel: Record<string, Set<string>> = {};
  const travelOwns = (type: string, id: string) => coveredByTravel[type]?.has(id) === true;

  // ── Helpers ───────────────────────────────────────────────────────────
  // Pre-fetch all pending checklist items for the upcoming entities in one
  // round-trip; group by entity for cheap lookup.
  async function fetchPendingChecklists(
    entityType: "mission" | "training" | "event",
    entityIds: string[],
    // Formations exclues du BPF et de l'audit : pas de tâche convention.
    noConventionIds: Set<string> = new Set(),
  ): Promise<Map<string, string[]>> {
    const map = new Map<string, string[]>();
    if (!entityIds.length) return map;
    // Les points d'un déplacement sont rappelés avec lui (une ligne par déplacement).
    const { data } = await supabase
      .from("logistics_checklist_items")
      .select("entity_id, label, legacy_field, is_done, position, due_date, notify_days_before")
      .eq("entity_type", entityType)
      .in("entity_id", entityIds)
      .is("trip_id", null)
      .order("position", { ascending: true });
    const covered = await travelCoveredIds(supabase, entityType, entityIds);
    coveredByTravel[entityType] = covered;
    const todayMs = new Date(today).getTime();
    for (const it of (data || []) as any[]) {
      if (covered.has(it.entity_id) && isGenericTravelItem(it)) {
        if (!map.has(it.entity_id)) map.set(it.entity_id, []);
        continue;
      }
      if (noConventionIds.has(it.entity_id) && isConventionTask(it.label)) {
        if (!map.has(it.entity_id)) map.set(it.entity_id, []);
        continue;
      }
      if (it.is_done) {
        // ensure entity is registered (so we can tell "has checklist" later)
        if (!map.has(it.entity_id)) map.set(it.entity_id, []);
        continue;
      }
      // Un item avec un rappel programmé (échéance + délai d'alerte) est piloté
      // par fetchLogisticsReminders : on ne l'affiche pas dans les réservations
      // à 60 jours avant l'ouverture de sa fenêtre de rappel, sinon la formation
      // apparaît chaque jour alors que l'échéance est encore lointaine.
      if (it.due_date && it.notify_days_before !== null && it.notify_days_before !== undefined) {
        const threshold = new Date(it.due_date).getTime() - it.notify_days_before * 24 * 60 * 60 * 1000;
        if (todayMs < threshold) {
          if (!map.has(it.entity_id)) map.set(it.entity_id, []);
          continue;
        }
      }
      const arr = map.get(it.entity_id) || [];
      arr.push(`${emojiForChecklistItem(it.label, it.legacy_field)} ${it.label}`);
      map.set(it.entity_id, arr);
    }
    // Mark entities that have a checklist (even if all done) so callers
    // can distinguish "has checklist, nothing pending" from "no checklist".
    const { data: allEntities } = await supabase
      .from("logistics_checklist_items")
      .select("entity_id")
      .eq("entity_type", entityType)
      .in("entity_id", entityIds)
      .is("trip_id", null)
      .limit(1000);
    for (const row of (allEntities || []) as any[]) {
      if (!map.has(row.entity_id)) map.set(row.entity_id, []);
    }
    return map;
  }

  // Missions
  const { data: missions } = await supabase
    .from("missions")
    .select("id, title, client_name, location, start_date, train_booked, hotel_booked, assigned_to, emoji")
    .not("location", "is", null)
    .not("start_date", "is", null)
    .gte("start_date", today)
    .lte("start_date", sixtyDaysStr)
    .in("status", ["pending", "in_progress", "not_started"]);

  const missionChecklists = await fetchPendingChecklists(
    "mission",
    (missions || []).map((m: any) => m.id),
  );

  if (missions) {
    for (const m of missions) {
      if (!m.location?.trim()) continue;
      const fromChecklist = missionChecklists.get(m.id);
      let pendingItems: string[];
      if (fromChecklist !== undefined) {
        pendingItems = fromChecklist;
      } else {
        // Legacy fallback (entity has no checklist yet)
        pendingItems = [];
        if (!m.train_booked && !travelOwns("mission", m.id)) pendingItems.push("🚄 Train");
        if (!m.hotel_booked && !travelOwns("mission", m.id)) pendingItems.push("🏨 Hôtel");
      }
      if (pendingItems.length === 0) continue;
      results.push({
        entityType: "mission",
        entityId: m.id,
        title: m.title,
        emoji: m.emoji,
        location: m.location,
        startDate: m.start_date,
        assignedTo: m.assigned_to,
        pendingItems,
      });
    }
  }

  // Trainings
  const { data: trainings } = await supabase
    .from("trainings")
    .select("id, training_name, location, start_date, train_booked, hotel_booked, restaurant_booked, room_rental_booked, equipment_ready, format_formation, session_type, assigned_to, is_cancelled, is_free, excluded_from_bpf_and_audit")
    .not("start_date", "is", null)
    .gte("start_date", today)
    .lte("start_date", sixtyDaysStr)
    .or("is_cancelled.is.null,is_cancelled.eq.false");

  const trainingChecklists = await fetchPendingChecklists(
    "training",
    (trainings || []).map((t: any) => t.id),
    new Set((trainings || []).filter((t: any) => t.excluded_from_bpf_and_audit === true).map((t: any) => t.id)),
  );

  if (trainings) {
    for (const t of trainings) {
      const hasLocation = !!t.location?.trim();
      const isPresentiel = t.format_formation !== "e_learning" && t.format_formation !== "classe_virtuelle";
      const isInter = t.format_formation === "inter-entreprises" || t.session_type === "inter";

      const fromChecklist = trainingChecklists.get(t.id);
      let pendingItems: string[];
      if (fromChecklist !== undefined) {
        pendingItems = fromChecklist;
      } else {
        // Legacy fallback (training created before checklist bootstrap)
        pendingItems = [];
        if (isPresentiel && hasLocation) {
          if (!t.train_booked && !travelOwns("training", t.id)) pendingItems.push("🚄 Train");
          if (!t.hotel_booked && !travelOwns("training", t.id)) pendingItems.push("🏨 Hôtel");
          if (isInter && !t.restaurant_booked) pendingItems.push("🍽️ Restaurant");
          if (!t.room_rental_booked) pendingItems.push("🚪 Salle");
        }
        if (isPresentiel && !t.equipment_ready) pendingItems.push("📦 Matériel");
      }
      if (pendingItems.length === 0) continue;

      results.push({
        entityType: "training",
        entityId: t.id,
        title: t.training_name,
        emoji: "🎓",
        location: hasLocation ? t.location : "",
        startDate: t.start_date,
        assignedTo: t.assigned_to,
        pendingItems,
      });
    }
  }

  // Events
  const { data: events } = await supabase
    .from("events")
    .select("id, title, event_date, location, location_type, event_type, train_booked, hotel_booked, room_rental_booked, restaurant_booked, assigned_to")
    .eq("event_type", "internal")
    .eq("location_type", "physical")
    .eq("status", "active")
    .not("location", "is", null)
    .gte("event_date", today)
    .lte("event_date", sixtyDaysStr);

  const eventChecklists = await fetchPendingChecklists(
    "event",
    (events || []).map((e: any) => e.id),
  );

  if (events) {
    for (const ev of events) {
      if (!ev.location?.trim()) continue;
      const fromChecklist = eventChecklists.get(ev.id);
      let pendingItems: string[];
      if (fromChecklist !== undefined) {
        pendingItems = fromChecklist;
      } else {
        // Legacy fallback (event has no checklist yet)
        pendingItems = [];
        if (!ev.train_booked && !travelOwns("event", ev.id)) pendingItems.push("🚄 Train");
        if (!ev.hotel_booked && !travelOwns("event", ev.id)) pendingItems.push("🏨 Hôtel");
        if (!ev.room_rental_booked) pendingItems.push("🚪 Salle");
        if (!ev.restaurant_booked) pendingItems.push("🍽️ Restaurant");
      }
      if (pendingItems.length === 0) continue;
      results.push({
        entityType: "event",
        entityId: ev.id,
        title: ev.title,
        emoji: "📅",
        location: ev.location,
        startDate: ev.event_date,
        assignedTo: ev.assigned_to,
        pendingItems,
      });
    }
  }

  return results;
}

export async function fetchOkrInitiatives(supabase: SupabaseClient): Promise<OkrInitiativeItem[]> {
  const { data: activeInitiatives } = await supabase
    .from("okr_initiatives")
    .select("id, title, progress_percentage, key_result_id, status")
    .in("status", ["active", "draft"]);

  if (!activeInitiatives || activeInitiatives.length === 0) return [];

  const krIds = [...new Set(activeInitiatives.map((i: any) => i.key_result_id))];
  const { data: keyResults } = await supabase
    .from("okr_key_results")
    .select("id, title, objective_id")
    .in("id", krIds);

  let objectiveMap: Record<string, any> = {};
  if (keyResults && keyResults.length > 0) {
    const objIds = [...new Set(keyResults.map((kr: any) => kr.objective_id))];
    const { data: objectives } = await supabase
      .from("okr_objectives")
      .select("id, title, status")
      .in("id", objIds)
      .in("status", ["active"]);
    if (objectives) {
      for (const o of objectives) objectiveMap[o.id] = o;
    }
  }

  const krMap: Record<string, any> = {};
  if (keyResults) {
    for (const kr of keyResults) krMap[kr.id] = kr;
  }

  const results: OkrInitiativeItem[] = [];
  for (const init of activeInitiatives) {
    const kr = krMap[init.key_result_id];
    if (!kr) continue;
    const obj = objectiveMap[kr.objective_id];
    if (!obj) continue;
    results.push({
      id: init.id,
      title: init.title,
      objectiveTitle: obj.title,
      keyResultTitle: kr.title,
      progressPercentage: init.progress_percentage,
    });
  }
  return results;
}

/**
 * Fetch pending mission email drafts awaiting validation by the comms manager.
 */
/** Signaux « demander un avis / témoignage » encore à faire (remplacent les brouillons d'emails). */
export async function fetchPendingEmailDrafts(supabase: SupabaseClient): Promise<MissionEmailDraftItem[]> {
  const { data: rows, error } = await (supabase as any)
    .from("testimonial_requests")
    .select("id, mission_id, contact_email, contact_name, created_at, status")
    .eq("status", "todo")
    .not("mission_id", "is", null)
    .order("created_at", { ascending: true });
  if (error) {
    console.error("fetchPendingEmailDrafts error:", error.message);
    return [];
  }
  if (!rows || rows.length === 0) return [];
  const missionIds = [...new Set(rows.map((d: any) => d.mission_id))];
  const { data: missions } = await supabase.from("missions").select("id, title").in("id", missionIds);
  const missionMap = new Map((missions || []).map((m: any) => [m.id, m.title]));
  return rows.map((d: any) => ({
    id: d.id,
    missionId: d.mission_id,
    missionTitle: missionMap.get(d.mission_id) || "Mission",
    emailType: "testimonial",
    contactEmail: d.contact_email,
    contactName: d.contact_name,
    subject: "",
    createdAt: d.created_at?.slice(0, 10) || "",
    status: d.status,
    scheduledFor: null,
  }));
}

/**
 * Fetch logistics checklist items that should alert today.
 *
 * Items qualify when:
 *   - `is_done` = false
 *   - `due_date` is set AND `notify_days_before` is set
 *   - today ≥ due_date − notify_days_before
 *
 * Entity title is resolved by a second query per entity_type (cheaper
 * than a wider join and avoids PostgREST relation quirks).
 */
export async function fetchLogisticsReminders(supabase: SupabaseClient, today: string): Promise<LogisticsReminderItem[]> {
  const { data: items, error } = await supabase
    .from("logistics_checklist_items")
    .select("id, entity_type, entity_id, label, due_date, notify_days_before")
    .eq("is_done", false)
    .is("trip_id", null)
    .not("due_date", "is", null)
    .not("notify_days_before", "is", null);
  if (error) {
    console.error("fetchLogisticsReminders error:", error.message);
    return [];
  }
  if (!items || items.length === 0) return [];

  const todayMs = new Date(today).getTime();
  const due: Array<{ row: any; daysUntil: number }> = [];
  for (const row of items as any[]) {
    const dueMs = new Date(row.due_date).getTime();
    const threshold = dueMs - (row.notify_days_before * 24 * 60 * 60 * 1000);
    if (todayMs >= threshold) {
      due.push({ row, daysUntil: Math.ceil((dueMs - todayMs) / (1000 * 60 * 60 * 24)) });
    }
  }
  if (due.length === 0) return [];

  // Resolve entity titles in two batched queries
  const missionIds = Array.from(new Set(due.filter((d) => d.row.entity_type === "mission").map((d) => d.row.entity_id)));
  const trainingIds = Array.from(new Set(due.filter((d) => d.row.entity_type === "training").map((d) => d.row.entity_id)));
  const eventIds = Array.from(new Set(due.filter((d) => d.row.entity_type === "event").map((d) => d.row.entity_id)));

  const titleMap = new Map<string, { title: string; assignedTo: string | null; startDate: string | null; endDate: string | null }>();
  const noConventionTrainingIds = new Set<string>();

  if (missionIds.length) {
    const { data } = await supabase
      .from("missions")
      .select("id, title, assigned_to, start_date")
      .in("id", missionIds);
    (data || []).forEach((m: any) => titleMap.set(`mission:${m.id}`, { title: m.title, assignedTo: m.assigned_to, startDate: m.start_date ?? null, endDate: null }));
  }
  if (trainingIds.length) {
    const { data } = await supabase
      .from("trainings")
      .select("id, training_name, assigned_to, start_date, end_date, excluded_from_bpf_and_audit")
      .in("id", trainingIds);
    (data || []).forEach((t: any) => { if (t.excluded_from_bpf_and_audit === true) noConventionTrainingIds.add(t.id); });
    (data || []).forEach((t: any) => titleMap.set(`training:${t.id}`, { title: t.training_name, assignedTo: t.assigned_to, startDate: t.start_date ?? null, endDate: t.end_date ?? null }));
  }
  if (eventIds.length) {
    const { data } = await supabase
      .from("events")
      .select("id, title, assigned_to, event_date")
      .in("id", eventIds);
    (data || []).forEach((e: any) => titleMap.set(`event:${e.id}`, { title: e.title, assignedTo: e.assigned_to, startDate: e.event_date ?? null, endDate: null }));
  }

  return due
    .filter(({ row }) => !(row.entity_type === "training" && noConventionTrainingIds.has(row.entity_id) && isConventionTask(row.label)))
    .map(({ row, daysUntil }) => {
    const key = `${row.entity_type}:${row.entity_id}`;
    const entity = titleMap.get(key);
    return {
      id: row.id,
      entityType: row.entity_type,
      entityId: row.entity_id,
      entityTitle: entity?.title || "Sans titre",
      label: row.label,
      dueDate: row.due_date,
      daysUntilDue: daysUntil,
      assignedTo: entity?.assignedTo ?? null,
      startDate: entity?.startDate ?? null,
      endDate: entity?.endDate ?? null,
    } satisfies LogisticsReminderItem;
  });
}

/**
 * Fetch pending support tickets (nouveau, qualification, vibe_coding).
 * Excludes resolved tickets and tickets whose dev is already finished
 * (coding_status = 'done'), qui n'attendent plus d'action de notre part.
 */
export async function fetchPendingSupportTickets(supabase: SupabaseClient, today: string): Promise<SupportTicketItem[]> {
  const PENDING_STATUSES = ["nouveau", "qualification", "vibe_coding"];

  const { data, error } = await supabase
    .from("support_tickets")
    .select("id, ticket_number, title, type, priority, status, created_at, coding_status")
    .in("status", PENDING_STATUSES)
    .or("coding_status.is.null,coding_status.neq.done")
    .order("priority", { ascending: true })
    .order("created_at", { ascending: true });

  if (error) {
    console.error("fetchPendingSupportTickets error:", error.message);
    return [];
  }
  if (!data || data.length === 0) return [];


  return data.map((t: any) => {
    const created = t.created_at?.slice(0, 10) || today;
    const daysOpen = Math.max(0, Math.floor((new Date(today).getTime() - new Date(created).getTime()) / 86400000));
    return {
      id: t.id,
      ticketNumber: t.ticket_number,
      title: t.title,
      type: t.type,
      priority: t.priority,
      status: t.status,
      createdAt: created,
      daysOpen,
    };
  });
}

/**
 * Fetch SuperTilt order_items for daily alerts.
 * Includes statuses: to_validate, received, dropshipping.
 * For dropshipping items, also tracks whether a shipment follow-up email was sent.
 */
export interface SupertiltAlertItem {
  id: string;
  productName: string | null;
  wcOrderId: number;
  orderNumber: string | null;
  customerEmail: string | null;
  createdAt: string;
  kanbanStatus: "to_validate" | "received" | "dropshipping";
  gameType: string | null;
  blockReason: string | null;
  relanceSent: boolean;
}

export async function fetchSupertiltAlerts(supabase: SupabaseClient): Promise<SupertiltAlertItem[]> {
  const { data, error } = await supabase
    .from("order_items")
    .select("id, product_name, wc_order_id, created_at, kanban_status, game_type, block_reason, woocommerce_orders(order_number, customer_email)")
    .in("kanban_status", ["to_validate", "received", "dropshipping"])
    .is("archived_at", null)
    .is("shipped_confirmed_at", null)
    .is("hand_delivered_at", null)
    .order("created_at", { ascending: true })
    .limit(500);
  if (error) {
    console.error("fetchSupertiltAlerts error:", error.message);
    return [];
  }
  const items = data ?? [];

  // Lookup which dropshipping items have a shipment follow-up logged
  const dropshippingIds = items
    .filter((r: any) => r.kanban_status === "dropshipping")
    .map((r: any) => r.id);

  const relanceSet = new Set<string>();
  if (dropshippingIds.length > 0) {
    const { data: logs } = await supabase
      .from("order_email_log")
      .select("order_item_id")
      .eq("template_key", "shipment_followup")
      .in("order_item_id", dropshippingIds);
    for (const l of (logs ?? []) as any[]) {
      if (l.order_item_id) relanceSet.add(l.order_item_id);
    }
  }

  return items.map((r: any) => ({
    id: r.id,
    productName: r.product_name,
    wcOrderId: r.wc_order_id,
    orderNumber: r.woocommerce_orders?.order_number ?? null,
    customerEmail: r.woocommerce_orders?.customer_email ?? null,
    createdAt: r.created_at,
    kanbanStatus: r.kanban_status,
    gameType: r.game_type ?? null,
    blockReason: r.block_reason ?? null,
    relanceSent: relanceSet.has(r.id),
  }));
}

/**
 * Restock items awaiting delivery with an estimated delivery date.
 * Surfaced daily until the item is marked as received.
 */
export interface RestockDeliveryItem {
  itemId: string;
  restockId: string;
  gameId: string;
  gameTitle: string;
  label: string;
  estimatedDeliveryDate: string | null; // null => date manquante à renseigner
}

export async function fetchRestockDeliveries(supabase: SupabaseClient): Promise<RestockDeliveryItem[]> {
  const { data, error } = await supabase
    .from("game_restock_items")
    .select("id, restock_id, label, estimated_delivery_date, game_restocks!inner(id, game_id, status, games(title))")
    .eq("status", "awaiting_delivery");
  if (error) {
    console.error("fetchRestockDeliveries error:", error.message);
    return [];
  }
  return (data ?? [])
    .filter((r: any) => r.game_restocks?.status === "in_progress")
    .map((r: any) => ({
      itemId: r.id,
      restockId: r.restock_id,
      gameId: r.game_restocks?.game_id,
      gameTitle: r.game_restocks?.games?.title ?? "Jeu",
      label: r.label,
      estimatedDeliveryDate: r.estimated_delivery_date,
    }));
}

/**
 * All in-progress restocks (surfaced daily until closed).
 */
export interface InProgressRestockItem {
  restockId: string;
  gameId: string;
  gameTitle: string;
  startedAt: string | null;
  itemsTotal: number;
  itemsDone: number;
}

export async function fetchInProgressRestocks(supabase: SupabaseClient): Promise<InProgressRestockItem[]> {
  const { data, error } = await supabase
    .from("game_restocks")
    .select("id, game_id, status, started_at, games(title), game_restock_items(id, status)")
    .neq("status", "cancelled");
  if (error) {
    console.error("fetchInProgressRestocks error:", error.message);
    return [];
  }
  return (data ?? [])
    .map((r: any) => {
      const items = (r.game_restock_items ?? []) as any[];
      const itemsDone = items.filter((i) => i.status === "received").length;
      return {
        restockId: r.id,
        gameId: r.game_id,
        gameTitle: r.games?.title ?? "Jeu",
        startedAt: r.started_at ?? null,
        itemsTotal: items.length,
        itemsDone,
      };
    })
    // Reste dans le mail tant que toutes les actions ne sont pas terminées
    .filter((r) => r.itemsTotal === 0 || r.itemsDone < r.itemsTotal);
}






/**
 * Fetch LMS community publications awaiting staff handling.
 * A "publication à traiter" = a practice post tied to a work deposit that is
 * neither marked staff-treated nor has any staff reply. Grouped per course.
 */
export interface LmsCommunityPendingItem {
  courseId: string;
  courseTitle: string;
  pendingCount: number;
}

export async function fetchLmsCommunityPending(supabase: SupabaseClient): Promise<LmsCommunityPendingItem[]> {
  const { data: posts, error } = await supabase
    .from("practice_posts")
    .select("id, course_id, is_staff_treated")
    .not("deposit_id", "is", null);
  if (error) {
    console.error("fetchLmsCommunityPending error:", error.message);
    return [];
  }
  const allPosts = (posts ?? []) as any[];
  if (allPosts.length === 0) return [];

  const pendingByCourse = new Map<string, number>();
  for (const p of allPosts) {
    if (!p.is_staff_treated) {
      pendingByCourse.set(p.course_id, (pendingByCourse.get(p.course_id) ?? 0) + 1);
    }
  }
  if (pendingByCourse.size === 0) return [];

  const courseIds = [...pendingByCourse.keys()];
  const { data: courses } = await supabase
    .from("lms_courses")
    .select("id, title")
    .in("id", courseIds);
  const titleById = new Map<string, string>((courses ?? []).map((c: any) => [c.id, c.title]));

  // N'inclure que les cours qui existent encore (sinon lien cassé + entrées en double
  // pour des cours supprimés/orphelins).
  return courseIds
    .filter((cid) => titleById.has(cid))
    .map((cid) => ({
      courseId: cid,
      courseTitle: titleById.get(cid) || "Communauté",
      pendingCount: pendingByCourse.get(cid) ?? 0,
    }));
}

// ─── Convenience: fetch everything at once ───────────────────────────


/**
 * Appels d'offres publics en attente de décision.
 *
 * Remontés par urgence, pas par date d'arrivée : un avis à J-5 doit revenir
 * tous les matins, un avis à J-40 n'a rien à faire dans la liste du jour. Les
 * avis sans date limite publiée remontent aussi, ils ne peuvent simplement pas
 * être priorisés.
 */
export async function fetchTendersToDecide(
  supabase: SupabaseClient,
  today: string,
): Promise<TenderItem[]> {
  const HORIZON_DAYS = 21;

  const { data, error } = await supabase
    .from("tender_opportunities")
    .select("id, objet, acheteur, source, datelimitereponse")
    .in("status", ["raw", "to_review"])
    .is("duplicate_of", null)
    // Même règle que l'écran de revue : un avis d'attribution ne se décide pas,
    // il est ingéré pour connaître le titulaire sortant. Sans ce filtre, le mail
    // du matin propose « Go / No Go » sur des marchés déjà attribués.
    .not("nature", "in", AWARD_NATURES_FILTER)
    .order("datelimitereponse", { ascending: true, nullsFirst: false })
    .limit(50);

  if (error) {
    console.error("fetchTendersToDecide error:", error.message);
    return [];
  }
  if (!data || data.length === 0) return [];

  const now = new Date(today);
  // deno-lint-ignore no-explicit-any
  return (data as any[])
    .map((t) => {
      const deadline = t.datelimitereponse as string | null;
      const daysLeft = daysUntil(deadline, now);
      return {
        id: t.id as string,
        objet: (t.objet as string) || "(sans objet)",
        acheteur: (t.acheteur as string) ?? null,
        source: (t.source as string) ?? "boamp",
        deadline,
        daysLeft,
      };
    })
    // Une échéance dépassée n'a plus à être proposée : le cron d'expiration
    // la sortira de la liste, inutile d'en parler ce matin.
    .filter((t) => t.daysLeft === null || (t.daysLeft >= 0 && t.daysLeft <= HORIZON_DAYS));
}


/**
 * Santé du flux de détection.
 *
 * Un avis reste en `raw` tant qu'il n'a pas été analysé. Une file qui stagne
 * est le seul symptôme visible d'une chaîne cassée : sans cette alerte, une
 * ingestion en panne ou une analyse qui ne tourne plus passe inaperçue, et on
 * s'en aperçoit en ratant une échéance.
 */
export async function fetchTenderBacklog(
  supabase: SupabaseClient,
  today: string,
): Promise<TenderBacklogItem | null> {
  const STALE_DAYS = 3;
  const cutoff = new Date(new Date(today).getTime() - STALE_DAYS * 86400000).toISOString();

  const { data, error } = await supabase
    .from("tender_opportunities")
    .select("created_at")
    .eq("status", "raw")
    .is("duplicate_of", null)
    .lt("created_at", cutoff)
    .order("created_at", { ascending: true })
    .limit(200);

  if (error) {
    console.error("fetchTenderBacklog error:", error.message);
    return null;
  }
  if (!data || data.length === 0) return null;

  const oldest = new Date(data[0].created_at as string).getTime();
  return {
    count: data.length,
    oldestDays: Math.max(0, Math.floor((new Date(today).getTime() - oldest) / 86400000)),
  };
}

export interface DailyData {
  recipients: Recipient[];
  missionActions: MissionActionItem[];
  elearningGroups: ElearningGroupItem[];
  missionsToInvoice: MissionInvoiceItem[];
  missionInvoiceFlags: MissionInvoiceFlagItem[];
  unbilledActivities: UnbilledActivityItem[];
  missionsNoStartDate: MissionNoDateItem[];
  crmCards: CrmCardItem[];
  trainingConventions: TrainingConventionItem[];
  reviewArticles: ReviewArticleItem[];
  blockedArticles: BlockedArticleItem[];
  unresolvedComments: UnresolvedCommentItem[];
  upcomingEvents: EventItem[];
  cfpAlerts: CfpItem[];
  cfpReminders: CfpReminderItem[];
  pastTrainingsNoInvoice: TrainingInvoiceItem[];
  pastEventsNoSummary: EventNoSummaryItem[];
  reservations: ReservationItem[];
  okrInitiatives: OkrInitiativeItem[];
  supportTickets: SupportTicketItem[];
  tendersToDecide: TenderItem[];
  tenderBacklog: TenderBacklogItem | null;
  tenderSourceHealth: TenderSourceHealth[];
  pendingEmailDrafts: MissionEmailDraftItem[];
  logisticsReminders: LogisticsReminderItem[];
  /** Déplacements à traiter : une ligne par déplacement ou par bloc en présentiel sans déplacement. */
  travelAlerts: TravelAlertLine[];
  supertiltAlerts: SupertiltAlertItem[];
  supertiltActions: SupertiltActionItem[];
  lmsCommunityPending: LmsCommunityPendingItem[];
  restockDeliveries: RestockDeliveryItem[];
  inProgressRestocks: InProgressRestockItem[];
  elearningIntegrationIssues: ElearningIntegrationIssueItem[];
  unassignedTranscripts: UnassignedTranscriptItem[];
  locationSignatureAlerts: LocationSignatureAlertItem[];
  rentalShipping: RentalShippingItem[];
  missionsNoNextAction: MissionNoNextActionItem[];
  postTrainingChecks: PostTrainingChecks;
}

export interface MissionNoNextActionItem {
  id: string;
  title: string;
  clientName: string | null;
  emoji: string | null;
  assignedTo: string | null;
  missingText: boolean;
  missingDate: boolean;
}

/** Missions actives (non démarrées ou en cours, non archivées) sans prochaine action datée. */
export async function fetchMissionsNoNextAction(supabase: SupabaseClient): Promise<MissionNoNextActionItem[]> {
  const { data } = await supabase
    .from("missions")
    .select("id, title, client_name, emoji, assigned_to, waiting_next_action_text, waiting_next_action_date")
    .in("status", ["in_progress", "not_started"])
    .or("archived.is.null,archived.eq.false");
  return ((data ?? []) as any[]).flatMap((m) => {
    const missingText = !m.waiting_next_action_text?.trim();
    const missingDate = !m.waiting_next_action_date;
    if (!missingText && !missingDate) return [];
    return [{
      id: m.id, title: m.title, clientName: m.client_name, emoji: m.emoji,
      assignedTo: m.assigned_to, missingText, missingDate,
    }];
  });
}

export interface UnassignedTranscriptItem {
  id: string;
  title: string;
  createdAt: string;
}

/** Date de mise en place du CRM : les enregistrements antérieurs ne sont pas à affecter. */
export const TRANSCRIPT_ASSIGNMENT_CUTOFF = "2026-02-01T00:00:00+01:00";

/** Date d'enregistrement d'origine (vidéo / réunion), à défaut la date d'import. */
export function transcriptRecordedAt(t: { created_at: string; metadata?: Record<string, unknown> | null }): string {
  const m = t.metadata ?? {};
  const v = (m.loom_created_at ?? m.fireflies_date) as string | undefined;
  return typeof v === "string" && !Number.isNaN(Date.parse(v)) ? v : t.created_at;
}

/** Transcripts prêts des 30 derniers jours, affectés à aucune mission, opportunité, événement ou leçon,
 * et enregistrés à partir de la mise en place du CRM. */
export async function fetchUnassignedTranscripts(supabase: SupabaseClient): Promise<UnassignedTranscriptItem[]> {
  const since = new Date(Date.now() - 30 * 86400000).toISOString();
  const [{ data: rows }, { data: links }] = await Promise.all([
    supabase.from("transcripts").select("id, title, ai_title, created_at, metadata")
      .eq("status", "ready").gte("created_at", since).order("created_at", { ascending: false }),
    supabase.rpc("get_transcript_assignments"),
  ]);
  const assigned = new Set(((links ?? []) as { transcript_id: string }[]).map((l) => l.transcript_id));
  const cutoff = Date.parse(TRANSCRIPT_ASSIGNMENT_CUTOFF);
  return ((rows ?? []) as { id: string; title: string | null; ai_title: string | null; created_at: string; metadata: Record<string, unknown> | null }[])
    .filter((t) => !assigned.has(t.id) && Date.parse(transcriptRecordedAt(t)) >= cutoff)
    .map((t) => ({ id: t.id, title: t.ai_title || t.title || "Sans titre", createdAt: t.created_at }));
}

export interface LocationSignatureAlertItem {
  id: string;
  contratReference: string;
  gameName: string;
  recipientName: string;
  daysSinceSent: number;
  expiresLabel: string;
}

/** Contrats de location en attente depuis plus de 10 jours ou expirant dans moins de 5 jours. */
export async function fetchLocationSignatureAlerts(supabase: SupabaseClient): Promise<LocationSignatureAlertItem[]> {
  const now = Date.now();
  const { data } = await (supabase as any).from("location_contract_signatures")
    .select("id, contrat_reference, game_name, recipient_name, recipient_email, email_sent_at, created_at, expires_at")
    .eq("status", "pending").gt("expires_at", new Date(now).toISOString());
  return ((data ?? []) as any[]).flatMap((r) => {
    const sent = new Date(r.email_sent_at || r.created_at).getTime();
    const days = Math.floor((now - sent) / 86400000);
    const expiresSoon = new Date(r.expires_at).getTime() - now < 5 * 86400000;
    if (days <= 10 && !expiresSoon) return [];
    return [{
      id: r.id,
      contratReference: r.contrat_reference || "Contrat",
      gameName: r.game_name || "Jeu",
      recipientName: r.recipient_name || r.recipient_email || "Client",
      daysSinceSent: days,
      expiresLabel: new Date(r.expires_at).toLocaleDateString("fr-FR", { day: "numeric", month: "short", timeZone: "Europe/Paris" }),
    }];
  });
}

export interface RentalShippingItem {
  id: string;
  kind: "wait" | "prepare";
  contratReference: string;
  gameName: string;
  client: string;
  address: string;
  signedAt: string | null;
  ageDays: number;
  reminders: number;
}

/** Locations à piloter : contrats en attente (ne pas expédier) et contrats signés à expédier. */
export async function fetchRentalShipping(supabase: SupabaseClient): Promise<RentalShippingItem[]> {
  const { rentalShippingState, formatShippingAddress } = await import("./rental-shipping.ts");
  const { data: items, error } = await (supabase as any).from("order_items")
    .select("id, product_name, shipped_confirmed_at, hand_delivered_at, location_returned_at, archived_at, woocommerce_orders(customer_first_name, customer_last_name, customer_email, shipping_address, billing_address)")
    .eq("game_type", "location").in("kanban_status", ["location_pending", "location_active"])
    .is("archived_at", null).is("shipped_confirmed_at", null).is("hand_delivered_at", null).is("location_returned_at", null).limit(200);
  if (error) { console.error("fetchRentalShipping error:", error.message); return []; }
  const ids = (items ?? []).map((i: any) => i.id);
  if (!ids.length) return [];
  const { data: sigs } = await (supabase as any).from("location_contract_signatures")
    .select("order_item_id, status, email_sent_at, signed_at, expires_at, reminder_count, contrat_reference, game_name, created_at")
    .in("order_item_id", ids).is("location_extension_id", null).order("created_at", { ascending: false });
  const latest = new Map<string, any>();
  for (const s of (sigs ?? []) as any[]) if (!latest.has(s.order_item_id)) latest.set(s.order_item_id, s);
  return ((items ?? []) as any[]).flatMap((i) => {
    const sig = latest.get(i.id);
    const st: any = rentalShippingState(sig, i);
    if (st.kind !== "wait" && st.kind !== "prepare") return [];
    const o = i.woocommerce_orders;
    return [{
      id: i.id, kind: st.kind,
      contratReference: sig?.contrat_reference || "Contrat",
      gameName: sig?.game_name || i.product_name || "Jeu",
      client: [o?.customer_first_name, o?.customer_last_name].filter(Boolean).join(" ") || o?.customer_email || "Client",
      address: formatShippingAddress(o?.shipping_address) || formatShippingAddress(o?.billing_address),
      signedAt: st.signedAt ?? null, ageDays: st.ageDays ?? 0, reminders: st.reminders ?? 0,
    }];
  });
}

export interface UnfinalizedAuthorContractItem { id: string; invitationId: string; contratReference: string; gameName: string; signedAt: string }

/** Contrats auteurs signés depuis plus d'une heure sans PDF signé : finalisation interrompue, à relancer. */
export async function fetchUnfinalizedAuthorContracts(supabase: SupabaseClient, now = Date.now()): Promise<UnfinalizedAuthorContractItem[]> {
  const { finalizationStuck } = await import("./author-onboarding.ts");
  const { data, error } = await (supabase as any).from("distribution_contract_signatures")
    .select("id, invitation_id, contrat_reference, game_name, status, signed_at, signed_pdf_url")
    .eq("status", "signed").is("signed_pdf_url", null).limit(50);
  if (error) { console.error("fetchUnfinalizedAuthorContracts error:", error.message); return []; }
  return ((data ?? []) as any[]).filter((c) => finalizationStuck(c, now)).map((c) => ({
    id: c.id, invitationId: c.invitation_id, contratReference: c.contrat_reference, gameName: c.game_name || "Jeu", signedAt: c.signed_at,
  }));
}

export async function fetchAllDailyData(supabase: SupabaseClient, today: string): Promise<DailyData> {
  // Fetch dynamic column assignments first (needed by review & comment fetchers)
  const assignedColumns = await fetchAssignedColumns(supabase);

  const [
    recipients,
    missionActions,
    elearningGroups,
    missionsToInvoice,
    unbilledActivities,
    missionsNoStartDate,
    crmCards,
    trainingConventions,
    reviewArticles,
    blockedArticles,
    unresolvedComments,
    upcomingEvents,
    cfpAlerts,
    cfpReminders,
    pastTrainingsNoInvoice,
    pastEventsNoSummary,
    reservations,
    okrInitiatives,
    supportTickets,
    tendersToDecide,
    tenderBacklog,
    tenderSourceHealth,
    pendingEmailDrafts,
    logisticsReminders,
    supertiltAlerts,
    supertiltActions,
    lmsCommunityPending,
    restockDeliveries,
    inProgressRestocks,
    elearningIntegrationIssues,
    unassignedTranscripts,
    locationSignatureAlerts,
    rentalShipping,
    missionsNoNextAction,
    missionInvoiceFlags,
    postTrainingChecks,
    travelAlerts,
  ] = await Promise.all([
    fetchRecipients(supabase),
    fetchMissionActions(supabase, today),
    fetchElearningGroups(supabase, today),
    fetchMissionsToInvoice(supabase, today),
    fetchUnbilledActivities(supabase, today),
    fetchMissionsNoStartDate(supabase, today),
    fetchCrmAlerts(supabase, today),
    fetchTrainingConventions(supabase, today),
    fetchReviewArticles(supabase),
    fetchBlockedArticles(supabase),
    fetchUnresolvedComments(supabase, assignedColumns),
    fetchUpcomingEvents(supabase, today),
    fetchCfpAlerts(supabase, today),
    fetchCfpReminders(supabase, today),
    fetchPastTrainingsNoInvoice(supabase, today),
    fetchPastEventsNoSummary(supabase, today),
    fetchReservationAlerts(supabase, today),
    fetchOkrInitiatives(supabase),
    fetchPendingSupportTickets(supabase, today),
    fetchTendersToDecide(supabase, today),
    fetchTenderBacklog(supabase, today),
    fetchTenderSourceHealth(supabase),
    fetchPendingEmailDrafts(supabase),
    fetchLogisticsReminders(supabase, today),
    fetchSupertiltAlerts(supabase),
    fetchSupertiltActions(supabase, today),
    fetchLmsCommunityPending(supabase),
    fetchRestockDeliveries(supabase),
    fetchInProgressRestocks(supabase),
    fetchElearningIntegrationIssues(supabase),
    fetchUnassignedTranscripts(supabase),
    fetchLocationSignatureAlerts(supabase),
    fetchRentalShipping(supabase),
    fetchMissionsNoNextAction(supabase),
    fetchMissionInvoiceFlags(supabase),
    fetchPostTrainingChecks(supabase, today).catch((e) => {
      console.error("fetchPostTrainingChecks error:", e instanceof Error ? e.message : e);
      return { supportsToSend: [], participantIssues: [] } as PostTrainingChecks;
    }),
    travelOverview(supabase).catch((e) => {
      console.error("travelOverview error:", e instanceof Error ? e.message : e);
      return [] as TravelAlertLine[];
    }),
  ]);


  return {
    recipients, missionActions, elearningGroups, missionsToInvoice,
    unbilledActivities, missionsNoStartDate, crmCards, trainingConventions,
    reviewArticles, blockedArticles, unresolvedComments, upcomingEvents,
    cfpAlerts, cfpReminders, pastTrainingsNoInvoice, pastEventsNoSummary,
    reservations, okrInitiatives, supportTickets, tendersToDecide, tenderBacklog, tenderSourceHealth, pendingEmailDrafts,
    logisticsReminders, supertiltAlerts, supertiltActions, lmsCommunityPending,
    restockDeliveries,
    inProgressRestocks,
    elearningIntegrationIssues,
    unassignedTranscripts,
    locationSignatureAlerts,
    rentalShipping,
    missionsNoNextAction,
    missionInvoiceFlags,
    postTrainingChecks,
    travelAlerts,
  };

}

// ─── Visibility helpers ──────────────────────────────────────────────

export function userCanSee(recipient: Recipient, assignedTo: string | null): boolean {
  if (recipient.isAdmin) return true;
  if (!assignedTo) return false;
  return assignedTo === recipient.userId;
}

/**
 * Cours e-learning dont la chaîne d'intégration supertilt.fr (WooCommerce) est
 * incomplète : un achat n'inscrirait pas l'apprenant. Même logique que
 * src/lib/elearningIntegration.ts, restreinte aux états à corriger.
 * Les cours en brouillon et les cours intra ne sont pas concernés.
 */
export interface ElearningIntegrationIssueItem {
  courseId: string;
  courseTitle: string;
  statusLabel: string;
  action: string;
}

export async function fetchElearningIntegrationIssues(
  supabase: SupabaseClient,
): Promise<ElearningIntegrationIssueItem[]> {
  const [coursesRes, trainingsRes, linksRes, formulasRes] = await Promise.all([
    supabase.from("lms_courses").select("id, title, access_type, status"),
    supabase
      .from("trainings")
      .select("id, is_cancelled, catalog_id, supports_lms_course_id")
      .not("supports_lms_course_id", "is", null),
    supabase.from("training_formulas").select("training_id, formula_id"),
    supabase.from("formation_formulas").select("id, formation_config_id, woocommerce_product_id, prix"),
  ]);

  const err = coursesRes.error || trainingsRes.error || linksRes.error || formulasRes.error;
  if (err) {
    console.error("fetchElearningIntegrationIssues error:", err.message);
    return [];
  }

  const courses = ((coursesRes.data ?? []) as any[]).filter(
    (c) => c.status !== "draft" && c.access_type !== "intra",
  );
  const trainings = (trainingsRes.data ?? []) as any[];
  const links = (linksRes.data ?? []) as any[];
  const formulas = (formulasRes.data ?? []) as any[];
  const formulaById = new Map<string, any>(formulas.map((f) => [f.id, f]));

  const issues: ElearningIntegrationIssueItem[] = [];

  for (const course of courses) {
    const linked = trainings.filter(
      (t) => t.supports_lms_course_id === course.id && t.is_cancelled !== true,
    );

    // Un cours gratuit n'a besoin ni de session ni de produit WooCommerce.
    const isFree = course.access_type === "gratuit";

    if (linked.length === 0) {
      if (isFree) continue;
      issues.push({
        courseId: course.id,
        courseTitle: course.title || "Cours e-learning",
        statusLabel: "Aucune session",
        action:
          "Créer la formation au catalogue puis une session e-learning avec ce cours comme support LMS",
      });
      continue;
    }

    const explicit = new Set<any>();
    const fallback = new Set<any>();
    for (const t of linked) {
      for (const l of links) {
        if (l.training_id === t.id) {
          const f = formulaById.get(l.formula_id);
          if (f) explicit.add(f);
        }
      }
      if (t.catalog_id) {
        for (const f of formulas) {
          if (f.formation_config_id === t.catalog_id) fallback.add(f);
        }
      }
    }

    if (explicit.size === 0 && fallback.size === 0) {
      issues.push({
        courseId: course.id,
        courseTitle: course.title || "Cours e-learning",
        statusLabel: "Formule non reliée",
        action: "Relier la formule vendue sur supertilt.fr à la session",
      });
      continue;
    }

    // Une formule gratuite (prix 0) n'a pas besoin d'ID produit WooCommerce.
    const hasWoo = [...explicit, ...fallback].some(
      (f) => typeof f.woocommerce_product_id === "number" || f.prix === 0,
    );
    if (!hasWoo && !isFree) {
      issues.push({
        courseId: course.id,
        courseTitle: course.title || "Cours e-learning",
        statusLabel: "Produit Woo manquant",
        action: "Renseigner le woocommerce_product_id de la formule",
      });
    }
  }

  return issues;
}
