/**
 * Proposition de rattachement d'une formation à sa carte CRM d'origine
 * (Qualiopi, indicateur 4). Pur : aucune lecture de base ici.
 */
export interface MatchTraining {
  id: string;
  client_name: string | null;
  sponsor_email: string | null;
  sponsor_first_name?: string | null;
  sponsor_last_name?: string | null;
  start_date: string | null;
}
export interface MatchCard {
  id: string;
  title: string | null;
  company: string | null;
  email: string | null;
  first_name?: string | null;
  last_name?: string | null;
  sales_status: string | null;
  won_at: string | null;
}
export interface MatchQuote {
  id: string;
  crm_card_id: string | null;
  training_id?: string | null;
  recipient_email: string | null;
  client_name: string | null;
  status: string | null;
}
export interface CrmLinkSuggestion {
  cardId: string;
  quoteId: string | null;
  reasons: string[];
  score: number;
}

const GENERIC_CLIENTS = new Set(["", "inter-entreprises", "inter entreprises", "particulier", "particuliers"]);

export const normalizeCompany = (value: string | null | undefined): string =>
  (value ?? "")
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\b(sas|sarl|sa|sasu|eurl|groupe|group)\b/g, " ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

const email = (value: string | null | undefined) => (value ?? "").trim().toLowerCase();
const name = (first?: string | null, last?: string | null) => normalizeCompany(`${first ?? ""} ${last ?? ""}`);

/** Meilleure carte gagnée pour une formation, ou null si rien de fiable. */
export function suggestCrmLink(training: MatchTraining, cards: MatchCard[], quotes: MatchQuote[]): CrmLinkSuggestion | null {
  const client = normalizeCompany(training.client_name);
  const sponsorEmail = email(training.sponsor_email);
  const sponsorName = name(training.sponsor_first_name, training.sponsor_last_name);
  const hasClient = !GENERIC_CLIENTS.has(client);
  let best: CrmLinkSuggestion | null = null;
  let bestDistance = Number.POSITIVE_INFINITY;

  for (const card of cards) {
    if (card.sales_status !== "WON") continue;
    const reasons: string[] = [];
    let score = 0;
    const quote = quotes.find((q) => q.crm_card_id === card.id && (
      q.training_id === training.id
      || (sponsorEmail && email(q.recipient_email) === sponsorEmail)
      || (hasClient && normalizeCompany(q.client_name) === client)
    )) ?? null;
    if (quote) { score += 4; reasons.push(quote.status === "signed" ? "devis signé" : "devis"); }
    if (sponsorEmail && email(card.email) === sponsorEmail) { score += 3; reasons.push("même email que le commanditaire"); }
    if (hasClient && normalizeCompany(card.company) === client) { score += 2; reasons.push("même client"); }
    if (sponsorName && name(card.first_name, card.last_name) === sponsorName) { score += 1; reasons.push("même contact"); }
    // Un nom de contact seul ne suffit pas : il faut au moins le client, l'email ou un devis.
    if (score < 2) continue;
    const distance = training.start_date && card.won_at
      ? Math.abs(new Date(training.start_date).getTime() - new Date(card.won_at).getTime())
      : Number.POSITIVE_INFINITY;
    if (!best || score > best.score || (score === best.score && distance < bestDistance)) {
      best = { cardId: card.id, quoteId: quote?.id ?? null, reasons, score };
      bestDistance = distance;
    }
  }
  return best;
}

export interface MatchParticipant {
  id: string;
  email: string | null;
  company: string | null;
  sponsor_email: string | null;
  sponsor_first_name?: string | null;
  sponsor_last_name?: string | null;
  payment_mode?: string | null;
  financeur_name?: string | null;
}

/** Session où chaque inscription a sa propre origine commerciale. */
export const isMultiClientFormat = (format: string | null | undefined): boolean =>
  format === "inter-entreprises" || format === "e_learning";

/** Inscription facturée à une entreprise ou financée par un tiers : une carte CRM est attendue. */
export const isCompanyParticipant = (p: Pick<MatchParticipant, "payment_mode" | "financeur_name">): boolean =>
  p.payment_mode === "invoice" || !!p.financeur_name?.trim();

/** Carte gagnée proposée pour l'inscription d'un participant (entreprise, commanditaire ou devis). */
export function suggestParticipantCrmLink(participant: MatchParticipant, startDate: string | null, cards: MatchCard[], quotes: MatchQuote[]): CrmLinkSuggestion | null {
  return suggestCrmLink({
    id: participant.id,
    client_name: participant.company,
    sponsor_email: participant.sponsor_email || participant.email,
    sponsor_first_name: participant.sponsor_first_name,
    sponsor_last_name: participant.sponsor_last_name,
    start_date: startDate,
  }, cards, quotes);
}
