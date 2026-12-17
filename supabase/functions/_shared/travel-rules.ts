/**
 * Règles des déplacements (formations, missions, événements en présentiel).
 * Module pur, partagé par l'interface, le récap quotidien, les rappels et le MCP.
 * Dates au format AAAA-MM-JJ ; horaires en heure locale Europe/Paris (AAAA-MM-JJTHH:mm).
 */

export type TravelEntityType = "mission" | "training" | "event";
export type TravelMode = "car" | "train" | "plane" | "transit";
export type TripStatus = "to_book" | "booked" | "to_modify" | "cancelled";

export const TRAVEL_MODES: TravelMode[] = ["car", "train", "plane", "transit"];
export const TRAVEL_MODE_LABELS: Record<TravelMode, string> = {
  car: "Voiture",
  train: "Train",
  plane: "Avion",
  transit: "Transports en commun / sur place",
};
export const TRIP_STATUS_LABELS: Record<TripStatus, string> = {
  to_book: "À réserver",
  booked: "Réservé",
  to_modify: "À modifier",
  cancelled: "Annulé",
};
export const EXPENSE_TYPES = ["train", "plane", "hotel", "taxi", "parking", "toll", "meal", "other"] as const;
export type ExpenseType = (typeof EXPENSE_TYPES)[number];
export const EXPENSE_TYPE_LABELS: Record<ExpenseType, string> = {
  train: "Train", plane: "Avion", hotel: "Hôtel", taxi: "Taxi", parking: "Parking", toll: "Péage", meal: "Repas", other: "Autre",
};

/** Alerte « mode de transport à choisir » : à partir de J-67. */
export const MODE_ALERT_DAYS = 67;
export const REVIEW_ALERT_TEXT = "billets à échanger, hôtel et taxi à revoir";

export interface TravelTrip {
  id: string;
  entity_type: TravelEntityType;
  entity_id: string;
  start_date: string;
  end_date: string;
  location: string | null;
  mode: TravelMode | null;
  status: TripStatus;
  no_travel: boolean;
  overnight: boolean;
  arrive_day_before: boolean;
  outbound_departure: string | null;
  outbound_arrival: string | null;
  return_departure: string | null;
  return_arrival: string | null;
  home_lead_minutes: number | null;
  kilometers: number | null;
  notes: string | null;
  review_reason: string | null;
  dossier_snapshot: { location?: string | null; days?: string[] } | null;
  expenses_closed: boolean;
  calendar_user_id?: string | null;
  gcal_outbound_event_id: string | null;
  gcal_return_event_id: string | null;
  gcal_taxi_event_id: string | null;
  gcal_sync_error: string | null;
  gcal_synced_at?: string | null;
}
export interface TravelItem {
  id: string;
  trip_id: string | null;
  item_key: string | null;
  label: string;
  is_done: boolean;
  due_date: string | null;
  notify_days_before?: number | null;
  legacy_field?: string | null;
}
export interface TravelExpense {
  id: string;
  trip_id: string;
  expense_type: ExpenseType;
  expense_date: string;
  amount: number;
  receipt_path: string | null;
  receipt_name?: string | null;
  rebillable: boolean;
  rebilled: boolean;
  notes?: string | null;
}
export interface TravelDossier {
  type: TravelEntityType;
  id: string;
  title: string;
  location: string | null;
  cancelled: boolean;
  /** Présentiel strict : seul cas où un déplacement est proposé et alerté. */
  presentiel: boolean;
  /** Jours en présentiel connus (planning de la formation, date de l'événement, début de la mission). */
  days: string[];
  assignedTo?: string | null;
  formalAddress?: boolean;
}

// ── Dates ────────────────────────────────────────────────────────────

const DAY_MS = 86400000;
const toMs = (d: string) => Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10));
export const addDays = (d: string, n: number) => new Date(toMs(d) + n * DAY_MS).toISOString().slice(0, 10);
export const diffDays = (from: string, to: string) => Math.round((toMs(to) - toMs(from)) / DAY_MS);

