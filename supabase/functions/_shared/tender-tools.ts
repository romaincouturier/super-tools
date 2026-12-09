/**
 * Tri et rapprochement des appels d'offres détectés, quelle que soit la source.
 *
 * Volontairement grossier : à une dizaine d'avis pertinents par mois, ils sont
 * tous lus. Le rôle du filtre est d'écarter le hors-sujet évident, pas de
 * classer finement — un moteur de scoring pondéré serait du travail perdu.
 *
 * Les listes de codes, de mots-clés et d'exclusions vivent dans `app_settings`,
 * pas ici : elles bougeront à chaque revue et ne doivent pas demander un
 * déploiement.
 */

export interface TenderFilterConfig {
  cpvCodes: string[];
  keywords: string[];
  exclusions: string[];
  /**
   * Mots-clés larges réservés aux alertes mail (AWS, PLACE) : ces alertes sont
   * déjà ciblées par les critères saisis sur la plateforme, on peut donc y
   * retenir « formation » ou « accompagnement » sans noyer le BOAMP et TED.
   */
  alertKeywords?: string[];
}

export interface TenderMatch {
  /** Ce qui a déclenché la retenue : codes CPV et mots-clés. */
  matched: string[];
  /** Mot d'exclusion rencontré, le cas échéant. */
  excludedBy: string | null;
  keep: boolean;
}

const SETTING_KEYS = {
  cpv: "tender_cpv_codes",
  keywords: "tender_keywords",
  exclusions: "tender_exclusions",
  alertKeywords: "tender_alert_keywords",
} as const;

/** Découpe une valeur de réglage « a,b , c » en liste normalisée. */
export function parseSettingList(value: string | null | undefined): string[] {
  return (value ?? "")
    .split(",")
    .map((v) => v.trim())
    .filter(Boolean);
}

// deno-lint-ignore no-explicit-any
export async function loadTenderFilterConfig(supabase: any): Promise<TenderFilterConfig> {
  const { data } = await supabase
    .from("app_settings")
    .select("setting_key, setting_value")
    .in("setting_key", Object.values(SETTING_KEYS));

  const byKey = new Map<string, string>(
    (data ?? []).map((r: { setting_key: string; setting_value: string }) => [
      r.setting_key,
      r.setting_value,
    ]),
  );
  return {
    cpvCodes: parseSettingList(byKey.get(SETTING_KEYS.cpv)),
    keywords: parseSettingList(byKey.get(SETTING_KEYS.keywords)),
    exclusions: parseSettingList(byKey.get(SETTING_KEYS.exclusions)),
    alertKeywords: parseSettingList(byKey.get(SETTING_KEYS.alertKeywords)),
  };
}

