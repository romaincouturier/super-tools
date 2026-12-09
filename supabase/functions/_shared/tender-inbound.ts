/**
 * Routage des alertes de marchés publics reçues par mail (PLACE, AWS, autres).
 *
 * Clé de routage : l'ADRESSE DE DESTINATION, jamais l'expéditeur. Une adresse
 * par source sur un sous-domaine dédié — `place@inbound.supertilt.fr`,
 * `aws@inbound.supertilt.fr` — et la partie locale devient la source. Ajouter
 * une source demain, c'est une règle de transfert de plus, aucune ligne de
 * code et aucun déploiement.
 *
 * Conséquence de sécurité, et c'est l'invariant du module : un mail reçu sur ce
 * sous-domaine ne peut JAMAIS créer de carte CRM. La règle porte sur le
 * domaine, pas sur une liste d'expéditeurs à tenir à jour.
 *
 * Le destinataire à regarder est `received_for` (destinataire d'enveloppe) et
 * non l'en-tête `To`. Sur un mail transféré automatiquement par Gmail, `To`
 * garde l'adresse d'origine : router dessus ne marcherait que sur les envois
 * directs, c'est-à-dire uniquement pendant les tests.
 */

import { parseEmailAddress } from "./email-address.ts";
import { awsCourierRef, dedupKey, describeAlertOutcome, FILTERED_OUT_STATUS, isAwsAcknowledgement, isAwsCourier, isAwsGenericAlert, loadTenderFilterConfig, matchTender, tenderFilterReason } from "./tender-tools.ts";
import { ingestTenderEmailNotices, parseTenderEmailNotices } from "./tender-email-notices.ts";
import { ingestPlaceAlert, isPlaceAlert } from "./tender-place.ts";

export interface InboundAddresses {
  /** Destinataires d'enveloppe, puis en-tête To en repli. */
  recipients: string[];
}

export interface TenderInboundResult {
  routed: boolean;
  source: string | null;
  created: boolean;
  reason: string | null;
  /** Le traitement a échoué : le mail reste « reçu », avec l'erreur en note. */
  failed?: boolean;
}

/** Trace lisible du traitement, écrite dans `inbound_emails.notes`. */
export function tenderOutcomeNote(result: Pick<TenderInboundResult, "created" | "reason">): string {
  return `Veille AO : ${result.reason ?? (result.created ? "1 avis créé" : "aucun avis créé")}`;
}

/**
 * Marque le mail traité (ou laissé « reçu » en cas d'échec) avec son résultat.
 * Sans cette trace, un mail lu dont aucun avis n'est retenu est indiscernable
 * d'un mail jamais traité. Une note saisie à la main n'est pas écrasée.
 */
export async function recordTenderOutcome(
  // deno-lint-ignore no-explicit-any
  supabase: any,
  emailId: string,
  outcome: { ok: boolean; note: string },
): Promise<void> {
  const { error } = await supabase
    .from("inbound_emails")
    .update({
      status: outcome.ok ? "processed" : "received",
      processed_at: outcome.ok ? new Date().toISOString() : null,
      notes: outcome.note.slice(0, 1000),
    })
    .eq("id", emailId)
    .or("notes.is.null,notes.like.Veille AO%");
  if (error) console.error("[tender-inbound] trace du traitement impossible:", error.message);
}

/** Réglage : `@inbound.supertilt.fr` (tout le sous-domaine) ou une adresse exacte. */
const SETTING_KEY = "tender_inbound_email";

/**
 * Destinataires d'un mail, en privilégiant l'enveloppe.
 * Resend fournit `received_for` ; on retombe sur `to` quand il est absent.
 */
export function inboundRecipients(data: {
  received_for?: string[];
  to?: string[];
}): string[] {
  const envelope = (data.received_for ?? []).map((a) => parseEmailAddress(a).email);
  if (envelope.some(Boolean)) return envelope.filter(Boolean);
  return (data.to ?? []).map((a) => parseEmailAddress(a).email).filter(Boolean);
}