const localMs = (dt: string) => Date.UTC(+dt.slice(0, 4), +dt.slice(5, 7) - 1, +dt.slice(8, 10), +dt.slice(11, 13), +dt.slice(14, 16));
const fromLocalMs = (ms: number) => new Date(ms).toISOString().slice(0, 16);
/** Décale un horaire local de n minutes (arithmétique d'horloge murale). */
export const addMinutes = (dt: string, n: number) => fromLocalMs(localMs(dt) + n * 60000);
const hhmm = (dt: string) => `${dt.slice(11, 13)} h ${dt.slice(14, 16)}`.replace(" h 00", " h");

const MONTHS = ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."];
const dayLabel = (d: string) => `${d.slice(8, 10) === "01" ? "1er" : String(+d.slice(8, 10))} ${MONTHS[+d.slice(5, 7) - 1]}`;
export function tripDatesLabel(start: string, end: string): string {
  if (start === end) return `le ${dayLabel(start)} ${start.slice(0, 4)}`;
  const sameMonth = start.slice(0, 7) === end.slice(0, 7);
  return `du ${sameMonth ? (start.slice(8, 10) === "01" ? "1er" : String(+start.slice(8, 10))) : dayLabel(start)} au ${dayLabel(end)} ${end.slice(0, 4)}`;
}

/** Regroupe des jours en blocs de jours consécutifs : un déplacement proposé par bloc. */
export function consecutiveBlocks(days: string[]): Array<{ start: string; end: string; days: string[] }> {
  const sorted = [...new Set(days.map((d) => d.slice(0, 10)))].sort();
  const blocks: Array<{ start: string; end: string; days: string[] }> = [];
  for (const d of sorted) {
    const last = blocks[blocks.length - 1];
    if (last && diffDays(last.end, d) === 1) { last.end = d; last.days.push(d); }
    else blocks.push({ start: d, end: d, days: [d] });
  }
  return blocks;
}

// ── Checklist selon le mode ──────────────────────────────────────────

export interface PlannedItem { key: string; label: string; due_date: string }

/** Points à cocher pour un déplacement : selon le mode, plus la nuit sur place (indépendante du mode). */
export function checklistPlan(trip: Pick<TravelTrip, "mode" | "overnight" | "start_date" | "end_date" | "arrive_day_before" | "no_travel">): PlannedItem[] {
  if (!trip.mode || trip.no_travel) return [];
  const departureDay = trip.arrive_day_before ? addDays(trip.start_date, -1) : trip.start_date;
  const before = (n: number) => addDays(departureDay, -n);
  const items: PlannedItem[] = [];
  if (trip.mode === "car") {
    items.push({ key: "parking_requested", label: "Parking demandé", due_date: before(30) });
    items.push({ key: "parking_confirmed", label: "Parking confirmé", due_date: before(7) });
  } else if (trip.mode === "train") {
    items.push({ key: "tickets_booked", label: "Billets de train réservés", due_date: before(60) });
    items.push({ key: "taxi_out", label: "Taxi aller", due_date: before(1) });
    items.push({ key: "ride_return", label: "Uber retour", due_date: trip.end_date });
  } else if (trip.mode === "plane") {
    items.push({ key: "tickets_booked", label: "Billets d'avion réservés", due_date: before(60) });
    items.push({ key: "checked_bag", label: "Bagage en soute (matériel)", due_date: before(60) });
    items.push({ key: "taxi_out", label: "Taxi aller", due_date: before(1) });
    items.push({ key: "ride_return", label: "Taxi retour", due_date: trip.end_date });
  } else {
    items.push({ key: "itinerary_checked", label: "Itinéraire vérifié", due_date: before(2) });
    items.push({ key: "travel_light", label: "Partir le plus léger possible", due_date: before(1) });
  }
  if (trip.overnight || trip.arrive_day_before) {
    items.push({ key: "hotel_booked", label: "Hôtel réservé", due_date: before(60) });
    items.push({ key: "hotel_walkable", label: "Hôtel à distance de marche du lieu", due_date: before(60) });
  }
  return items;
}

/** Points génériques « train » et « hôtel » du dossier, remplacés par la checklist du déplacement. */
export function isGenericTravelItem(item: { trip_id?: string | null; legacy_field?: string | null }): boolean {
  return !item.trip_id && (item.legacy_field === "train_booked" || item.legacy_field === "hotel_booked");
}

