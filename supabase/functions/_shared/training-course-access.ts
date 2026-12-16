/**
 * Accès au cours rattaché à une formation en présentiel ou en classe virtuelle.
 *
 * Même parcours que l'e-learning : compte créé si besoin, puis un seul mail
 * d'accès (création du mot de passe, ou accès au cours si le mot de passe
 * existe). Une personne n'est prévenue qu'une fois par formation et par cours
 * rattaché : la clé de journal reprend celle de l'ancien mail « Un contenu en
 * ligne est disponible », pour ne rien renvoyer aux formations déjà prévenues.
 */
import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.49.4";
import { ensureLearnerAccount, sendLearnerAccessEmail, type LearnerAccessEmailKind, type resolveTrainingAccess } from "./learner-account.ts";
import { isUsableLearnerEmail, normalizeLearnerEmail } from "./learner-email.ts";

export const COURSE_NOTICE_ACTION = "elearning_available_email_sent";

/** Cours rattaché aux supports d'une formation, ou null. */
export function linkedCourseId(
  training: { supports_type?: string | null; supports_lms_course_id?: string | null } | null | undefined,
): string | null {
  return training?.supports_type === "lms" && training.supports_lms_course_id ? training.supports_lms_course_id : null;
}

export function courseNoticeKey(email: string, trainingId: string, courseId: string): string {
  return `${email}:${trainingId}:${courseId}`;
}

export interface CourseAccessNotice {
  email: string;
  status: "sent" | "already_sent" | "failed" | "skipped";
  kind?: LearnerAccessEmailKind;
  accountCreated?: boolean;
  error?: string;
}

export async function notifyCourseAccess(
  admin: SupabaseClient,
  input: {
    trainingId: string;
    courseId: string;
    email: string;
    participantId?: string;
    /** Résultat de resolveTrainingAccess : nom, registre tu / vous, lives, communauté. */
    access: Awaited<ReturnType<typeof resolveTrainingAccess>>;
    /** Vrai seulement pour un appel du service ou d'un administrateur vérifié. */
    quotaExempt?: boolean;
    via: string;
  },
): Promise<CourseAccessNotice> {
  const email = normalizeLearnerEmail(input.email);
  // Adresse provisoire d'un participant en brouillon : rien à créer ni à envoyer.
  if (!isUsableLearnerEmail(email) || email.endsWith("@a-completer.local")) {
    return { email: input.email, status: "skipped" };
  }
  const key = courseNoticeKey(email, input.trainingId, input.courseId);
  try {
    const keys = [...new Set([key, courseNoticeKey(input.email, input.trainingId, input.courseId)])];
    const { data: existing, error } = await admin
      .from("activity_logs")
      .select("id")
      .eq("action_type", COURSE_NOTICE_ACTION)
      .in("recipient_email", keys)
      .limit(1);
    // Lecture impossible : on n'envoie pas, plutôt que de risquer un doublon.
    if (error) throw new Error(`Vérification des envois précédents impossible : ${error.message}`);
    if (existing && existing.length > 0) return { email, status: "already_sent" };

    const { created } = await ensureLearnerAccount(admin, email);
    const { kind } = await sendLearnerAccessEmail(admin, email, {
      ...input.access,
      courseId: input.courseId,
      accountCreated: created,
      quotaExempt: input.quotaExempt === true,
      strict: true,
      trainingId: input.trainingId,
      participantId: input.participantId,
    });

    const { error: logError } = await admin.from("activity_logs").insert({
      action_type: COURSE_NOTICE_ACTION,
      recipient_email: key,
      details: {
        training_id: input.trainingId,
        training_name: input.access.trainingName,
        support_key: input.courseId,
        role: "participant",
        participant_id: input.participantId ?? null,
        email,
        email_kind: kind ?? null,
        account_created: created,
        via: input.via,
      },
    });
    if (logError) console.error("[training-course-access] journal non écrit:", logError.message);
    return { email, status: "sent", kind, accountCreated: created };
  } catch (err) {
    return { email, status: "failed", error: err instanceof Error ? err.message : "Erreur inconnue" };
  }
}
