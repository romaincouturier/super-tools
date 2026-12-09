import { supabase } from "@/integrations/supabase/client";
import { logActivity } from "@/services/activityLog";
import { suggestCrmLink, type CrmLinkSuggestion, type MatchCard, type MatchQuote, type MatchTraining } from "@/lib/trainingCrmMatch";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const db = supabase as any;
const PAGE = 1000;

export interface CrmLinkCard extends MatchCard {
  created_at: string | null;
}
export interface CrmLinkQuote extends MatchQuote {
  formation_name: string | null;
  signed_at: string | null;
  created_at: string | null;
}
export interface CrmLinkCandidates {
  cards: CrmLinkCard[];
  quotes: CrmLinkQuote[];
}
export interface UnlinkedTraining extends MatchTraining {
  training_name: string;
  end_date: string | null;
}
export interface TrainingCrmLink {
  training: UnlinkedTraining & { format_formation: string | null; crm_card_id: string | null; devis_signature_id: string | null };
  card: CrmLinkCard | null;
  quote: CrmLinkQuote | null;
}
export interface TrainingLinkProposal {
  training: UnlinkedTraining;
  suggestion: CrmLinkSuggestion;
  card: CrmLinkCard;
}

const CARD_COLUMNS = "id, title, company, email, first_name, last_name, sales_status, won_at, created_at";
const QUOTE_COLUMNS = "id, crm_card_id, training_id, recipient_email, client_name, formation_name, status, signed_at, created_at";
const TRAINING_COLUMNS = "id, training_name, client_name, sponsor_email, sponsor_first_name, sponsor_last_name, start_date, end_date";

/** Cartes gagnées ou en cours (les cartes perdues ou annulées ne sont pas à l'origine d'une formation). */
export async function fetchCrmLinkCandidates(): Promise<CrmLinkCandidates> {
  const cards: CrmLinkCard[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await db.from("crm_cards").select(CARD_COLUMNS)
      .in("sales_status", ["WON", "OPEN"]).order("id").range(from, from + PAGE - 1);
    if (error) throw error;
    cards.push(...(data ?? []));
    if (!data || data.length < PAGE) break;
  }
  const { data: quotes, error: quoteError } = await db.from("devis_signatures").select(QUOTE_COLUMNS).order("created_at", { ascending: false });
  if (quoteError) throw quoteError;
  return { cards, quotes: quotes ?? [] };
}

export async function fetchTrainingCrmLink(trainingId: string): Promise<TrainingCrmLink> {
  const { data: training, error } = await db.from("trainings")
    .select(`${TRAINING_COLUMNS}, format_formation, crm_card_id, devis_signature_id`).eq("id", trainingId).single();
  if (error) throw error;
  const [cardRes, quoteRes] = await Promise.all([
    training.crm_card_id ? db.from("crm_cards").select(CARD_COLUMNS).eq("id", training.crm_card_id).maybeSingle() : Promise.resolve({ data: null }),
    training.devis_signature_id ? db.from("devis_signatures").select(QUOTE_COLUMNS).eq("id", training.devis_signature_id).maybeSingle() : Promise.resolve({ data: null }),
  ]);
  return { training, card: cardRes.data ?? null, quote: quoteRes.data ?? null };
}

/** Formations existantes sans carte CRM, avec la carte proposée quand une correspondance est fiable. */
export async function fetchTrainingLinkProposals(candidates: CrmLinkCandidates): Promise<TrainingLinkProposal[]> {
  const { data, error } = await db.from("trainings").select(TRAINING_COLUMNS)
    .is("crm_card_id", null).eq("is_cancelled", false).order("start_date", { ascending: false, nullsFirst: false });
  if (error) throw error;
  const byId = new Map(candidates.cards.map((c) => [c.id, c]));
  return ((data ?? []) as UnlinkedTraining[]).flatMap((training) => {
    const suggestion = suggestCrmLink(training, candidates.cards, candidates.quotes);
    const card = suggestion ? byId.get(suggestion.cardId) : undefined;
    return suggestion && card ? [{ training, suggestion, card }] : [];
  });
}

export async function saveTrainingCrmLink(trainingId: string, cardId: string | null, quoteId: string | null, source: "manual" | "suggestion"): Promise<void> {
  const { error } = await db.from("trainings").update({ crm_card_id: cardId, devis_signature_id: quoteId }).eq("id", trainingId);
  if (error) throw error;
  const { data } = await supabase.auth.getUser();
  await logActivity({
    actionType: cardId || quoteId ? "training_crm_link_set" : "training_crm_link_removed",
    recipientEmail: data.user?.email ?? "system",
    userId: data.user?.id,
    details: { training_id: trainingId, crm_card_id: cardId, devis_signature_id: quoteId, source },
  });
}

export interface ParticipantCrmLink {
  id: string;
  first_name: string | null;
  last_name: string | null;
  email: string | null;
  company: string | null;
  sponsor_email: string | null;
  sponsor_first_name: string | null;
  sponsor_last_name: string | null;
  payment_mode: string | null;
  financeur_name: string | null;
  crm_card_id: string | null;
  devis_signature_id: string | null;
}

/** Participants d'une session multi-clients, avec la carte CRM à l'origine de chaque inscription. */
export async function fetchParticipantCrmLinks(trainingId: string): Promise<ParticipantCrmLink[]> {
  const { data, error } = await db.from("training_participants")
    .select("id, first_name, last_name, email, company, sponsor_email, sponsor_first_name, sponsor_last_name, payment_mode, financeur_name, crm_card_id, devis_signature_id")
    .eq("training_id", trainingId).order("company", { nullsFirst: false }).order("last_name");
  if (error) throw error;
  return data ?? [];
}

export async function saveParticipantCrmLink(participantId: string, trainingId: string, cardId: string | null, quoteId: string | null, source: "manual" | "suggestion"): Promise<void> {
  const { error } = await db.from("training_participants").update({ crm_card_id: cardId, devis_signature_id: quoteId }).eq("id", participantId);
  if (error) throw error;
  const { data } = await supabase.auth.getUser();
  await logActivity({
    actionType: cardId || quoteId ? "participant_crm_link_set" : "participant_crm_link_removed",
    recipientEmail: data.user?.email ?? "system",
    userId: data.user?.id,
    details: { participant_id: participantId, training_id: trainingId, crm_card_id: cardId, devis_signature_id: quoteId, source },
  });
}