/**
 * Aligne la checklist d'un déplacement sur son mode : retire les points non cochés qui ne
 * s'appliquent plus, conserve les points cochés, n'ajoute jamais un point déjà présent.
 * `dossierItems` : points du dossier, dont les génériques train/hôtel non cochés sont retirés.
 */
export function reconcileChecklist(
  tripItems: TravelItem[],
  plan: PlannedItem[],
  dossierItems: TravelItem[] = [],
): { toDelete: string[]; toInsert: PlannedItem[]; toUpdate: Array<{ id: string; label: string; due_date: string }> } {
  const wanted = new Map(plan.map((p) => [p.key, p]));
  const seen = new Set<string>();
  const toDelete: string[] = [];
  const toUpdate: Array<{ id: string; label: string; due_date: string }> = [];
  for (const item of tripItems) {
    const key = item.item_key ?? "";
    const duplicate = seen.has(key);
    const planned = wanted.get(key);
    if (item.is_done) { seen.add(key); continue; }
    if (!planned || duplicate) { toDelete.push(item.id); continue; }
    seen.add(key);
    if (item.label !== planned.label || item.due_date !== planned.due_date) toUpdate.push({ id: item.id, label: planned.label, due_date: planned.due_date });
  }
  // Un point coché en double d'un point non coché de même clé : on garde le coché.
  const doneKeys = new Set(tripItems.filter((i) => i.is_done).map((i) => i.item_key ?? ""));
  for (const item of tripItems) {
    if (!item.is_done && doneKeys.has(item.item_key ?? "") && !toDelete.includes(item.id)) toDelete.push(item.id);
  }
  const kept = new Set(tripItems.filter((i) => !toDelete.includes(i.id)).map((i) => i.item_key ?? ""));
  const toInsert = plan.filter((p) => !kept.has(p.key));
  if (plan.length > 0) {
    for (const item of dossierItems) if (isGenericTravelItem(item) && !item.is_done) toDelete.push(item.id);
  }
  return { toDelete, toInsert, toUpdate: toUpdate.filter((u) => !toDelete.includes(u.id)) };
}

const BOOKING_KEYS = new Set(["tickets_booked", "hotel_booked"]);

/** Statut déduit de la checklist ; « à modifier » et « annulé » ne changent que sur décision. */
export function deriveStatus(trip: Pick<TravelTrip, "status">, items: TravelItem[]): TripStatus {
  if (trip.status === "to_modify" || trip.status === "cancelled") return trip.status;
  return items.some((i) => BOOKING_KEYS.has(i.item_key ?? "") && !i.is_done) ? "to_book" : "booked";
}

// ── Google Agenda ────────────────────────────────────────────────────

/** Départ du domicile : 1 h avant le train, 3 h avant l'avion, modifiable par déplacement. */
export function homeLeadMinutes(trip: Pick<TravelTrip, "mode" | "home_lead_minutes">): number {
  if (trip.home_lead_minutes !== null && trip.home_lead_minutes !== undefined) return trip.home_lead_minutes;
  return trip.mode === "train" ? 60 : trip.mode === "plane" ? 180 : 0;
}
export function homeDeparture(trip: Pick<TravelTrip, "mode" | "home_lead_minutes" | "outbound_departure">): string | null {
  return trip.outbound_departure ? addMinutes(trip.outbound_departure.slice(0, 16), -homeLeadMinutes(trip)) : null;
}

/**
 * Rappel « Commander le taxi » : la veille à 18 h si le départ du domicile est avant midi,
 * sinon le jour même, 3 h avant ce départ.
 */
export function taxiReminderAt(homeDepartureAt: string): string {
  const at = homeDepartureAt.slice(0, 16);
  if (+at.slice(11, 13) < 12) return `${addDays(at.slice(0, 10), -1)}T18:00`;
  return addMinutes(at, -180);
}

export interface CalendarSlot { summary: string; start: string; end: string; description: string; location?: string; popup?: boolean }
export interface CalendarPlan { outbound: CalendarSlot | null; return: CalendarSlot | null; taxi: CalendarSlot | null }