/**
 * Le mail relève-t-il du flux marchés publics, et pour quelle source.
 * Le réglage peut être un sous-domaine (`@inbound.supertilt.fr`) ou une
 * adresse complète. Vide = routage désactivé.
 */
export function matchTenderRecipient(
  recipients: string[],
  setting: string | null | undefined,
): { matched: boolean; source: string | null } {
  const rule = (setting ?? "").trim().toLowerCase();
  if (!rule) return { matched: false, source: null };

  for (const raw of recipients) {
    const address = raw.trim().toLowerCase();
    if (!address) continue;

    if (rule.startsWith("@")) {
      if (address.endsWith(rule)) {
        // La partie locale porte la source : place@, aws@, boamp@...
        const local = address.slice(0, address.length - rule.length);
        return { matched: true, source: local || "mail" };
      }
      continue;
    }
    if (address === rule) return { matched: true, source: "mail" };
  }
  return { matched: false, source: null };
}

/**
 * Crée une opportunité à partir d'une alerte mail.
 *
 * Le corps du message n'est pas livré par le webhook de Resend, qui ne
 * transmet que des métadonnées : on travaille donc sur le sujet, et le texte
 * complet est récupéré plus tard s'il est nécessaire. L'avis arrive donc
 * directement en `to_review` : il est décidable en l'état.
 */
export async function routeTenderEmail(
  // deno-lint-ignore no-explicit-any
  supabase: any,
  email: {
    id: string;
    messageId: string;
    subject: string | null;
    from: string | null;
    body: string | null;
    /** HTML brut, utilisé pour les alertes PLACE (tableau sans version texte). */
    html?: string | null;
    recipients: string[];
  },
): Promise<TenderInboundResult> {
  const { data: setting } = await supabase
    .from("app_settings")
    .select("setting_value")
    .eq("setting_key", SETTING_KEY)
    .maybeSingle();

  const { matched, source } = matchTenderRecipient(email.recipients, setting?.setting_value);
  if (!matched || !source) {
    return { routed: false, source: null, created: false, reason: null };
  }

  // Un courrier AWS concerne un avis déjà connu : jamais une ligne à décider.
  if (isAwsCourier(email.subject)) {
    const cardId = await attachAwsCourier(supabase, email);
    return { routed: true, source, created: false,
      reason: cardId ? `courrier AWS ajouté à la carte ${cardId}` : "courrier AWS ignoré" };
  }

  // Accusés/confirmations de dépôt, et alertes génériques sans avis reconnu.
  if (isAwsAcknowledgement(email.subject) ||
      (isAwsGenericAlert(email.subject) && parseTenderEmailNotices(email.body).length === 0)) {
    return { routed: true, source, created: false, reason: "mail AWS hors avis ignoré" };
  }

  // PLACE : une opportunité par consultation du tableau. Sans ligne reconnue,
  // on retombe sur le circuit générique pour ne rien perdre.
  if (source === "place" || isPlaceAlert(email.subject, email.from)) {
    const place = await ingestPlaceAlert(supabase, { ...email, body: email.html || email.body });
    if (place.notices > 0) {
      return { routed: true, source: "place", created: place.created > 0, failed: place.errors.length > 0,
        reason: place.errors.length
          ? `${describeAlertOutcome(place.created, place.notices, "consultations PLACE retenues")}, erreurs : ${place.errors.join("; ")}`
          : describeAlertOutcome(place.created, place.notices, "consultations PLACE retenues") };
    }
  }

  // Les exclusions portent sur chaque avis, jamais sur tout le digest.
  if (parseTenderEmailNotices(email.body).length >= 2) {
    const ingest = await ingestTenderEmailNotices(supabase, { ...email, body: email.body ?? "", source });
    return { routed: true, source, created: ingest.created > 0,
      reason: describeAlertOutcome(ingest.created, ingest.notices) };
  }

  const config = await loadTenderFilterConfig(supabase);
  const objet = (email.subject ?? "").trim() || "(alerte sans objet)";
  const match = matchTender({ objet, extraText: email.body, alert: true }, config);

  // Une exclusion évidente n'entre pas dans la revue, mais l'avis est conservé
  // avec son motif pour pouvoir être repêché.
  if (match.excludedBy) {
    const { error } = await supabase.rpc("upsert_tender_opportunity", {
      p_source: source,
      p_source_ref: email.messageId,
      p_initial_status: FILTERED_OUT_STATUS,
      p_payload: {
        source_email_id: email.id,
        objet,
        nature: "APPEL_OFFRE",
        matched_on: [],
        filter_reason: tenderFilterReason(match),
        dedup_key: dedupKey({ objet }),
        raw: { subject: email.subject, from: email.from, body: email.body },
      },
    });
    if (error) return { routed: true, source, created: false, reason: error.message, failed: true };
    return { routed: true, source, created: false, reason: `exclu (${match.excludedBy}), avis conservé comme écarté` };
  }

  // Même raison que pour le connecteur BOAMP : un upsert réécrirait `status`
  // et ferait réapparaître un avis déjà écarté si l'alerte est renvoyée.
  const { error } = await supabase.rpc("upsert_tender_opportunity", {
    p_source: source,
    p_source_ref: email.messageId,
    // `to_review` et non `raw` : il n'existe aucune étape d'analyse, et une
    // alerte mail est décidable telle quelle (objet + lien dans le message).
    // La laisser en `raw` la rendrait invisible pour la revue tout en
    // déclenchant en permanence l'alerte de file qui stagne.
    p_initial_status: "to_review",
    p_payload: {
      source_email_id: email.id,
      objet,
      nature: "APPEL_OFFRE",
      matched_on: match.matched,
      dedup_key: dedupKey({ objet }),
      raw: { subject: email.subject, from: email.from, body: email.body },
    },
  });

  if (error) {
    return { routed: true, source, created: false, reason: error.message, failed: true };
  }

  // Corps disponible dès la réception : une alerte AWS porte une dizaine
  // d'avis, on les éclate et on les filtre immédiatement plutôt que d'attendre
  // un rattrapage manuel.
  if (email.body) {
    const ingest = await ingestTenderEmailNotices(supabase, {
      id: email.id,
      messageId: email.messageId,
      subject: email.subject,
      from: email.from,
      body: email.body,
    });
    if (ingest.notices >= 2) {
      return {
        routed: true,
        source,
        created: ingest.created > 0,
        reason: describeAlertOutcome(ingest.created, ingest.notices),
      };
    }
  }

  return { routed: true, source, created: true, reason: null };
}

