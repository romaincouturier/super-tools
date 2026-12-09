export interface TenderSourceHealth {
  source: string;
  lastImport: string | null;
  workingDays: number | null;
  /** Sources reçues par mail : alertes arrivées depuis le dernier avis importé. */
  mail?: { received: number; unprocessed: number };
}

/** Alertes mail d'une source : expéditeur et objet des mails qui portent des avis. */
const MAIL_SOURCES: Record<string, { from: string; subject: string }> = {
  marches: { from: "%@aws-france.com", subject: "%alerte%" },
  place: { from: "%@marches-publics.gouv.fr", subject: "%nouvelles consultations%" },
};

export function workingDaysSince(value: string, now = new Date()): number {
  const parisDay = (date: Date) => new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Paris", year: "numeric", month: "2-digit", day: "2-digit",
  }).format(date);
  const start = new Date(`${parisDay(new Date(value))}T12:00:00Z`);
  const end = parisDay(now);
  let count = 0;
  while (start.toISOString().slice(0, 10) < end) {
    start.setUTCDate(start.getUTCDate() + 1);
    const day = start.getUTCDay();
    if (day !== 0 && day !== 6) count++;
  }
  return count;
}

export function isTenderSourceStale(lastImport: string | null, now = new Date()): boolean {
  return lastImport === null || workingDaysSince(lastImport, now) > 3;
}

// deno-lint-ignore no-explicit-any
export async function fetchTenderSourceHealth(supabase: any, now = new Date()): Promise<TenderSourceHealth[]> {
  const { data: place } = await supabase.from("tender_opportunities")
    .select("id").eq("source", "place").limit(1);
  const sources = ["ted", "boamp", "marches", ...(place?.length ? ["place"] : [])];
  const states = await Promise.all(sources.map(async (source) => {
    const { data, error } = await supabase.from("tender_opportunities")
      .select("created_at").eq("source", source)
      // Un avis écarté par le filtre n'est pas un avis importé : la source
      // reste signalée tant que rien n'est retenu.
      .neq("status", "filtered_out")
      .order("created_at", { ascending: false }).limit(1).maybeSingle();
    if (error) throw new Error(`Santé AO ${source}: ${error.message}`);
    const lastImport = data?.created_at ?? null;
    const state: TenderSourceHealth = { source, lastImport, workingDays: lastImport ? workingDaysSince(lastImport, now) : null };
    const mailSource = MAIL_SOURCES[source];
    if (mailSource && isTenderSourceStale(lastImport, now)) {
      const since = lastImport ?? new Date(now.getTime() - 30 * 86_400_000).toISOString();
      const alerts = () => supabase.from("inbound_emails").select("id", { count: "exact", head: true })
        .ilike("from_email", mailSource.from).ilike("subject", mailSource.subject).gt("received_at", since);
      const [received, unprocessed] = await Promise.all([alerts(), alerts().eq("status", "received")]);
      if (received.error || unprocessed.error) {
        throw new Error(`Santé AO ${source}: ${(received.error ?? unprocessed.error).message}`);
      }
      state.mail = { received: received.count ?? 0, unprocessed: unprocessed.count ?? 0 };
    }
    return state;
  }));
  return states.filter((state) => isTenderSourceStale(state.lastImport, now));
}

export function tenderHealthLabel(state: TenderSourceHealth): string {
  const source = state.source === "marches" ? "AWS" : state.source.toUpperCase();
  const since = state.workingDays === null ? "à ce jour" : `depuis ${state.workingDays} jours ouvrés`;
  const plural = (n: number, one: string, many: string) => `${n} ${n > 1 ? many : one}`;
  if (!state.mail) return `Veille AO : aucun avis ${source} importé ${since}`;
  // Trois pannes différentes : rien n'arrive, rien n'est lu, ou rien n'est retenu.
  if (state.mail.received === 0) return `Veille AO : aucun mail ${source} reçu ${since}`;
  if (state.mail.unprocessed > 0) {
    return `Veille AO : ${plural(state.mail.unprocessed, `mail ${source} reçu mais non traité`, `mails ${source} reçus mais non traités`)} ${since}`;
  }
  return `Veille AO : ${plural(state.mail.received, `mail ${source} traité`, `mails ${source} traités`)}, aucun avis retenu ${since}`;
}