/** Créneaux d'agenda voulus pour un déplacement. Tout à null : rien ne doit rester dans l'agenda. */
export function calendarPlan(trip: TravelTrip, dossierTitle = ""): CalendarPlan {
  if (!trip.mode || trip.no_travel || trip.status === "cancelled") return { outbound: null, return: null, taxi: null };
  const mode = TRAVEL_MODE_LABELS[trip.mode].split(" /")[0].toLowerCase();
  const place = trip.location?.trim() || dossierTitle || "déplacement";
  const about = [dossierTitle, trip.notes?.trim()].filter(Boolean).join("\n");
  const location = trip.location?.trim() || undefined;

  let outbound: CalendarSlot;
  if (trip.outbound_departure) {
    const dep = trip.outbound_departure.slice(0, 16);
    const lead = homeLeadMinutes(trip);
    outbound = {
      summary: `Aller en ${mode} : ${place}`,
      start: addMinutes(dep, -lead),
      end: trip.outbound_arrival ? trip.outbound_arrival.slice(0, 16) : addMinutes(dep, 120),
      description: [lead > 0 ? `Départ du domicile à ${hhmm(addMinutes(dep, -lead))}, départ à ${hhmm(dep)}.` : `Départ à ${hhmm(dep)}.`, about].filter(Boolean).join("\n"),
      location,
    };
  } else {
    const day = trip.arrive_day_before ? addDays(trip.start_date, -1) : trip.start_date;
    outbound = {
      summary: `[Option] Aller en ${mode} : ${place}`,
      start: `${day}T${trip.arrive_day_before ? "17:00" : "06:00"}`,
      end: `${day}T${trip.arrive_day_before ? "20:00" : "09:00"}`,
      description: ["Créneau provisoire : horaires à préciser.", about].filter(Boolean).join("\n"),
      location,
    };
  }

  let back: CalendarSlot;
  if (trip.return_departure) {
    const dep = trip.return_departure.slice(0, 16);
    back = {
      summary: `Retour en ${mode} : ${place}`,
      start: dep,
      end: trip.return_arrival ? trip.return_arrival.slice(0, 16) : addMinutes(dep, 120),
      description: [`Départ à ${hhmm(dep)}.`, about].filter(Boolean).join("\n"),
      location,
    };
  } else {
    back = {
      summary: `[Option] Retour en ${mode} : ${place}`,
      start: `${trip.end_date}T17:30`,
      end: `${trip.end_date}T20:30`,
      description: ["Créneau provisoire : horaires à préciser.", about].filter(Boolean).join("\n"),
      location,
    };
  }

  let taxi: CalendarSlot | null = null;
  const home = homeDeparture(trip);
  if (home && (trip.mode === "train" || trip.mode === "plane")) {
    const at = taxiReminderAt(home);
    taxi = {
      summary: "Commander le taxi",
      start: at,
      end: addMinutes(at, 15),
      description: [`Départ du domicile le ${dayLabel(home.slice(0, 10))} à ${hhmm(home)} (${place}).`, about].filter(Boolean).join("\n"),
      popup: true,
    };
  }
  return { outbound, return: back, taxi };
}

export interface CalendarApi {
  create(slot: CalendarSlot): Promise<string>;
  /** Renvoie l'identifiant à conserver (un nouveau si le créneau avait disparu de l'agenda). */
  update(eventId: string, slot: CalendarSlot): Promise<string>;
  remove(eventId: string): Promise<void>;
}
export type CalendarIds = Pick<TravelTrip, "gcal_outbound_event_id" | "gcal_return_event_id" | "gcal_taxi_event_id">;

/**
 * Applique le plan à l'agenda en réutilisant les identifiants déjà connus : un créneau existant
 * est mis à jour, jamais recréé. En cas d'échec, les identifiants déjà obtenus sont renvoyés
 * pour qu'une relance ne crée pas de doublon.
 */
export async function applyCalendarPlan(plan: CalendarPlan, ids: CalendarIds, api: CalendarApi): Promise<{ ids: CalendarIds; error: string | null }> {
  const next: CalendarIds = { ...ids };
  const pairs: Array<[keyof CalendarIds, CalendarSlot | null]> = [
    ["gcal_outbound_event_id", plan.outbound], ["gcal_return_event_id", plan.return], ["gcal_taxi_event_id", plan.taxi],
  ];
  try {
    for (const [field, slot] of pairs) {
      const current = next[field];
      if (slot && current) next[field] = await api.update(current, slot);
      else if (slot) next[field] = await api.create(slot);
      else if (current) { await api.remove(current); next[field] = null; }
    }
    return { ids: next, error: null };
  } catch (e) {
    return { ids: next, error: e instanceof Error ? e.message : "Google Agenda indisponible" };
  }
}

