/**
 * Lien d'inscription Academy à une formation gratuite (?course=<id>).
 * Le paramètre suit la personne de la création de compte à la connexion ou au
 * mot de passe oublié ; l'inscription reste contrôlée côté serveur
 * (enroll-academy-courses : formation gratuite et publiée).
 */
export const ACADEMY_COURSE_PARAM = "course";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** N'accepte qu'un identifiant de formation bien formé. */
export function readAcademyCourseId(value: string | null | undefined): string | null {
  const trimmed = value?.trim() ?? "";
  return UUID.test(trimmed) ? trimmed.toLowerCase() : null;
}

/** Page qui inscrit la personne connectée puis ouvre la formation. */
export function academyCourseEntryPath(courseId: string): string {
  return `/academy/inscription?${ACADEMY_COURSE_PARAM}=${encodeURIComponent(courseId)}`;
}

/** Page d'accueil de la formation dans l'espace apprenant. */
export function academyCourseHomePath(courseId: string): string {
  return `/lms/${courseId}/home`;
}

/** Ajoute ?course= à un chemin quand une formation est présélectionnée. */
export function withAcademyCourse(path: string, courseId: string | null | undefined): string {
  if (!courseId) return path;
  return `${path}${path.includes("?") ? "&" : "?"}${ACADEMY_COURSE_PARAM}=${encodeURIComponent(courseId)}`;
}