/**
 * Ajoute un courrier AWS en commentaire sur la carte CRM de l'AO cité, si un
 * avis rattaché à une carte porte cette référence. Idempotent par message.
 */
async function attachAwsCourier(
  // deno-lint-ignore no-explicit-any
  supabase: any,
  email: { messageId: string; subject: string | null; body: string | null },
): Promise<string | null> {
  const ref = awsCourierRef(email.subject);
  if (!ref) return null;
  const { data } = await supabase
    .from("tender_opportunities")
    .select("crm_card_id, source_ref, objet, url_avis, raw")
    .not("crm_card_id", "is", null)
    .limit(500);
  const hit = ((data ?? []) as Array<Record<string, unknown>>).find((t) =>
    !isAwsCourier(t.objet as string) &&
    [t.source_ref, t.objet, t.url_avis, JSON.stringify(t.raw ?? "")].some((v) => typeof v === "string" && v.includes(ref))
  );
  if (!hit) return null;
  const content = `${email.subject ?? "Courrier AWS"}\n\n${(email.body ?? "").trim().slice(0, 4000)}`;
  const { error } = await supabase.from("crm_comments").upsert(
    { card_id: hit.crm_card_id, author_email: "aws@inbound.supertilt.fr", content, import_key: `aws-courier:${email.messageId}` },
    { onConflict: "import_key", ignoreDuplicates: true },
  );
  return error ? null : hit.crm_card_id as string;
}
