export const EXPERTISE_OPTIONS = [
  { value: "facilitation_graphique", label: "Facilitation graphique" },
  { value: "intelligence_collective", label: "Intelligence collective" },
  { value: "agilite", label: "Agilité" },
  { value: "ia", label: "IA" },
  { value: "jeux_outils", label: "Jeux et outils" },
  { value: "ressources_gratuites", label: "Ressources gratuites" },
  { value: "intra_clients", label: "Intra clients" },
] as const;

export const ACCESS_OPTIONS = [
  { value: "gratuit", label: "Gratuit" },
  { value: "payant", label: "Payant" },
  { value: "intra", label: "Intra client" },
] as const;

export const STATUS_OPTIONS = [
  { value: "draft", label: "Brouillon" },
  { value: "published", label: "Publié" },
  { value: "to_review", label: "À vérifier" },
  { value: "archived", label: "Archivé" },
] as const;

export function expertiseLabel(value: string | null | undefined): string | null {
  return EXPERTISE_OPTIONS.find((o) => o.value === value)?.label ?? null;
}

export function accessLabel(value: string | null | undefined): string {
  return ACCESS_OPTIONS.find((o) => o.value === value)?.label ?? "Gratuit";
}

export function statusLabel(value: string | null | undefined): string {
  return STATUS_OPTIONS.find((o) => o.value === value)?.label ?? "Brouillon";
}

/**
 * Périmètre du catalogue (ST-2026-0258). « Catalogue actif » est la vue par
 * défaut : les cours standards du quotidien, sans les intra / clients ni les
 * archivés. « Tout le catalogue » lève l'exclusion des intra.
 */
export const SCOPE_OPTIONS = [
  { value: "active", label: "Catalogue actif" },
  { value: "all", label: "Tout le catalogue" },
] as const;

export interface CourseMetaFilters {
  scope: string; // "active" (défaut) ou "all"
  expertise: string; // "all" ou valeur d'expertise
  access: string; // "all" ou valeur d'accès
  status: string; // "all" ou valeur de statut
}

export const DEFAULT_COURSE_META_FILTERS: CourseMetaFilters = {
  scope: "active",
  expertise: "all",
  access: "all",
  status: "all",
};

interface CourseMetaLike {
  status: string;
  access_type?: string | null;
  expertise?: string | null;
}

/** Un cours est intra/client par son type d'accès ou par son expertise. */
function isIntraCourse(course: CourseMetaLike): boolean {
  return (course.access_type ?? "gratuit") === "intra" || course.expertise === "intra_clients";
}

/**
 * Un cours archivé est masqué par défaut : il ne ressort que via le filtre
 * statut = archived. En périmètre « Catalogue actif », les cours intra /
 * clients sont masqués eux aussi — sauf si l'utilisateur les demande
 * explicitement par le filtre d'accès ou d'expertise, qui reprend la main.
 * Tout le reste (accès, expertise, statut) est piloté par les dropdowns.
 */
export function courseMatchesMetaFilters(course: CourseMetaLike, f: CourseMetaFilters): boolean {
  if (course.status === "archived" && f.status !== "archived") return false;
  if (
    f.scope !== "all" &&
    isIntraCourse(course) &&
    f.access !== "intra" &&
    f.expertise !== "intra_clients"
  ) {
    return false;
  }
  if (f.expertise !== "all" && course.expertise !== f.expertise) return false;
  if (f.access !== "all" && (course.access_type ?? "gratuit") !== f.access) return false;
  if (f.status !== "all" && course.status !== f.status) return false;
  return true;
}

/**
 * Rappel de démarrage d'une formation gratuite. La date vaut interrupteur et
 * point de départ : seules les inscriptions créées après l'activation reçoivent
 * le rappel, donc activer ne déclenche jamais d'envoi rétroactif. Renvoie
 * `undefined` quand rien ne change (la date d'origine est conservée).
 */
export function nextStartReminderSince(
  current: string | null | undefined,
  enabled: boolean,
  now: Date = new Date(),
): string | null | undefined {
  if (enabled) return current ? undefined : now.toISOString();
  return current ? null : undefined;
}

/** Longueur maximale de l'accroche publique d'un cours. */
export const PUBLIC_TAGLINE_MAX = 240;

/** Durée annoncée d'un cours, en minutes : saisie à la main, jamais calculée. */
export const ANNOUNCED_DURATION_MAX = 1440;

/** « 45 min », « 2 h », « 1 h 30 » ; null si la durée vaut 0 ou est inconnue. */
export function formatAnnouncedDuration(minutes: number | null | undefined): string | null {
  const total = Math.round(Number(minutes ?? 0));
  if (!Number.isFinite(total) || total <= 0) return null;
  if (total < 60) return `${total} min`;
  const rest = total % 60;
  return rest ? `${Math.floor(total / 60)} h ${String(rest).padStart(2, "0")}` : `${total / 60} h`;
}

/** Saisie du champ « Durée annoncée » : vide = 0 ; null si la valeur est invalide. */
export function parseAnnouncedDuration(raw: string): number | null {
  const text = raw.trim();
  if (text === "") return 0;
  if (!/^\d+$/.test(text)) return null;
  const value = Number(text);
  return value <= ANNOUNCED_DURATION_MAX ? value : null;
}

export const ANNOUNCED_DURATION_ERROR = `Indiquez un nombre entier de minutes entre 0 et ${ANNOUNCED_DURATION_MAX}.`;
