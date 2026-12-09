const BASE = "https://supertilt.fr/wp-content/uploads/2026/11/";

const files = {
  accueil: ["st-picto-personnage-accueil", "st-picto-accueil-dialogue"],
  comprendre: ["st-picto-apprentissage", "st-picto-decouverte", "st-picto-attraper-les-idees"],
  action: ["st-picto-challenge", "st-picto-s-impliquer", "st-picto-initiative"],
  parcours: ["st-picto-guider-carte", "st-picto-direction-boussole", "st-picto-cap"],
  felicitations: ["st-picto-objectifs-atteints", "st-picto-enthousiasme"],
  communaute: ["st-picto-groupe", "st-picto-ensemble-trio"],
  pause: ["st-picto-prendre-le-temps", "st-picto-calme"],
  ressources: ["st-picto-telecharger", "st-picto-documents-cadres"],
  vide: ["st-picto-observer"],
} as const;

export type AcademyIllustrationTheme = keyof typeof files;
export const academyIllustrations = Object.fromEntries(
  Object.entries(files).map(([theme, names]) => [theme, names.map(name => `${BASE}${name}.webp`)]),
) as Record<AcademyIllustrationTheme, string[]>;

const normalized = (text: string) => text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

export function lessonIllustrationTheme(title: string, type: string, firstInModule: boolean): AcademyIllustrationTheme {
  if (["quiz", "exercise", "assignment", "work_deposit"].includes(type)) return "action";
  if (type === "file") return "ressources";
  const name = normalized(title);
  if (/communaute|ensemble|entraide/.test(name)) return "communaute";
  if (/pause|rythme|reprendre/.test(name)) return "pause";
  if (/exercice|pratiqu|action|challenge/.test(name)) return "action";
  if (/ressource|telecharg|document/.test(name)) return "ressources";
  return firstInModule ? "parcours" : "comprendre";
}

export function academyIllustration(theme: AcademyIllustrationTheme, id = ""): string {
  const choices = academyIllustrations[theme];
  const hash = Array.from(id).reduce((sum, char) => (sum * 31 + char.charCodeAt(0)) >>> 0, 0);
  return choices[hash % choices.length];
}

export function showLessonIntro(title: string, firstInModule: boolean): boolean {
  return firstInModule || /introduction|bienvenue|decouvrir/.test(normalized(title));
}

/** Illustration d'en-tête choisie pour un cours (home_config), sinon null : le picto par défaut s'applique. */
export function customHeaderIllustration(config?: { header_illustration_url?: string | null } | null): string | null {
  const url = config?.header_illustration_url?.trim();
  return url && /^https:\/\//i.test(url) ? url : null;
}

const PRIVATE_BUCKETS = /\/storage\/v1\/object\/(?:public|sign|authenticated)\/(?:book-productions|crm-attachments)\//;

/** Une image de la médiathèque n'est proposée que si les apprenant·es peuvent la charger (stockage public). */
export function isLearnerVisibleImageUrl(url: string): boolean {
  return /^https:\/\//i.test(url) && !PRIVATE_BUCKETS.test(url);
}
