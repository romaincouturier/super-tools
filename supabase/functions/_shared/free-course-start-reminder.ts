/**
 * Rappel de démarrage des formations gratuites de l'Academy : un seul email,
 * deux jours après l'inscription, si aucune leçon n'a été ouverte.
 * Règles pures, partagées par la fonction planifiée et ses tests.
 */
export const START_REMINDER_DELAY_DAYS = 2;
/** Type d'email (journal des envois) et clé du modèle éditable. */
export const START_REMINDER_EMAIL_TYPE = "free_course_start_reminder";
/** Les formations gratuites de l'Academy vouvoient : le rappel utilise la version « vous » du modèle. */
export const START_REMINDER_FORMAL = true;

export interface StartReminderCourse {
  access_type: string | null;
  status: string | null;
  /** null = rappel désactivé ; sinon seules les inscriptions créées à partir de cette date sont concernées. */
  start_reminder_since: string | null;
}

export interface StartReminderEnrollment {
  enrolled_at: string;
  status: string | null;
  completion_percentage: number | string | null;
}

export function isStartReminderDue(
  course: StartReminderCourse,
  enrollment: StartReminderEnrollment,
  facts: { alreadyReminded: boolean; openedLesson: boolean },
  now: Date = new Date(),
): boolean {
  if (course.access_type !== "gratuit" || course.status !== "published" || !course.start_reminder_since) return false;
  if (facts.alreadyReminded || facts.openedLesson) return false;
  if (enrollment.status !== "active" || Number(enrollment.completion_percentage ?? 0) > 0) return false;
  const enrolledAt = new Date(enrollment.enrolled_at).getTime();
  // Jamais rétroactif : l'inscription doit être postérieure à l'activation.
  if (enrolledAt < new Date(course.start_reminder_since).getTime()) return false;
  return enrolledAt <= now.getTime() - START_REMINDER_DELAY_DAYS * 24 * 3600_000;
}

/** « 35 minutes », « 1 h », « 1 h 30 » ; null si la durée est inconnue. */
export function formatCourseDuration(minutes: number | null | undefined): string | null {
  const total = Math.round(Number(minutes ?? 0));
  if (!Number.isFinite(total) || total <= 0) return null;
  if (total < 60) return `${total} minute${total > 1 ? "s" : ""}`;
  const rest = total % 60;
  return rest ? `${Math.floor(total / 60)} h ${String(rest).padStart(2, "0")}` : `${total / 60} h`;
}