// ── Changement ou annulation du dossier ──────────────────────────────

const norm = (s: string | null | undefined) => (s ?? "").trim().toLowerCase().replace(/\s+/g, " ");

export function dossierSnapshot(dossier: TravelDossier, trip: Pick<TravelTrip, "start_date" | "end_date">): { location: string | null; days: string[] } {
  const days = dossier.type === "mission" ? [] : dossier.days.filter((d) => d >= trip.start_date && d <= trip.end_date);
  return { location: dossier.location ?? null, days };
}

/** Motif pour lequel un déplacement doit être revu, ou null si le dossier n'a pas bougé. */
export function tripReviewReason(trip: TravelTrip, dossier: TravelDossier, today: string): string | null {
  if (trip.no_travel || trip.status === "cancelled" || trip.end_date < today) return null;
  if (dossier.cancelled) return "dossier annulé";
  const snap = trip.dossier_snapshot ?? {};
  const reasons: string[] = [];
  if (snap.location !== undefined && norm(snap.location) !== norm(dossier.location)) reasons.push("lieu modifié");
  const days = snap.days ?? [];
  if (days.length > 0 && dossier.type !== "mission") {
    const same = consecutiveBlocks(dossier.days).some((b) => b.days.length === days.length && b.days.every((d, i) => d === days[i]));
    if (!same) reasons.push("dates modifiées");
  }
  return reasons.length ? reasons.join(", ") : null;
}

// ── Alertes quotidiennes ─────────────────────────────────────────────

export function expenseTotals(expenses: Array<Pick<TravelExpense, "amount" | "rebillable" | "rebilled">>): { total: number; rebillable: number; rebilled: number } {
  const sum = (list: typeof expenses) => Math.round(list.reduce((s, e) => s + Number(e.amount || 0), 0) * 100) / 100;
  return { total: sum(expenses), rebillable: sum(expenses.filter((e) => e.rebillable)), rebilled: sum(expenses.filter((e) => e.rebillable && e.rebilled)) };
}

/** Justificatifs attendus une fois le déplacement terminé. */
export function missingReceipts(trip: TravelTrip, items: TravelItem[], expenses: TravelExpense[]): string[] {
  const expected: ExpenseType[] = [];
  if (trip.mode === "train") expected.push("train");
  if (trip.mode === "plane") expected.push("plane");
  if (trip.overnight || trip.arrive_day_before) expected.push("hotel");
  if (items.some((i) => (i.item_key === "taxi_out" || i.item_key === "ride_return") && i.is_done)) expected.push("taxi");
  return expected
    .filter((t) => !expenses.some((e) => e.expense_type === t && e.receipt_path))
    .map((t) => EXPENSE_TYPE_LABELS[t].toLowerCase());
}

/** Une seule ligne d'alerte par déplacement, ou null si tout est réglé. */
export function tripAlert(trip: TravelTrip, items: TravelItem[], expenses: TravelExpense[], today: string): string | null {
  if (trip.no_travel || trip.status === "cancelled") return null;
  if (trip.status === "to_modify") return `à modifier (${trip.review_reason || "dossier modifié"}) : ${REVIEW_ALERT_TEXT}`;
  if (trip.end_date < today) {
    if (!trip.mode || trip.expenses_closed) return null;
    const parts: string[] = [];
    const receipts = missingReceipts(trip, items, expenses);
    if (receipts.length) parts.push(`justificatif manquant : ${receipts.join(", ")}`);
    if (trip.mode === "car" && (trip.kilometers === null || trip.kilometers === undefined)) parts.push("kilomètres à saisir");
    return parts.length ? `terminé, ${parts.join(" ; ")}` : null;
  }
  const daysToStart = diffDays(today, trip.start_date);
  if (!trip.mode) return daysToStart <= MODE_ALERT_DAYS ? "mode de transport à choisir (ou « pas de déplacement »)" : null;

  const parts: string[] = [];
  const pending = items.filter((i) => !i.is_done && i.due_date && today >= addDays(i.due_date, -(i.notify_days_before ?? 0)));
  for (const item of pending) {
    if (item.item_key === "parking_confirmed") parts.push("parking non confirmé : relancer");
    else if (item.item_key !== "parking_requested" || !pending.some((p) => p.item_key === "parking_confirmed")) parts.push(`${item.label.toLowerCase()} : à faire`);
  }
  const ticketsDone = items.some((i) => i.item_key === "tickets_booked" && i.is_done);
  const timesMissing = !trip.outbound_departure || !trip.return_departure;
  const timesDue = trip.mode === "train" || trip.mode === "plane" ? ticketsDone || daysToStart <= 14 : daysToStart <= 7;
  if (timesMissing && timesDue && trip.mode !== "transit") parts.push("horaires à saisir");
  if (trip.gcal_sync_error) parts.push("agenda non mis à jour");
  return parts.length ? parts.join(" ; ") : null;
}

