/**
 * Actions en suspens après la fin d'une formation : factures à émettre,
 * supports à envoyer, prix et identités à vérifier.
 *
 * Les règles sont des fonctions pures, partagées par le récap du matin, les
 * actions quotidiennes et leur clôture automatique. Les actions sont
 * recalculées chaque jour : elles reviennent tant que la cause est là.
 */
import { isActiveParticipant } from "./training-capacity.ts";

/** Les contrôles « supports » et « prix / identité » ne remontent pas plus loin. */
export const POST_TRAINING_CHECKS_SINCE = "2026-06-01";

/** Envois qui tracent la remise des supports (colonne `sent_emails_log.email_type`). */
export const SUPPORT_EMAIL_TYPES = ["thank_you", "elearning_available_email_sent"] as const;
/** Pour une formation en ligne dont le support est le cours : l'envoi de l'accès au cours. */
export const COURSE_ACCESS_EMAIL_TYPES = ["welcome", "learner_course_access_email", "learner_access_email"] as const;
/** Formation non e-learning avec un cours rattaché : mail d'accès au cours envoyé au participant. */
export const LINKED_COURSE_ACCESS_EMAIL_TYPES = ["learner_course_access_email", "learner_access_email"] as const;

export interface PostTrainingRow {
  id: string;
  training_name: string | null;
  client_name?: string | null;
  start_date: string | null;
  end_date: string | null;
  assigned_to: string | null;
  format_formation: string | null;
  session_type: string | null;
  is_free?: boolean | null;
  invoice_file_url?: string | null;
  sold_price_ht?: number | null;
  excluded_from_bpf_and_audit?: boolean | null;
  supports_type?: string | null;
  supports_url?: string | null;
  supports_lms_course_id?: string | null;
}

export interface PostTrainingParticipant {
  id: string;
  training_id: string;
  first_name: string | null;
  last_name: string | null;
  email?: string | null;
  company: string | null;
  payment_mode: string | null;
  invoice_file_url: string | null;
  sold_price_ht: number | null;
  formula?: string | null;
  formula_id?: string | null;
  repositioned_to_training_id?: string | null;
}

export interface InvoiceLine {
  kind: "participant" | "intra";
  /** Participant·e concerné·e, `null` pour la facture d'une intra. */
  participantId: string | null;
  name: string;
  company: string | null;
  amountHt: number | null;
}

export function participantName(p: { first_name?: string | null; last_name?: string | null; email?: string | null }): string {
  return [p.first_name, p.last_name].map((s) => (s || "").trim()).filter(Boolean).join(" ") || (p.email || "").trim() || "Participant·e sans nom";
}

export function trainingEndDate(t: { start_date: string | null; end_date: string | null }): string | null {
  return t.end_date || t.start_date;
}

/** Vrai quand la formation est terminée (date de fin strictement avant aujourd'hui). */
export function isPastTraining(t: { start_date: string | null; end_date: string | null }, today: string): boolean {
  const end = trainingEndDate(t);
  return !!end && end.slice(0, 10) < today;
}

export function isInterBilling(t: { format_formation: string | null; session_type: string | null }): boolean {
  return ["inter-entreprises", "e_learning"].includes(t.format_formation || "") || t.session_type === "inter";
}

/**
 * Détail des factures à émettre pour une formation terminée.
 * - intra : une ligne « Facture intra à émettre » tant que la formation n'a pas de facture ;
 * - autres sessions : une ligne par inscrit·e en paiement sur facture, sans facture, non repositionné·e.
 */
export function buildInvoiceLines(training: PostTrainingRow, participants: PostTrainingParticipant[]): InvoiceLine[] {
  if (training.session_type === "intra") {
    if (training.invoice_file_url) return [];
    return [{
      kind: "intra",
      participantId: null,
      name: "Facture intra à émettre",
      company: training.client_name || null,
      amountHt: training.sold_price_ht ?? null,
    }];
  }
  return participants
    .filter(isActiveParticipant)
    .filter((p) => p.payment_mode === "invoice" && !p.invoice_file_url)
    .map((p) => ({
      kind: "participant" as const,
      participantId: p.id,
      name: participantName(p),
      company: p.company || null,
      amountHt: p.sold_price_ht ?? null,
    }));
}

export function invoiceTotalHt(lines: InvoiceLine[]): number {
  return lines.reduce((sum, l) => sum + (l.amountHt || 0), 0);
}

