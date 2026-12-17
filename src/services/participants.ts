import { supabase } from "@/integrations/supabase/client";
import { FunctionsHttpError } from "@supabase/supabase-js";
import { format, parseISO } from "date-fns";
import { subtractWorkingDays, fetchWorkingDays, fetchNeedsSurveyDelay, scheduleTrainerSummaryIfNeeded } from "@/lib/workingDays";
import { capitalizeName } from "@/lib/stringUtils";
import { logActivity, scheduleEmail } from "@/services/activityLog";

/** Sanitize a filename by removing accents and special characters (preserving case). */
export function sanitizeUploadName(name: string): string {
  return name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9_.-]/g, "_");
}

// Re-usable helper: capitalizeName returns string|null, but createParticipant needs string
export const capitalizeOrEmpty = (name: string): string => capitalizeName(name) ?? "";

export interface CreateParticipantInput {
  trainingId: string;
  firstName: string;
  lastName: string;
  email: string;
  company: string;
  token: string;
  status: string;
  formulaId: string;
  formulaName: string;
  coachingTotal: number;
  coachingDeadline: string | null;
  isInterEntreprise: boolean;
  sponsorFirstName: string;
  sponsorLastName: string;
  sponsorEmail: string;
  financeurSameAsSponsor: boolean;
  financeurName: string;
  financeurUrl: string;
  paymentMode: "online" | "invoice";
  soldPriceHt: string;
  companyAddress?: string | null;
  companyZip?: string | null;
  companyCity?: string | null;
  sponsorPhone?: string | null;
  typeStagiaireBpf?: string | null;
  sourceFinancementBpf?: string | null;
}

/**
 * Insert a new participant into training_participants and create the
 * associated questionnaire_besoins record.
 */
export async function createParticipant(input: CreateParticipantInput) {
  const participantData = {
    training_id: input.trainingId,
    first_name: capitalizeOrEmpty(input.firstName) || null,
    last_name: capitalizeOrEmpty(input.lastName) || null,
    email: input.email.trim().toLowerCase(),
    company: input.company.trim() || null,
    company_address: input.companyAddress?.trim() || null,
    company_zip: input.companyZip?.trim() || null,
    company_city: input.companyCity?.trim() || null,
    type_stagiaire_bpf: input.typeStagiaireBpf || null,
    source_financement_bpf: input.sourceFinancementBpf || null,
    needs_survey_token: input.token,
    needs_survey_status: input.status,
    coaching_sessions_total: input.coachingTotal,
    coaching_sessions_completed: 0,
    coaching_deadline: input.coachingDeadline,
    ...(input.formulaId && {
      formula: input.formulaName,
      formula_id: input.formulaId,
    }),
    ...(input.isInterEntreprise && {
      sponsor_first_name: capitalizeOrEmpty(input.sponsorFirstName) || null,
      sponsor_last_name: capitalizeOrEmpty(input.sponsorLastName) || null,
      sponsor_email: input.sponsorEmail.trim().toLowerCase() || null,
      sponsor_phone: input.sponsorPhone?.trim() || null,
      financeur_same_as_sponsor: input.financeurSameAsSponsor,
      financeur_name: !input.financeurSameAsSponsor ? (input.financeurName.trim() || null) : null,
      financeur_url: !input.financeurSameAsSponsor ? (input.financeurUrl.trim() || null) : null,
      payment_mode: input.paymentMode,
      sold_price_ht: input.soldPriceHt ? parseFloat(input.soldPriceHt) : null,
    }),
  };

  const { data: insertedParticipant, error } = await supabase
    .from("training_participants")
    .insert(participantData)
    .select()
    .single();

  if (error) {
    throw error;
  }

  // Create questionnaire_besoins record immediately so the link works from day 1
  if (insertedParticipant) {
    try {
      await supabase.from("questionnaire_besoins").insert({
        participant_id: insertedParticipant.id,
        training_id: input.trainingId,
        token: input.token,
        etat: "non_envoye",
        email: input.email.trim().toLowerCase(),
        prenom: input.firstName.trim() || null,
        nom: input.lastName.trim() || null,
        societe: input.company.trim() || null,
      });
    } catch (qErr) {
      console.warn("Failed to pre-create questionnaire record:", qErr);
    }
  }

  return insertedParticipant;
}

/**
 * Log participant addition to activity_logs.
 */
export async function logParticipantActivity(
  trainingId: string,
  email: string,
  firstName: string,
  lastName: string,
  company: string,
) {
  await logActivity({
    actionType: "participant_added",
    recipientEmail: email.trim().toLowerCase(),
    details: {
      training_id: trainingId,
      participant_name: `${firstName.trim() || ""} ${lastName.trim() || ""}`.trim() || null,
      company: company.trim() || null,
    },
  });
}

/**
 * Invoke the send-welcome-email edge function.
 */