/** Minuscules sans accents : les avis publics mélangent les deux. */
export function normalizeText(value: string | null | undefined): string {
  return (value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

/**
 * Retient un avis si l'un de ses CPV est surveillé, ou si un mot-clé apparaît
 * dans son objet. L'exclusion l'emporte toujours : elle est là pour écarter
 * les marchés de travaux ou de restauration qui matchent un mot-clé par
 * accident.
 */
export function matchTender(
  input: {
    objet?: string | null;
    cpvCodes?: string[];
    extraText?: string | null;
    /** Avis issu d'une alerte mail : les mots-clés larges s'appliquent à l'objet. */
    alert?: boolean;
  },
  config: TenderFilterConfig,
): TenderMatch {
  const haystack = normalizeText(`${input.objet ?? ""} ${input.extraText ?? ""}`);

  const excludedBy =
    config.exclusions.find((word) => word && haystack.includes(normalizeText(word))) ?? null;
  if (excludedBy) return { matched: [], excludedBy, keep: false };

  const matched: string[] = [];
  for (const code of config.cpvCodes) {
    if ((input.cpvCodes ?? []).includes(code)) matched.push(code);
  }
  for (const word of config.keywords) {
    if (word && haystack.includes(normalizeText(word))) matched.push(word);
  }
  if (input.alert) {
    const objet = normalizeText(input.objet);
    for (const word of config.alertKeywords ?? []) {
      if (word && !matched.includes(word) && startsWord(objet, normalizeText(word))) matched.push(word);
    }
  }

  return { matched, excludedBy: null, keep: matched.length > 0 };
}

/**
 * Le mot commence-t-il un mot du texte ? « formation » retient « formations »
 * mais ni « information » ni « transformation » ; « organisation » retient
 * « organisationnel ».
 */
function startsWord(text: string, word: string): boolean {
  let from = 0;
  while (true) {
    const at = text.indexOf(word, from);
    if (at < 0) return false;
    if (at === 0 || !/[a-z0-9]/.test(text[at - 1])) return true;
    from = at + 1;
  }
}

/** Statut des avis lus dans une alerte mais écartés par le préfiltre. */
export const FILTERED_OUT_STATUS = "filtered_out";

/** Motif lisible du rejet, conservé avec l'avis écarté. */
export function tenderFilterReason(match: Pick<TenderMatch, "excludedBy">): string {
  return match.excludedBy
    ? `Mot d'exclusion : « ${match.excludedBy} »`
    : "Aucun mot-clé suivi dans l'objet";
}

/** Trace portée par le mail : retenus, et écartés conservés pour repêchage. */
export function describeAlertOutcome(kept: number, total: number, label = "avis retenus"): string {
  const filtered = total - kept;
  return `${kept} ${label} sur ${total}` +
    (filtered > 0 ? `, ${filtered} écarté${filtered > 1 ? "s" : ""} par le filtre (à repêcher dans Marchés publics)` : "");
}

/**
 * Clé de rapprochement inter-sources.
 *
 * Le même marché arrive par le BOAMP et par une alerte PLACE, avec des
 * libellés qui diffèrent à la ponctuation près. On normalise fort : acheteur
 * et objet réduits à leurs lettres et chiffres, plus le jour de la date
 * limite quand elle est connue.
 */
export function dedupKey(input: {
  acheteur?: string | null;
  objet?: string | null;
  datelimitereponse?: string | null;
}): string | null {
  const acheteur = normalizeText(input.acheteur).replace(/[^a-z0-9]/g, "");
  const objet = normalizeText(input.objet).replace(/[^a-z0-9]/g, "").slice(0, 80);
  if (!acheteur && !objet) return null;
  const jour = (input.datelimitereponse ?? "").slice(0, 10);
  return [acheteur.slice(0, 40), objet, jour].join("|");
}

/**
 * Nombre de jours entre maintenant et la date limite. Négatif = dépassée,
 * null = date inconnue (fréquent au BOAMP, l'avis reste à traiter).
 */
export function daysUntil(deadline: string | null | undefined, now = new Date()): number | null {
  if (!deadline) return null;
  const d = new Date(deadline);
  if (Number.isNaN(d.getTime())) return null;
  return Math.ceil((d.getTime() - now.getTime()) / 86_400_000);
}

// ── Courriers AWS ─────────────────────────────────────────────

/** « Courrier AWS N°xx - Avis : <réf> - … » : un courrier sur un avis, pas un avis. */
export function isAwsCourier(subject: string | null | undefined): boolean {
  return /^\s*courrier aws\b/i.test(subject ?? "");
}

/** Accusé, confirmation de dépôt ou alerte générique AWS : jamais un avis. */
export function isAwsAcknowledgement(subject: string | null | undefined): boolean {
  const s = (subject ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  return /confirmation\s+de\s+dep[oô]t|accuse\s+de\s+reception|accuse\s+reception/.test(s);
}

/** « AW Solutions - ALERTE SUR APPEL D'OFFRE » : alerte générique sans avis. */
export function isAwsGenericAlert(subject: string | null | undefined): boolean {
  return /^\s*aw\s*solutions\b.*\balerte\b/i.test(subject ?? "");
}

/** Référence d'avis citée par un courrier AWS, ou null. */
export function awsCourierRef(subject: string | null | undefined): string | null {
  const m = /avis\s*:\s*([^\s]+)\s*(?:-|$)/i.exec(subject ?? "");
  return m ? m[1].trim() : null;
}

// ── Avis TED étrangers ────────────────────────────────────────

export const FOREIGN_NO_GO_DETAIL = "Filtré automatiquement : avis étranger, mot-clé hors objet";

/**
 * Un avis hors France n'est gardé que si un mot-clé est dans son objet ou si
 * un de ses CPV fait partie des CPV suivis (`tender_cpv_codes`).
 */
export function foreignTenderKept(
  input: { country: string | null | undefined; objet?: string | null; cpvCodes?: string[] },
  config: { cpvCodes: string[]; keywords: string[] },
): boolean {
  if (!input.country || input.country.toUpperCase() === "FRA") return true;
  if ((input.cpvCodes ?? []).some((c) => config.cpvCodes.includes(c))) return true;
  const objet = normalizeText(input.objet);
  return config.keywords.some((w) => w && objet.includes(normalizeText(w)));
}