export function formatEuroHt(amount: number | null | undefined): string {
  if (amount === null || amount === undefined) return "montant non renseigné";
  return `${amount.toLocaleString("fr-FR", { maximumFractionDigits: 2 })} € HT`;
}

export function invoiceLineLabel(line: InvoiceLine): string {
  return [line.name, line.company, formatEuroHt(line.amountHt)].filter(Boolean).join(" — ");
}

/**
 * Vrai quand aucun envoi de supports n'est tracé pour la formation.
 * Une formation en ligne dont le support est le cours lui-même est couverte
 * par l'envoi de l'accès au cours.
 */
export function supportsNotSent(training: PostTrainingRow, sentEmailTypes: Set<string> | undefined): boolean {
  const sent = sentEmailTypes || new Set<string>();
  if (SUPPORT_EMAIL_TYPES.some((t) => sent.has(t))) return false;
  const courseIsTheSupport = training.format_formation === "e_learning" && !!training.supports_lms_course_id;
  if (courseIsTheSupport && COURSE_ACCESS_EMAIL_TYPES.some((t) => sent.has(t))) return false;
  // Présentiel ou classe virtuelle dont les supports sont un cours : le mail
  // d'accès au cours (rattaché à la formation) vaut remise des supports, pas la convocation.
  if (training.supports_lms_course_id && LINKED_COURSE_ACCESS_EMAIL_TYPES.some((t) => sent.has(t))) return false;
  return true;
}

export interface FormulaPrice { id: string; name: string | null; prix: number | null }

const FREE_LABEL = /gratuit|offert|cadeau|free/i;

/** Formule gratuite explicite : formation gratuite, formule au prix 0 ou libellé « gratuit / offert / cadeau ». */
export function isExplicitlyFree(training: PostTrainingRow, p: PostTrainingParticipant, formulas: Map<string, FormulaPrice>): boolean {
  if (training.is_free) return true;
  const formula = p.formula_id ? formulas.get(p.formula_id) : undefined;
  if (formula && formula.prix === 0) return true;
  return FREE_LABEL.test(`${p.formula || ""} ${formula?.name || ""}`);
}

/** Anomalies d'une inscription sur une formation terminée. */
export function participantIssues(training: PostTrainingRow, p: PostTrainingParticipant, formulas: Map<string, FormulaPrice>): string[] {
  if (!isActiveParticipant(p)) return [];
  const issues: string[] = [];
  if (p.payment_mode === "online" && !(p.sold_price_ht && p.sold_price_ht > 0) && !isExplicitlyFree(training, p, formulas)) {
    issues.push(p.sold_price_ht === 0 ? "paiement en ligne à 0 € sans formule gratuite" : "paiement en ligne sans prix de vente");
  }
  // L'identité relève des obligations réglementaires : hors périmètre pour une formation exclue du BPF et de l'audit.
  if (!training.excluded_from_bpf_and_audit && !(p.first_name || "").trim() && !(p.last_name || "").trim()) {
    issues.push("prénom et nom manquants");
  }
  return issues;
}

export interface SupportsToSendItem {
  trainingId: string;
  trainingName: string;
  endDate: string;
  assignedTo: string | null;
  hasSupport: boolean;
}

export interface ParticipantIssueItem {
  participantId: string;
  trainingId: string;
  trainingName: string;
  endDate: string;
  assignedTo: string | null;
  name: string;
  issues: string[];
}

export interface PostTrainingChecks {
  supportsToSend: SupportsToSendItem[];
  participantIssues: ParticipantIssueItem[];
}

export function buildPostTrainingChecks(input: {
  trainings: PostTrainingRow[];
  participants: PostTrainingParticipant[];
  sentEmailTypes: Map<string, Set<string>>;
  trainingsWithEditorSupport: Set<string>;
  formulas: Map<string, FormulaPrice>;
  today: string;
}): PostTrainingChecks {
  const byTraining = new Map<string, PostTrainingParticipant[]>();
  for (const p of input.participants) {
    const list = byTraining.get(p.training_id) || [];
    list.push(p);
    byTraining.set(p.training_id, list);
  }
  const result: PostTrainingChecks = { supportsToSend: [], participantIssues: [] };
  for (const t of input.trainings) {
    const endDate = trainingEndDate(t);
    if (!endDate || !isPastTraining(t, input.today) || endDate.slice(0, 10) < POST_TRAINING_CHECKS_SINCE) continue;
    const participants = (byTraining.get(t.id) || []).filter(isActiveParticipant);
    const base = { trainingId: t.id, trainingName: t.training_name || "Formation", endDate, assignedTo: t.assigned_to };

    // Supports : obligation pédagogique, hors périmètre pour une formation exclue du BPF et de l'audit.
    if (!t.excluded_from_bpf_and_audit && participants.length > 0 && supportsNotSent(t, input.sentEmailTypes.get(t.id))) {
      result.supportsToSend.push({
        ...base,
        hasSupport: !!(t.supports_lms_course_id || t.supports_url || input.trainingsWithEditorSupport.has(t.id)),
      });
    }
    for (const p of participants) {
      const issues = participantIssues(t, p, input.formulas);
      if (issues.length > 0) result.participantIssues.push({ ...base, participantId: p.id, name: participantName(p), issues });
    }
  }
  return result;
}