/** Blocs en présentiel à venir pour lesquels aucun déplacement n'est paramétré (alerte dès J-67). */
export function dossierGaps(dossier: TravelDossier, trips: TravelTrip[], today: string): Array<{ start: string; end: string }> {
  if (!dossier.presentiel || dossier.cancelled) return [];
  const blocks = dossier.type === "mission"
    ? (trips.length === 0 ? dossier.days.map((d) => ({ start: d, end: d })) : [])
    : consecutiveBlocks(dossier.days).map(({ start, end }) => ({ start, end }));
  return blocks.filter((b) =>
    b.end >= today && diffDays(today, b.start) <= MODE_ALERT_DAYS &&
    !trips.some((t) => t.start_date <= b.end && t.end_date >= b.start));
}

// ── Parking ──────────────────────────────────────────────────────────

/** Paragraphe de demande de parking, ajouté à l'email logistique ou copié à la main. */
export function parkingParagraph(opts: { formal: boolean; start: string; end: string }): string {
  const dates = tripDatesLabel(opts.start, opts.end);
  return opts.formal
    ? `Je viendrai en voiture ${dates}. Pourriez-vous me réserver une place de parking sur site, ou m'indiquer où stationner à proximité, ainsi que les modalités d'accès (entrée, badge ou code, horaires) ? Merci d'avance.`
    : `Je viendrai en voiture ${dates}. Peux-tu me réserver une place de parking sur site, ou m'indiquer où stationner à proximité, ainsi que les modalités d'accès (entrée, badge ou code, horaires) ? Merci d'avance.`;
}
export function parkingRequestText(opts: { formal: boolean; start: string; end: string; location?: string | null; firstName?: string | null }): string {
  const hello = opts.firstName ? `Bonjour ${opts.firstName},` : "Bonjour,";
  const place = opts.location?.trim() ? `\n\nLieu : ${opts.location.trim()}` : "";
  return `${hello}\n\n${parkingParagraph(opts)}${place}`;
}

/**
 * Email logistique d'une formation : ajoute la demande de parking quand un déplacement en voiture
 * est prévu. Sans voiture, le texte est rendu tel quel.
 */
export function logisticsEmailWithParking(
  text: string,
  trips: Array<Pick<TravelTrip, "mode" | "status" | "no_travel" | "start_date" | "end_date">>,
  formal: boolean,
  today: string,
): { text: string; carTrips: number } {
  const cars = trips.filter((t) => t.mode === "car" && !t.no_travel && t.status !== "cancelled" && t.end_date >= today);
  if (!cars.length) return { text, carTrips: 0 };
  const paragraphs = cars.map((t) => parkingParagraph({ formal, start: t.start_date, end: t.end_date }));
  return { text: `${text.trimEnd()}\n\n${paragraphs.join("\n\n")}`, carTrips: cars.length };
}

/** Modèle de checklist d'un nouveau dossier : plus de « Train réservé » ni « Hôtel réservé » d'office. */
export function withoutTravelBookingTemplate<T extends { legacy_field?: string | null }>(items: T[]): T[] {
  return items.filter((i) => i.legacy_field !== "train_booked" && i.legacy_field !== "hotel_booked");
}
