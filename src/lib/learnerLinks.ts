/**
 * Liens de l'espace apprenant. L'identité vient de la session : aucun lien ne
 * porte l'adresse d'un apprenant. Seule l'équipe, une fois reconnue, conserve
 * ses paramètres de prévisualisation (`preview`, `email`, `preview_email`).
 */
const IDENTITY_PARAMS = ["email", "preview_email", "preview"] as const;

let staffConfirmed = false;

/** Appelé une fois le compte reconnu (ou non) comme membre de l'équipe. */
export function setLearnerLinksStaff(isStaff: boolean): void {
  staffConfirmed = isStaff;
}

export interface StaffPreview {
  email: string | null;
  preview: boolean;
}

export function readStaffPreview(search: string, isStaff: boolean): StaffPreview {
  if (!isStaff) return { email: null, preview: false };
  const params = new URLSearchParams(search);
  const email = (params.get("email") || params.get("preview_email") || "").trim().toLowerCase();
  return { email: email || null, preview: params.get("preview") === "admin" };
}

function currentStaffPreview(): StaffPreview {
  if (typeof window === "undefined") return { email: null, preview: false };
  return readStaffPreview(window.location.search, staffConfirmed);
}

export interface CourseLinkOptions {
  lessonId?: string | null;
  view?: string | null;
  /** Par défaut : la prévisualisation en cours, pour l'équipe uniquement. */
  staff?: StaffPreview;
}

export function lmsCourseHref(courseId: string, page: "home" | "player", options: CourseLinkOptions = {}): string {
  const staff = options.staff ?? currentStaffPreview();
  const params = new URLSearchParams();
  if (staff.preview) params.set("preview", "admin");
  if (staff.email) params.set("email", staff.email);
  if (options.lessonId) params.set("lesson", options.lessonId);
  if (options.view) params.set("view", options.view);
  const qs = params.toString();
  return `/lms/${courseId}/${page}${qs ? `?${qs}` : ""}`;
}

export function communityHref(options: { fromCourse?: string | null; fromLesson?: string | null; section?: string; staff?: StaffPreview } = {}): string {
  const staff = options.staff ?? currentStaffPreview();
  const params = new URLSearchParams();
  if (staff.preview) params.set("preview", "admin");
  if (options.fromCourse) params.set("fromCourse", options.fromCourse);
  if (options.fromLesson) params.set("fromLesson", options.fromLesson);
  if (staff.email) params.set("preview_email", staff.email);
  const qs = params.toString();
  return `/espace-apprenant/${options.section ?? "communaute"}${qs ? `?${qs}` : ""}`;
}

/** Recherche débarrassée des paramètres d'identité, ou null si rien à retirer. */
export function withoutIdentityParams(search: string): string | null {
  const params = new URLSearchParams(search);
  if (!IDENTITY_PARAMS.some((key) => params.has(key))) return null;
  IDENTITY_PARAMS.forEach((key) => params.delete(key));
  const rest = params.toString();
  return rest ? `?${rest}` : "";
}
