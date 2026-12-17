/**
 * Training service — centralizes Supabase DB calls for trainings domain.
 * Eliminates scattered `supabase.from("trainings")` calls across components.
 */
import { db, throwIfError } from "@/lib/supabase-helpers";
import { supabase } from "@/integrations/supabase/client";
import type { ReadRepository } from "./repository";
import { logActivity } from "./activityLog";


/** Fetch a single training by ID */
export async function getTraining(id: string) {
  const result = await db().from("trainings").select("*").eq("id", id).single();
  return throwIfError(result);
}

/** Fetch all trainings ordered by start_date */
export async function fetchAllTrainings() {
  const result = await db().from("trainings").select("*").order("start_date", { ascending: true });
  return throwIfError(result) || [];
}

/** Fetch training names (id + training_name) for select pickers */
export async function fetchTrainingNames(): Promise<{ id: string; training_name: string }[]> {
  const result = await db()
    .from("trainings")
    .select("id, training_name")
    .order("start_date", { ascending: false });
  return (throwIfError(result) || []) as { id: string; training_name: string }[];
}

/** Update a training record */
export async function updateTraining(id: string, updates: Record<string, unknown>) {
  const result = await db().from("trainings").update(updates).eq("id", id);
  throwIfError(result);

  // Quand une date de début est renseignée/modifiée, rattrape les convocations
  // des participants inscrits avant que la date soit connue (sinon jamais envoyées).
  if ("start_date" in updates && updates.start_date) {
    try {
      await supabase.functions.invoke("reconcile-welcome-emails", { body: {} });
    } catch (err) {
      console.warn("reconcile-welcome-emails failed:", err);
    }
  }
}

export async function setTrainingQualiopiExclusion(id: string, excluded: boolean, userId?: string) {
  await updateTraining(id, { excluded_from_bpf_and_audit: excluded });
  await logActivity({
    actionType: "training_qualiopi_exclusion_changed",
    recipientEmail: "system",
    userId,
    details: { training_id: id, excluded_from_bpf_and_audit: excluded },
  });
}

/** Subrogation de paiement de la convention de session (intra) : aucune convention n'est régénérée ni renvoyée. */
export async function setTrainingPaymentSubrogation(id: string, subrogation: boolean) {
  await updateTraining(id, { payment_subrogation: subrogation });
  const { data } = await supabase.auth.getUser();
  await logActivity({
    actionType: "training_payment_subrogation_changed",
    recipientEmail: data.user?.email ?? "system",
    userId: data.user?.id,
    details: { training_id: id, payment_subrogation: subrogation },
  });
}

export async function setTrainingNoInvoiceRequired(id: string, noInvoice: boolean, userId?: string) {
  await updateTraining(id, { no_invoice_required: noInvoice });
  await logActivity({
    actionType: "training_no_invoice_required_changed",
    recipientEmail: "system",
    userId,
    details: { training_id: id, no_invoice_required: noInvoice },
  });
}

/** Fetch upcoming trainings (start_date >= today) */
export async function fetchUpcomingTrainings(fromDate: string) {
  const result = await db()
    .from("trainings")
    .select("id, training_name, start_date, end_date, location")
    .gte("start_date", fromDate)
    .order("start_date", { ascending: true })
    .limit(20);
  return (throwIfError(result) || []);
}

/** Fetch training schedules for a training */
export async function fetchSchedules(trainingId: string) {
  const result = await db()
    .from("training_schedules")
    .select("*")
    .eq("training_id", trainingId)
    .order("day_date", { ascending: true });
  return throwIfError(result) || [];
}

/** Fetch training participants */
export async function fetchParticipants(trainingId: string) {
  const result = await db()
    .from("training_participants")
    .select("*")
    .eq("training_id", trainingId)
    .order("added_at", { ascending: true });
  return throwIfError(result) || [];
}

/** Delete a training and all cascaded related data */
export async function deleteTraining(id: string) {
  const result = await db().from("trainings").delete().eq("id", id);
  throwIfError(result);
}

/** Fetch inter/e-learning trainings for CRM linking */
export async function fetchLinkableTrainings(fromDate: string) {
  const result = await db()
    .from("trainings")
    .select("id, training_name, start_date, client_name, format_formation")
    .in("format_formation", ["inter-entreprises", "e_learning"])
    .eq("is_cancelled", false)
    .gte("start_date", fromDate)
    .order("start_date", { ascending: true });
  return (throwIfError(result) || []);
}

// ── Compile-time contract check ─────────────────────────────────────
({
  fetch: fetchAllTrainings as () => Promise<Record<string, unknown>[]>,
  fetchById: getTraining as (id: string) => Promise<Record<string, unknown>>,
}) satisfies ReadRepository<Record<string, unknown>>;