export async function sendParticipantWelcomeEmail(participantId: string, trainingId: string) {
  // invoke ne lève pas sur une réponse en erreur : un envoi raté doit remonter.
  const { error } = await supabase.functions.invoke("send-welcome-email", {
    body: {
      participantId,
      trainingId,
    },
  });
  if (error) throw error;
}

/**
 * Mid-session catch-up : when a participant is added to a training whose attendance
 * signature request was already sent (for at least one (date, period) slot), send
 * them the emargement emails they missed.
 *
 * Finds every slot of this training where at least one signature row has a
 * non-null email_sent_at, then invokes send-attendance-signature-request with a
 * participantIds filter so only the new participant gets emailed — existing
 * participants are untouched.
 */
export async function catchUpAttendanceSignaturesForParticipant(
  trainingId: string,
  participantId: string,
): Promise<{ sentSlots: number; errors: number }> {
  const { data: sentRows, error } = await supabase
    .from("attendance_signatures")
    .select("schedule_date, period")
    .eq("training_id", trainingId)
    .not("email_sent_at", "is", null);

  if (error) {
    console.error("[catchUpAttendanceSignatures] Failed to fetch sent slots:", error);
    return { sentSlots: 0, errors: 1 };
  }

  const slots = Array.from(
    new Map(
      (sentRows ?? []).map((r) => [`${r.schedule_date}|${r.period}`, { schedule_date: r.schedule_date, period: r.period }]),
    ).values(),
  );

  if (slots.length === 0) return { sentSlots: 0, errors: 0 };

  let sentSlots = 0;
  let errors = 0;
  for (const slot of slots) {
    try {
      await supabase.functions.invoke("send-attendance-signature-request", {
        body: {
          trainingId,
          scheduleDate: slot.schedule_date,
          period: slot.period,
          participantIds: [participantId],
        },
      });
      sentSlots += 1;
    } catch (err) {
      console.error("[catchUpAttendanceSignatures] Failed slot", slot, err);
      errors += 1;
    }
  }

  return { sentSlots, errors };
}

// generateWoocommerceCoupon removed — feature decommissioned.

/**
 * Send the learner access email (account creation / login), never an
 * auto-connecting link.
 */
export type LearnerAccessSendResult = {
  kind?: "create_password" | "course_access" | "space_access";
  accountCreated?: boolean;
};

export async function sendLearnerAccessEmail(email: string, trainingId?: string): Promise<LearnerAccessSendResult> {
  const { data, error } = await supabase.functions.invoke("send-learner-access-email", {
    body: { email, trainingId },
  });
  if (error instanceof FunctionsHttpError) {
    const payload = await error.context.json();
    throw new Error(payload.error || error.message);
  }
  if (error) throw error;
  if (data?.success === false || data?.sent === false) throw new Error("L’email d’accès n’a pas été envoyé.");
  return { kind: data?.kind, accountCreated: data?.accountCreated };
}

/**
 * Schedule a needs survey email for a participant.
 * Returns true if the email was actually scheduled, false if the date was already past.
 */
export async function scheduleParticipantEmail(
  trainingId: string,
  participantId: string,
  trainingStartDate: string,
): Promise<boolean> {
  const [workingDays, needsSurveyDelay] = await Promise.all([
    fetchWorkingDays(supabase),
    fetchNeedsSurveyDelay(supabase),
  ]);

  const startDate = parseISO(trainingStartDate);
  const scheduledDate = subtractWorkingDays(startDate, needsSurveyDelay, workingDays);

  // Only schedule if the date is in the future
  if (scheduledDate > new Date()) {
    await scheduleEmail({
      trainingId,
      participantId,
      emailType: "needs_survey",
      scheduledFor: format(scheduledDate, "yyyy-MM-dd'T'09:00:00"),
    });
    return true;
  }

  return false;
}

export async function scheduleTrainerSummary(trainingId: string, trainingStartDate: string) {
  await scheduleTrainerSummaryIfNeeded(supabase, trainingId, trainingStartDate);
}

/**
 * Fetch existing financeur names from both trainings and training_participants tables.
 */
export async function fetchExistingFinanceurs(): Promise<string[]> {
  const [fromTrainings, fromParticipants] = await Promise.all([
    supabase.from("trainings").select("financeur_name").not("financeur_name", "is", null).not("financeur_name", "eq", ""),
    supabase.from("training_participants").select("financeur_name").not("financeur_name", "is", null).not("financeur_name", "eq", ""),
  ]);

  const allNames = new Set<string>();
  (fromTrainings.data || []).forEach((r) => r.financeur_name && allNames.add(r.financeur_name));
  (fromParticipants.data || []).forEach((r) => r.financeur_name && allNames.add(r.financeur_name));
  return Array.from(allNames).sort();
}

// ─── Edit participant services ──────────────────────────────────────────────

export interface ParticipantFile {
  id: string;
  file_url: string;
  file_name: string;
  uploaded_at: string;
}

