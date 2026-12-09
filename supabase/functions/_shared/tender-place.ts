/**
 * Alertes PLACE (marches-publics.gouv.fr) reçues par mail : un tableau HTML,
 * une ligne par consultation, et en bas le rappel des critères (CPV).
 * Chaque ligne devient une opportunité `source='place'`, `source_ref` = id de
 * consultation de l'URL « Voir>> », dans le même circuit que les autres
 * sources (préfiltre `matchTender`, statut `to_review`, `dedup_key` commune).
 */
import { dedupKey, FILTERED_OUT_STATUS, loadTenderFilterConfig, matchTender, tenderFilterReason, type TenderFilterConfig } from "./tender-tools.ts";
import { parseFrenchDeadline } from "./tender-email-notices.ts";

export interface PlaceNotice {
  consultationId: string;
  orgAcronyme: string | null;
  url: string;
  procedure: string | null;
  categorie: string | null;
  dateparution: string | null;
  reference: string | null;
  intitule: string;
  objet: string | null;
  acheteur: string | null;
  datelimitereponse: string | null;
  text: string;
}

const SUBJECT = /plate-forme des achats de l.?[ée]tat.*nouvelles consultations/i;

export function isPlaceAlert(subject: string | null | undefined, from?: string | null): boolean {
  return SUBJECT.test(subject ?? "") || /@marches-publics\.gouv\.fr/i.test(from ?? "");
}

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };

/** HTML → texte avec une ligne par cellule ; les liens sont gardés en `[url]`. */
export function placeHtmlToText(html: string): string {
  return html
    .replace(/<(style|script)[\s\S]*?<\/\1>/gi, "")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(td|th|tr|p|div)>/gi, "\n")
    .replace(/<a\s[^>]*href="([^"]+)"[^>]*>/gi, " [$1] ")
    .replace(/<[^>]+>/g, "")
    .replace(/&(#\d+|#x[0-9a-f]+|[a-z]+);/gi, (m, e: string) =>
      e[0] === "#" ? String.fromCodePoint(e[1].toLowerCase() === "x" ? parseInt(e.slice(2), 16) : Number(e.slice(1))) : ENTITIES[e.toLowerCase()] ?? m)
    .replace(/[ \t\u00a0]+/g, " ")
    .split("\n").map((l) => l.trim()).filter((l) => l && l !== "|").join("\n");
}

function frDate(v: string | undefined): string | null {
  const m = v?.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  return m ? `${m[3]}-${m[2]}-${m[1]}` : null;
}

export function parsePlaceCpv(text: string): string[] {
  const m = text.match(/Codes CPV\s*\n([^\n]+)/i);
  return m ? (m[1].match(/\d{8}/g) ?? []) : [];
}

/** Mots-clés saisis dans l'alerte PLACE (« Rappel des critères »), vide si non précisé. */
export function parsePlaceKeywords(text: string): string {
  const value = text.match(/Mots-cl[ée]s\s*\n([^\n]+)/i)?.[1]?.trim() ?? "";
  return /^non pr[ée]cis/i.test(value) ? "" : value;
}

/**
 * PLACE cherche ses mots-clés dans tout le dossier de consultation, que le
 * mail ne contient pas : un mot-clé suivi présent dans les critères de
 * l'alerte suffit donc à retenir ses consultations. L'exclusion l'emporte.
 */
export function matchPlaceNotice(
  notice: Pick<PlaceNotice, "intitule" | "text"> & { objet?: string | null },
  alert: { cpv: string[]; keywords: string },
  config: TenderFilterConfig,
): { keep: boolean; matched: string[]; reason: string | null } {
  // L'intitulé PLACE est souvent un titre court (« Prestation Transition
  // Écologique ») : la ligne « Objet » qui le détaille compte aussi.
  const objet = [notice.intitule, notice.objet].filter(Boolean).join(" — ");
  const match = matchTender({ objet, cpvCodes: alert.cpv, extraText: notice.text, alert: true }, config);
  if (match.excludedBy) return { keep: false, matched: [], reason: tenderFilterReason(match) };
  const viaAlert = matchTender({ objet: alert.keywords }, { cpvCodes: [], exclusions: [], keywords: config.keywords })
    .matched.filter((word) => !match.matched.includes(word))
    .map((word) => `${word} (critère de l'alerte PLACE)`);
  const matched = [...match.matched, ...viaAlert];
  return { keep: matched.length > 0, matched, reason: matched.length ? null : tenderFilterReason(match) };
}