// ── Lecture ──────────────────────────────────────────────────

// deno-lint-ignore no-explicit-any
type Db = any;

/** Lit toutes les lignes d'une requête, par pages : l'API plafonne chaque réponse à 1 000 lignes. */
// deno-lint-ignore no-explicit-any
export async function readAllRows<T = any>(page: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>): Promise<T[]> {
  const size = 1000;
  const rows: T[] = [];
  for (let from = 0; ; from += size) {
    const { data, error } = await page(from, from + size - 1);
    if (error) throw new Error(error.message);
    rows.push(...(data || []));
    if (!data || data.length < size) return rows;
  }
}

export const POST_TRAINING_PARTICIPANT_COLUMNS =
  "id, training_id, first_name, last_name, email, company, payment_mode, invoice_file_url, sold_price_ht, formula, formula_id, repositioned_to_training_id";

export async function fetchPostTrainingChecks(supabase: Db, today: string): Promise<PostTrainingChecks> {
  const trainings = await readAllRows<PostTrainingRow>((from, to) =>
    supabase
      .from("trainings")
      .select("id, training_name, client_name, start_date, end_date, assigned_to, format_formation, session_type, is_free, invoice_file_url, sold_price_ht, excluded_from_bpf_and_audit, supports_type, supports_url, supports_lms_course_id")
      .lt("start_date", today)
      .or("is_cancelled.is.null,is_cancelled.eq.false")
      .order("id")
      .range(from, to));

  const past = trainings.filter((t) => {
    const end = trainingEndDate(t);
    return isPastTraining(t, today) && !!end && end.slice(0, 10) >= POST_TRAINING_CHECKS_SINCE;
  });
  if (past.length === 0) return { supportsToSend: [], participantIssues: [] };
  const ids = past.map((t) => t.id);

  const participants: PostTrainingParticipant[] = [];
  const sentEmailTypes = new Map<string, Set<string>>();
  const trainingsWithEditorSupport = new Set<string>();
  const emailTypes = [...SUPPORT_EMAIL_TYPES, ...COURSE_ACCESS_EMAIL_TYPES];
  for (let i = 0; i < ids.length; i += 100) {
    const chunk = ids.slice(i, i + 100);
    participants.push(...await readAllRows<PostTrainingParticipant>((from, to) =>
      supabase.from("training_participants").select(POST_TRAINING_PARTICIPANT_COLUMNS).in("training_id", chunk).order("id").range(from, to)));
    const logs = await readAllRows<{ training_id: string; email_type: string }>((from, to) =>
      supabase.from("sent_emails_log").select("training_id, email_type").in("training_id", chunk).in("email_type", emailTypes).order("id").range(from, to));
    for (const log of logs) {
      const set = sentEmailTypes.get(log.training_id) || new Set<string>();
      set.add(log.email_type);
      sentEmailTypes.set(log.training_id, set);
    }
    const { data: supports, error: supportsError } = await supabase.from("training_supports").select("training_id").in("training_id", chunk);
    if (supportsError) throw new Error(supportsError.message);
    for (const s of supports || []) trainingsWithEditorSupport.add(s.training_id as string);
  }

  const formulaIds = [...new Set(participants.map((p) => p.formula_id).filter(Boolean) as string[])];
  const formulas = new Map<string, FormulaPrice>();
  for (let i = 0; i < formulaIds.length; i += 100) {
    const { data, error: formulaError } = await supabase.from("formation_formulas").select("id, name, prix").in("id", formulaIds.slice(i, i + 100));
    if (formulaError) throw new Error(formulaError.message);
    for (const f of data || []) formulas.set(f.id as string, f as FormulaPrice);
  }

  return buildPostTrainingChecks({ trainings: past, participants, sentEmailTypes, trainingsWithEditorSupport, formulas, today });
}