export interface ConventionSignatureStatus {
  signed_pdf_url: string | null;
  signed_at: string | null;
  status: string;
}

/** Update a training participant's data. */
export async function updateParticipant(
  participantId: string,
  updateData: Record<string, unknown>,
) {
  return supabase
    .from("training_participants")
    .update(updateData as any)
    .eq("id", participantId);
}

/** Sync evaluation record after participant update. */
export async function updateParticipantEvaluation(
  participantId: string,
  data: {
    email: string;
    first_name: string | null;
    last_name: string | null;
    company: string | null;
  },
) {
  return supabase
    .from("training_evaluations")
    .update(data)
    .eq("participant_id", participantId);
}

/** Fetch the convention signature status for a participant's sponsor. */
export async function fetchConventionSignature(
  trainingId: string,
  sponsorEmail: string,
): Promise<ConventionSignatureStatus | null> {
  const { data } = await supabase
    .from("convention_signatures")
    .select("signed_pdf_url, signed_at, status")
    .eq("training_id", trainingId)
    .eq("recipient_email", sponsorEmail)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  return data;
}

/** Fetch files attached to a participant. */
export async function fetchParticipantFiles(
  participantId: string,
): Promise<ParticipantFile[]> {
  const { data, error } = await (supabase as unknown as { from: (table: string) => any })
    .from("participant_files")
    .select("id, file_url, file_name, uploaded_at")
    .eq("participant_id", participantId)
    .order("uploaded_at", { ascending: false });

  if (error || !data) return [];
  return data;
}

/** Fetch WooCommerce coupon code for a participant. */
export async function fetchCouponCode(
  participantId: string,
): Promise<string | null> {
  const { data } = await (supabase as unknown as { from: (table: string) => any })
    .from("woocommerce_coupons")
    .select("coupon_code")
    .eq("participant_id", participantId)
    .eq("status", "active")
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  return data?.coupon_code || null;
}

/** Upload a file to storage and insert a participant_files record (via edge function to bypass RLS). */
export async function uploadParticipantFile(
  trainingId: string,
  participantId: string,
  file: File,
): Promise<ParticipantFile> {
  const formData = new FormData();
  formData.append("trainingId", trainingId);
  formData.append("participantId", participantId);
  formData.append("file", file);

  const { data, error } = await supabase.functions.invoke("upload-participant-file", {
    body: formData,
  });

  if (error) {
    console.error("[uploadParticipantFile] edge function error", error);
    throw error;
  }
  if (!data?.file) {
    throw new Error("Upload échoué : aucune donnée retournée");
  }
  return data.file as ParticipantFile;
}

/** Delete a participant file (storage + DB record). */
export async function deleteParticipantFile(
  fileToDelete: ParticipantFile,
): Promise<void> {
  // Support both old training-documents URLs and new participant-files URLs
  const newBucketParts = fileToDelete.file_url.split("/participant-files/");
  const oldBucketParts = fileToDelete.file_url.split("/training-documents/");
  if (newBucketParts.length > 1) {
    await supabase.storage.from("participant-files").remove([newBucketParts[1]]);
  } else if (oldBucketParts.length > 1) {
    await supabase.storage.from("training-documents").remove([oldBucketParts[1]]);
  }

  await (supabase as unknown as { from: (table: string) => any })
    .from("participant_files")
    .delete()
    .eq("id", fileToDelete.id);
}

/** Upload a signed convention PDF for a participant. */
export async function uploadSignedConvention(
  trainingId: string,
  participantId: string,
  file: File,
): Promise<string> {
  const formData = new FormData();
  formData.append("participantId", participantId);
  formData.append("trainingId", trainingId);
  formData.append("file", file);

  const { data, error } = await supabase.functions.invoke("upload-participant-convention", {
    body: formData,
  });
  if (error) throw error;
  if (!data?.fileUrl) throw new Error("URL de la convention introuvable après upload");
  return data.fileUrl as string;
}

/** Delete a signed convention (storage + clear DB field). */
export async function deleteSignedConvention(
  participantId: string,
  conventionUrl: string,
): Promise<void> {
  const urlParts = conventionUrl.split("/training-documents/");
  if (urlParts.length > 1) {
    await supabase.storage.from("training-documents").remove([urlParts[1]]);
  }
  await supabase
    .from("training_participants")
    .update({ signed_convention_url: null } as any)
    .eq("id", participantId);
}

/** Trace un changement de subrogation de paiement sur une inscription (aucun envoi déclenché). */
export async function logParticipantSubrogationChange(participantId: string, trainingId: string, subrogation: boolean) {
  const { data } = await supabase.auth.getUser();
  await logActivity({
    actionType: "participant_payment_subrogation_changed",
    recipientEmail: data.user?.email ?? "system",
    userId: data.user?.id,
    details: { participant_id: participantId, training_id: trainingId, payment_subrogation: subrogation },
  });
}