export function parsePlaceAlert(body: string | null | undefined): { notices: PlaceNotice[]; cpv: string[]; keywords: string } {
  const raw = body ?? "";
  const text = /<\w+[^>]*>/.test(raw) ? placeHtmlToText(raw) : raw.replace(/\r\n/g, "\n");
  const cpv = parsePlaceCpv(text);
  const keywords = parsePlaceKeywords(text);
  const head = text.indexOf("Date limite de remise des plis");
  const tail = text.search(/Rappel des crit[eè]res/i);
  const table = text.slice(head < 0 ? 0 : head + 30, tail < 0 ? undefined : tail);
  const notices: PlaceNotice[] = [];
  const re = /\[(https?:\/\/[^\]\s]*marches-publics\.gouv\.fr[^\]\s]*[?&]id=(\d+)[^\]\s]*)\]\s*Voir(?:\s*>+)?/gi;
  let start = 0;
  for (const m of table.matchAll(re)) {
    const block = table.slice(start, m.index).trim();
    start = (m.index ?? 0) + m[0].length;
    const lines = block.split("\n").map((l) => l.trim()).filter(Boolean);
    const url = m[1].replace(/&amp;/g, "&");
    const [procedure, categorie, published, ...rest] = lines;
    const restText = rest.join("\n");
    const orgIdx = rest.findIndex((l) => /^Organisme\s*:/i.test(l));
    const head0 = rest[0] ?? "";
    const dash = head0.indexOf(" - ");
    const reference = dash > 0 ? head0.slice(0, dash).trim() : null;
    const intitule = (dash > 0 ? head0.slice(dash + 3) : head0).replace(/\s*N° du march[ée]\s*:.*$/i, "").trim();
    const objet = restText.match(/Objet\s*:\s*([^\n]+)/i)?.[1]?.trim() ?? null;
    const after = orgIdx >= 0 ? rest.slice(orgIdx + 1).join(" ") : "";
    const deadline = after.match(/(\d{2}\/\d{2}\/\d{4})\s*(\d{1,2}:\d{2})?/);
    notices.push({
      consultationId: m[2],
      orgAcronyme: url.match(/[?&]orgAcronyme=([^&]+)/)?.[1] ?? null,
      url,
      procedure: procedure ?? null,
      categorie: categorie ?? null,
      dateparution: frDate(published),
      reference,
      intitule: intitule || objet || "(consultation PLACE)",
      objet,
      acheteur: orgIdx >= 0 ? rest[orgIdx].replace(/^Organisme\s*:\s*/i, "").trim() || null : null,
      datelimitereponse: deadline ? parseFrenchDeadline(`${deadline[1]} ${deadline[2] ?? ""}`.trim()) : null,
      text: block,
    });
  }
  return { notices, cpv, keywords };
}

export interface PlaceIngestResult { notices: number; created: number; skipped: number; errors: string[] }

export async function ingestPlaceAlert(
  // deno-lint-ignore no-explicit-any
  supabase: any,
  email: { id: string; subject: string | null; from: string | null; body: string | null },
): Promise<PlaceIngestResult> {
  const { notices, cpv, keywords } = parsePlaceAlert(email.body);
  const result: PlaceIngestResult = { notices: notices.length, created: 0, skipped: 0, errors: [] };
  if (!notices.length) return result;
  const config = await loadTenderFilterConfig(supabase);
  for (const n of notices) {
    const match = matchPlaceNotice(n, { cpv, keywords }, config);
    const { error } = await supabase.rpc("upsert_tender_opportunity", {
      p_source: "place",
      p_source_ref: n.consultationId,
      // Écartée : conservée avec son motif, repêchable depuis l'écran.
      p_initial_status: match.keep ? "to_review" : FILTERED_OUT_STATUS,
      p_payload: {
        filter_reason: match.reason,
        source_email_id: email.id,
        url_avis: n.url,
        objet: n.intitule,
        acheteur: n.acheteur,
        nature: n.procedure,
        type_marche: n.categorie,
        cpv_codes: cpv,
        dateparution: n.dateparution,
        datelimitereponse: n.datelimitereponse,
        matched_on: match.matched,
        dedup_key: dedupKey({ objet: n.intitule, acheteur: n.acheteur, datelimitereponse: n.datelimitereponse }),
        raw: { subject: email.subject, from: email.from, reference: n.reference, objet: n.objet, org_acronyme: n.orgAcronyme, body: n.text },
      },
    });
    if (error) {
      console.error(`[tender-place] import ${n.consultationId} failed:`, error.message);
      result.errors.push(`${n.consultationId}: ${error.message}`);
    } else if (match.keep) result.created++;
    else result.skipped++;
  }
  return result;
}
