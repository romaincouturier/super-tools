/**
 * Déplacements : lectures et écritures partagées par l'interface (fonction travel-trips),
 * le récap quotidien, les rappels de réservation et les outils de l'assistant.
 * Les règles sont dans travel-rules.ts ; ce module ne fait que les appliquer à la base.
 */
import {
  addDays, applyCalendarPlan, calendarPlan, checklistPlan, deriveStatus, dossierGaps, dossierSnapshot,
  expenseTotals, parkingRequestText, reconcileChecklist, tripAlert, tripDatesLabel, tripReviewReason,
  consecutiveBlocks, EXPENSE_TYPES, TRAVEL_MODES, TRAVEL_MODE_LABELS, MODE_ALERT_DAYS,
  type CalendarApi, type TravelDossier, type TravelEntityType, type TravelExpense, type TravelItem, type TravelTrip,
} from "./travel-rules.ts";

// deno-lint-ignore no-explicit-any
type Db = any;
export interface Actor { userId: string | null; email?: string | null; source: "interface" | "mcp" | "systeme" }
export type CalendarProvider = (db: Db, userId: string | null) => Promise<CalendarApi>;
export interface TravelDeps { calendar: CalendarProvider; today?: string }

export class TravelError extends Error {}
const must = <T>(res: { data: T; error: { message: string } | null }): T => {
  if (res.error) throw new Error(res.error.message);
  return res.data;
};
export const parisToday = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Paris" }).format(new Date());
const REMOTE = "à distance";
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const DATETIME_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?$/;
const ENTITY_TYPES: TravelEntityType[] = ["mission", "training", "event"];
export const TRAVEL_PATHS: Record<TravelEntityType, string> = { mission: "missions", training: "formations", event: "events" };

// ── Dossiers ─────────────────────────────────────────────────────────

function expandRange(start: string | null, end: string | null): string[] {
  if (!start) return [];
  const days: string[] = [];
  const last = end && end >= start ? end : start;
  for (let d = start.slice(0, 10); d <= last.slice(0, 10) && days.length < 60; d = addDays(d, 1)) days.push(d);
  return days;
}

// deno-lint-ignore no-explicit-any
function trainingDossier(t: any, scheduleDays: string[], defaultTrainerIds: Set<string>): TravelDossier {
  const onSite = t.session_format ? t.session_format === "presentiel" : (t.format_formation !== "e_learning" && t.format_formation !== "classe_virtuelle");
  // Les déplacements suivis sont ceux du formateur par défaut : une session animée par un autre formateur n'est pas alertée.
  const ownTrip = !t.trainer_id || defaultTrainerIds.has(t.trainer_id);
  return {
    type: "training", id: t.id, title: t.training_name || "Formation", location: t.location ?? null,
    cancelled: t.is_cancelled === true, presentiel: onSite && ownTrip,
    days: scheduleDays.length ? scheduleDays : expandRange(t.start_date, t.end_date),
    assignedTo: t.assigned_to ?? null, formalAddress: t.sponsor_formal_address !== false,
  };
}
// deno-lint-ignore no-explicit-any
function missionDossier(m: any): TravelDossier {
  const location = (m.location ?? "").trim();
  return {
    type: "mission", id: m.id, title: [m.client_name, m.title].filter(Boolean).join(" · ") || "Mission", location: m.location ?? null,
    cancelled: m.status === "cancelled",
    presentiel: !!location && location.toLowerCase() !== REMOTE && m.status !== "completed" && m.archived !== true,
    days: m.start_date ? [m.start_date] : [], assignedTo: m.assigned_to ?? null, formalAddress: m.formal_address === true,
  };
}
// deno-lint-ignore no-explicit-any
function eventDossier(e: any): TravelDossier {
  return {
    type: "event", id: e.id, title: e.title || "Événement", location: e.location ?? null,
    cancelled: e.status === "cancelled", presentiel: e.location_type === "physical",
    days: e.event_date ? [e.event_date] : [], assignedTo: e.assigned_to ?? null, formalAddress: false,
  };
}

const TRAINING_COLS = "id, training_name, location, is_cancelled, session_format, format_formation, start_date, end_date, assigned_to, trainer_id, sponsor_formal_address";
const MISSION_COLS = "id, title, client_name, location, status, archived, start_date, assigned_to, formal_address";
const EVENT_COLS = "id, title, location, location_type, status, event_date, assigned_to";

/** Charge les dossiers demandés, plus (option) tous les dossiers à venir dans la fenêtre d'alerte. */
export async function loadDossiers(
  db: Db,
  refs: Array<{ type: TravelEntityType; id: string }>,
  upcoming?: { today: string },
): Promise<Map<string, TravelDossier>> {
  const out = new Map<string, TravelDossier>();
  const ids = (type: TravelEntityType) => [...new Set(refs.filter((r) => r.type === type).map((r) => r.id))];
  const horizon = upcoming ? addDays(upcoming.today, MODE_ALERT_DAYS) : null;

  // deno-lint-ignore no-explicit-any
  const trainings: any[] = [];
  if (ids("training").length) trainings.push(...(must(await db.from("trainings").select(TRAINING_COLS).in("id", ids("training"))) ?? []));
  if (upcoming) {
    const rows = must(await db.from("trainings").select(TRAINING_COLS)
      .or(`end_date.gte.${upcoming.today},and(end_date.is.null,start_date.gte.${upcoming.today})`)
      .lte("start_date", horizon).or("is_cancelled.is.null,is_cancelled.eq.false")) ?? [];
    for (const r of rows) if (!trainings.some((t) => t.id === r.id)) trainings.push(r);
  }
  if (trainings.length) {
    const tIds = trainings.map((t) => t.id);
    const schedules = must(await db.from("training_schedules").select("training_id, day_date").in("training_id", tIds).order("day_date", { ascending: true }).limit(5000)) ?? [];
    const defaults = must(await db.from("trainers").select("id").eq("is_default", true)) ?? [];
    // deno-lint-ignore no-explicit-any
    const defaultIds = new Set<string>(defaults.map((d: any) => d.id));
    for (const t of trainings) {
      // deno-lint-ignore no-explicit-any
      const days = schedules.filter((s: any) => s.training_id === t.id).map((s: any) => String(s.day_date).slice(0, 10));
      out.set(`training:${t.id}`, trainingDossier(t, days, defaultIds));
    }
  }

  // deno-lint-ignore no-explicit-any
  const missions: any[] = [];
  if (ids("mission").length) missions.push(...(must(await db.from("missions").select(MISSION_COLS).in("id", ids("mission"))) ?? []));
  if (upcoming) {
    const rows = must(await db.from("missions").select(MISSION_COLS).not("location", "is", null)
      .gte("start_date", upcoming.today).lte("start_date", horizon).in("status", ["not_started", "in_progress"])) ?? [];
    for (const r of rows) if (!missions.some((m) => m.id === r.id)) missions.push(r);
  }
  for (const m of missions) out.set(`mission:${m.id}`, missionDossier(m));

  // deno-lint-ignore no-explicit-any
  const events: any[] = [];
  if (ids("event").length) events.push(...(must(await db.from("events").select(EVENT_COLS).in("id", ids("event"))) ?? []));
  if (upcoming) {
    const rows = must(await db.from("events").select(EVENT_COLS).eq("location_type", "physical").eq("status", "active")
      .gte("event_date", upcoming.today).lte("event_date", horizon)) ?? [];
    for (const r of rows) if (!events.some((e) => e.id === r.id)) events.push(r);
  }
  for (const e of events) out.set(`event:${e.id}`, eventDossier(e));
  return out;
}

async function requireDossier(db: Db, type: TravelEntityType, id: string): Promise<TravelDossier> {
  const dossier = (await loadDossiers(db, [{ type, id }])).get(`${type}:${id}`);
  if (!dossier) throw new TravelError("Dossier introuvable.");
  return dossier;
}

// ── Lectures ─────────────────────────────────────────────────────────

const ITEM_COLS = "id, entity_type, entity_id, trip_id, item_key, label, is_done, due_date, notify_days_before, legacy_field, position";

async function tripItems(db: Db, tripIds: string[]): Promise<TravelItem[]> {
  if (!tripIds.length) return [];
  return must(await db.from("logistics_checklist_items").select(ITEM_COLS).in("trip_id", tripIds).order("position", { ascending: true }).limit(5000)) ?? [];
}
async function tripExpenses(db: Db, tripIds: string[]): Promise<TravelExpense[]> {
  if (!tripIds.length) return [];
  return must(await db.from("travel_expenses").select("*").in("trip_id", tripIds).order("expense_date", { ascending: true }).limit(5000)) ?? [];
}
async function getTrip(db: Db, tripId: string): Promise<TravelTrip> {
  const trip = must(await db.from("travel_trips").select("*").eq("id", tripId).maybeSingle());
  if (!trip) throw new TravelError("Déplacement introuvable.");
  return trip as TravelTrip;
}

async function log(db: Db, actor: Actor, action: string, trip: Pick<TravelTrip, "id" | "entity_type" | "entity_id">, details: Record<string, unknown> = {}) {
  const { error } = await db.from("activity_logs").insert({
    action_type: action, recipient_email: actor.email || "interne", user_id: actor.userId,
    details: { trip_id: trip.id, entity_type: trip.entity_type, entity_id: trip.entity_id, source: actor.source, ...details },
  });
  if (error) console.error("[travel-trips] journal:", error.message);
}

/** Marque « à modifier » les déplacements dont le dossier a changé de date, de lieu, ou a été annulé. */
async function flagReviews(db: Db, trips: TravelTrip[], dossiers: Map<string, TravelDossier>, today: string): Promise<void> {
  for (const trip of trips) {
    const dossier = dossiers.get(`${trip.entity_type}:${trip.entity_id}`);
    if (!dossier) continue;
    const reason = tripReviewReason(trip, dossier, today);
    if (!reason || (trip.status === "to_modify" && trip.review_reason === reason)) continue;
    const { error } = await db.from("travel_trips").update({ status: "to_modify", review_reason: reason }).eq("id", trip.id);
    if (error) { console.error("[travel-trips] revue:", error.message); continue; }
    if (trip.status !== "to_modify") await log(db, { userId: null, source: "systeme" }, "travel_trip_to_modify", trip, { reason });
    trip.status = "to_modify";
    trip.review_reason = reason;
  }
}

export interface TripView extends TravelTrip {
  items: TravelItem[];
  expenses: TravelExpense[];
  totals: ReturnType<typeof expenseTotals>;
  alert: string | null;
  parking_text: string | null;
}
function tripView(trip: TravelTrip, items: TravelItem[], expenses: TravelExpense[], dossier: TravelDossier | undefined, today: string): TripView {
  const mine = items.filter((i) => i.trip_id === trip.id);
  const costs = expenses.filter((e) => e.trip_id === trip.id);
  return {
    ...trip, items: mine, expenses: costs, totals: expenseTotals(costs), alert: tripAlert(trip, mine, costs, today),
    parking_text: trip.mode === "car" && !trip.no_travel
      ? parkingRequestText({ formal: dossier?.formalAddress !== false, start: trip.start_date, end: trip.end_date, location: trip.location })
      : null,
  };
}

/** Tout ce que l'écran d'un dossier affiche : déplacements, blocs proposés, totaux. */
export async function getDossierTravel(db: Db, type: TravelEntityType, id: string, today = parisToday()) {
  const dossier = await requireDossier(db, type, id);
  const trips: TravelTrip[] = must(await db.from("travel_trips").select("*").eq("entity_type", type).eq("entity_id", id).order("start_date", { ascending: true })) ?? [];
  await flagReviews(db, trips, new Map([[`${type}:${id}`, dossier]]), today);
  const tripIds = trips.map((t) => t.id);
  const [items, expenses] = await Promise.all([tripItems(db, tripIds), tripExpenses(db, tripIds)]);
  const proposals = dossier.presentiel && !dossier.cancelled && type !== "mission"
    ? consecutiveBlocks(dossier.days).filter((b) => b.end >= today && !trips.some((t) => t.start_date <= b.end && t.end_date >= b.start)).map(({ start, end }) => ({ start, end }))
    : [];
  return {
    dossier,
    trips: trips.map((t) => tripView(t, items, expenses, dossier, today)),
    proposals,
    totals: expenseTotals(expenses),
  };
}

// ── Checklist et agenda ──────────────────────────────────────────────

async function syncChecklist(db: Db, trip: TravelTrip): Promise<TravelItem[]> {
  const existing = await tripItems(db, [trip.id]);
  const dossierItems: TravelItem[] = must(await db.from("logistics_checklist_items").select(ITEM_COLS)
    .eq("entity_type", trip.entity_type).eq("entity_id", trip.entity_id).is("trip_id", null)) ?? [];
  const active = trip.status !== "cancelled" && !trip.no_travel;
  const { toDelete, toInsert, toUpdate } = reconcileChecklist(existing, active ? checklistPlan(trip) : [], active ? dossierItems : []);
  if (toDelete.length) must(await db.from("logistics_checklist_items").delete().in("id", toDelete));
  for (const u of toUpdate) must(await db.from("logistics_checklist_items").update({ label: u.label, due_date: u.due_date }).eq("id", u.id));
  if (toInsert.length) {
    // Pas de legacy_field : cocher un trajet ne doit pas cocher « train réservé » pour tout le dossier.
    must(await db.from("logistics_checklist_items").insert(toInsert.map((p, idx) => ({
      entity_type: trip.entity_type, entity_id: trip.entity_id, trip_id: trip.id, item_key: p.key,
      label: p.label, due_date: p.due_date, notify_days_before: 0, position: 100 + existing.length + idx, is_done: false,
    }))));
  }
  return await tripItems(db, [trip.id]);
}

export interface CalendarResult { ok: boolean; error: string | null }

/** Met l'agenda en accord avec le déplacement. Un échec est enregistré, jamais bloquant. */
export async function syncTripCalendar(db: Db, deps: TravelDeps, trip: TravelTrip, dossierTitle: string, actor: Actor): Promise<CalendarResult> {
  // Un déplacement « à modifier » n'est corrigé dans l'agenda qu'après validation.
  if (trip.status === "to_modify") return { ok: true, error: null };
  const plan = calendarPlan(trip, dossierTitle);
  const hasIds = !!(trip.gcal_outbound_event_id || trip.gcal_return_event_id || trip.gcal_taxi_event_id);
  if (!plan.outbound && !plan.return && !plan.taxi && !hasIds) return { ok: true, error: null };
  const userId = trip.calendar_user_id || actor.userId;
  let patch: Record<string, unknown>;
  try {
    const api = await deps.calendar(db, userId);
    const { ids, error } = await applyCalendarPlan(plan, trip, api);
    patch = { ...ids, gcal_sync_error: error, calendar_user_id: userId, ...(error ? {} : { gcal_synced_at: new Date().toISOString() }) };
  } catch (e) {
    patch = { gcal_sync_error: e instanceof Error ? e.message : "Google Agenda indisponible" };
  }
  const { error: saveError } = await db.from("travel_trips").update(patch).eq("id", trip.id);
  if (saveError) console.error("[travel-trips] agenda:", saveError.message);
  Object.assign(trip, patch);
  return { ok: !patch.gcal_sync_error, error: (patch.gcal_sync_error as string | null) ?? null };
}

// ── Écritures ────────────────────────────────────────────────────────

export interface TripInput {
  id?: string;
  entity_type?: TravelEntityType;
  entity_id?: string;
  start_date?: string;
  end_date?: string;
  location?: string | null;
  mode?: string | null;
  overnight?: boolean;
  arrive_day_before?: boolean;
  outbound_departure?: string | null;
  outbound_arrival?: string | null;
  return_departure?: string | null;
  return_arrival?: string | null;
  home_lead_minutes?: number | null;
  kilometers?: number | null;
  notes?: string | null;
  no_travel?: boolean;
  expenses_closed?: boolean;
}

function tripPatch(input: TripInput): Record<string, unknown> {
  const patch: Record<string, unknown> = {};
  const has = (k: keyof TripInput) => input[k] !== undefined;
  for (const k of ["start_date", "end_date"] as const) {
    if (!has(k)) continue;
    if (!DATE_RE.test(String(input[k]))) throw new TravelError("Date invalide (format attendu : AAAA-MM-JJ).");
    patch[k] = input[k];
  }
  if (has("mode")) {
    if (input.mode !== null && !TRAVEL_MODES.includes(input.mode as never)) throw new TravelError(`Mode inconnu. Valeurs : ${TRAVEL_MODES.join(", ")}.`);
    patch.mode = input.mode;
  }
  for (const k of ["outbound_departure", "outbound_arrival", "return_departure", "return_arrival"] as const) {
    if (!has(k)) continue;
    const v = input[k] ? String(input[k]).slice(0, 16) : null;
    if (v && !DATETIME_RE.test(v)) throw new TravelError("Horaire invalide (format attendu : AAAA-MM-JJTHH:mm, heure de Paris).");
    patch[k] = v;
  }
  for (const k of ["overnight", "arrive_day_before", "no_travel", "expenses_closed"] as const) if (has(k)) patch[k] = input[k] === true;
  if (has("home_lead_minutes")) {
    const v = input.home_lead_minutes;
    if (v !== null && (!Number.isInteger(v) || (v as number) < 0 || (v as number) > 720)) throw new TravelError("Délai de départ du domicile invalide (0 à 720 minutes).");
    patch.home_lead_minutes = v;
  }
  if (has("kilometers")) {
    const v = input.kilometers;
    if (v !== null && (!Number.isFinite(v) || (v as number) < 0)) throw new TravelError("Kilomètres invalides.");
    patch.kilometers = v;
  }
  for (const k of ["location", "notes"] as const) if (has(k)) patch[k] = input[k] ? String(input[k]).trim().slice(0, 2000) || null : null;
  return patch;
}

function checkTimes(trip: TravelTrip) {
  if (trip.end_date < trip.start_date) throw new TravelError("La date de fin précède la date de début.");
  if (trip.outbound_departure && trip.outbound_arrival && trip.outbound_arrival < trip.outbound_departure) throw new TravelError("L'arrivée de l'aller précède son départ.");
  if (trip.return_departure && trip.return_arrival && trip.return_arrival < trip.return_departure) throw new TravelError("L'arrivée du retour précède son départ.");
  if (trip.outbound_departure && trip.return_departure && trip.return_departure < trip.outbound_departure) throw new TravelError("Le retour précède l'aller.");
}

async function finishSave(db: Db, deps: TravelDeps, actor: Actor, trip: TravelTrip, dossier: TravelDossier) {
  const items = await syncChecklist(db, trip);
  const status = deriveStatus(trip, items);
  if (status !== trip.status) {
    must(await db.from("travel_trips").update({ status }).eq("id", trip.id));
    trip.status = status;
  }
  const calendar = await syncTripCalendar(db, deps, trip, dossier.title, actor);
  const expenses = await tripExpenses(db, [trip.id]);
  return { trip: tripView(trip, items, expenses, dossier, deps.today ?? parisToday()), calendar };
}

/** Crée ou modifie un déplacement : mêmes effets depuis l'interface et depuis l'assistant. */
export async function saveTrip(db: Db, deps: TravelDeps, actor: Actor, input: TripInput) {
  const patch = tripPatch(input);
  let trip: TravelTrip;
  let dossier: TravelDossier;
  if (input.id) {
    const before = await getTrip(db, input.id);
    dossier = await requireDossier(db, before.entity_type, before.entity_id);
    if (before.status === "cancelled" && patch.no_travel === undefined) throw new TravelError("Ce déplacement est annulé : créez-en un nouveau.");
    checkTimes({ ...before, ...patch } as TravelTrip);
    if (patch.no_travel === false && before.no_travel) patch.status = "to_book";
    trip = Object.keys(patch).length ? must(await db.from("travel_trips").update(patch).eq("id", before.id).select("*").single()) : before;
    const changed = Object.keys(patch).filter((k) => JSON.stringify((before as unknown as Record<string, unknown>)[k]) !== JSON.stringify((trip as unknown as Record<string, unknown>)[k]));
    if (changed.length) await log(db, actor, "travel_trip_updated", trip, { changed, before: Object.fromEntries(changed.map((k) => [k, (before as unknown as Record<string, unknown>)[k]])), after: Object.fromEntries(changed.map((k) => [k, (trip as unknown as Record<string, unknown>)[k]])) });
  } else {
    if (!input.entity_type || !ENTITY_TYPES.includes(input.entity_type) || !input.entity_id) throw new TravelError("Dossier requis (entity_type et entity_id).");
    if (!patch.start_date) throw new TravelError("Date de début requise.");
    patch.end_date ??= patch.start_date;
    dossier = await requireDossier(db, input.entity_type, input.entity_id);
    if (dossier.cancelled) throw new TravelError("Ce dossier est annulé.");
    if (patch.location === undefined) patch.location = dossier.location;
    const draft = { ...patch, start_date: patch.start_date, end_date: patch.end_date } as TravelTrip;
    checkTimes(draft);
    trip = must(await db.from("travel_trips").insert({
      ...patch, entity_type: input.entity_type, entity_id: input.entity_id, created_by: actor.userId,
      calendar_user_id: actor.userId, dossier_snapshot: dossierSnapshot(dossier, draft),
    }).select("*").single());
    await log(db, actor, "travel_trip_created", trip, { start_date: trip.start_date, end_date: trip.end_date, mode: trip.mode, no_travel: trip.no_travel });
  }
  return await finishSave(db, deps, actor, trip, dossier);
}

/** « Pas de déplacement » pour un bloc ou un événement : fait taire les alertes. */
export async function markNoTravel(db: Db, deps: TravelDeps, actor: Actor, input: { trip_id?: string; entity_type?: TravelEntityType; entity_id?: string; start_date?: string; end_date?: string }) {
  if (input.trip_id) return await saveTrip(db, deps, actor, { id: input.trip_id, no_travel: true });
  return await saveTrip(db, deps, actor, { entity_type: input.entity_type, entity_id: input.entity_id, start_date: input.start_date, end_date: input.end_date ?? input.start_date, no_travel: true });
}

export async function cancelTrip(db: Db, deps: TravelDeps, actor: Actor, tripId: string) {
  const before = await getTrip(db, tripId);
  const dossier = await requireDossier(db, before.entity_type, before.entity_id);
  const trip: TravelTrip = must(await db.from("travel_trips").update({ status: "cancelled", review_reason: null }).eq("id", tripId).select("*").single());
  await log(db, actor, "travel_trip_cancelled", trip, { previous_status: before.status });
  return await finishSave(db, deps, actor, trip, dossier);
}

/** Validation après un changement du dossier : le déplacement repart des nouvelles données et l'agenda est corrigé. */
export async function validateTrip(db: Db, deps: TravelDeps, actor: Actor, tripId: string) {
  const before = await getTrip(db, tripId);
  const dossier = await requireDossier(db, before.entity_type, before.entity_id);
  if (dossier.cancelled) throw new TravelError("Le dossier est annulé : annulez le déplacement plutôt que de le valider.");
  const trip: TravelTrip = must(await db.from("travel_trips")
    .update({ status: "to_book", review_reason: null, dossier_snapshot: dossierSnapshot(dossier, before) })
    .eq("id", tripId).select("*").single());
  await log(db, actor, "travel_trip_validated", trip, { previous_reason: before.review_reason });
  return await finishSave(db, deps, actor, trip, dossier);
}

export async function retryCalendar(db: Db, deps: TravelDeps, actor: Actor, tripId: string) {
  const trip = await getTrip(db, tripId);
  const dossier = await requireDossier(db, trip.entity_type, trip.entity_id);
  trip.calendar_user_id = actor.userId || trip.calendar_user_id;
  return await finishSave(db, deps, actor, trip, dossier);
}

export async function setTripItem(db: Db, deps: TravelDeps, actor: Actor, input: { item_id?: string; trip_id?: string; item_key?: string; done: boolean }) {
  let q = db.from("logistics_checklist_items").select(ITEM_COLS).not("trip_id", "is", null);
  if (input.item_id) q = q.eq("id", input.item_id);
  else if (input.trip_id && input.item_key) q = q.eq("trip_id", input.trip_id).eq("item_key", input.item_key);
  else throw new TravelError("Point à cocher requis (item_id, ou trip_id et item_key).");
  const item = must(await q.maybeSingle()) as TravelItem | null;
  if (!item?.trip_id) throw new TravelError("Point introuvable sur ce déplacement.");
  const trip = await getTrip(db, item.trip_id);
  if (item.is_done !== input.done) {
    must(await db.from("logistics_checklist_items").update({ is_done: input.done }).eq("id", item.id));
    await log(db, actor, "travel_item_toggled", trip, { item_key: item.item_key, label: item.label, done: input.done });
  }
  const dossier = await requireDossier(db, trip.entity_type, trip.entity_id);
  return await finishSave(db, deps, actor, trip, dossier);
}

export interface ExpenseInput {
  id?: string;
  trip_id?: string;
  expense_type?: string;
  expense_date?: string;
  amount?: number;
  rebillable?: boolean;
  rebilled?: boolean;
  receipt_path?: string | null;
  receipt_name?: string | null;
  notes?: string | null;
}

export async function saveExpense(db: Db, actor: Actor, input: ExpenseInput): Promise<TravelExpense> {
  const patch: Record<string, unknown> = {};
  if (input.expense_type !== undefined) {
    if (!EXPENSE_TYPES.includes(input.expense_type as never)) throw new TravelError(`Type de frais inconnu. Valeurs : ${EXPENSE_TYPES.join(", ")}.`);
    patch.expense_type = input.expense_type;
  }
  if (input.expense_date !== undefined) {
    if (!DATE_RE.test(input.expense_date)) throw new TravelError("Date du frais invalide (AAAA-MM-JJ).");
    patch.expense_date = input.expense_date;
  }
  if (input.amount !== undefined) {
    if (!Number.isFinite(input.amount) || input.amount < 0) throw new TravelError("Montant invalide.");
    patch.amount = Math.round(input.amount * 100) / 100;
  }
  if (input.rebillable !== undefined) patch.rebillable = input.rebillable === true;
  if (input.rebilled !== undefined) patch.rebilled = input.rebilled === true;
  if (input.notes !== undefined) patch.notes = input.notes ? String(input.notes).trim().slice(0, 1000) : null;
  if (input.receipt_path !== undefined) {
    const tripId = input.trip_id ?? (input.id ? (must(await db.from("travel_expenses").select("trip_id").eq("id", input.id).maybeSingle()) as { trip_id: string } | null)?.trip_id : undefined);
    if (input.receipt_path && !input.receipt_path.startsWith(`${RECEIPTS_PREFIX}/${tripId}/`)) throw new TravelError("Justificatif hors du dossier de ce déplacement.");
    patch.receipt_path = input.receipt_path || null;
    patch.receipt_name = input.receipt_path ? (input.receipt_name || input.receipt_path.split("/").pop()) : null;
  }
  if (input.id) {
    const before = must(await db.from("travel_expenses").select("*").eq("id", input.id).maybeSingle()) as TravelExpense | null;
    if (!before) throw new TravelError("Frais introuvable.");
    if (patch.rebilled === true && !(patch.rebillable ?? before.rebillable)) throw new TravelError("Un frais « refacturé » doit d'abord être « à refacturer ».");
    const expense: TravelExpense = must(await db.from("travel_expenses").update(patch).eq("id", input.id).select("*").single());
    await log(db, actor, "travel_expense_updated", await getTrip(db, expense.trip_id), { expense_id: expense.id, changed: Object.keys(patch) });
    return expense;
  }
  if (!input.trip_id) throw new TravelError("Déplacement requis (trip_id).");
  if (!patch.expense_type || patch.amount === undefined) throw new TravelError("Type et montant du frais requis.");
  const trip = await getTrip(db, input.trip_id);
  patch.expense_date ??= trip.start_date;
  if (patch.rebilled === true && patch.rebillable !== true) throw new TravelError("Un frais « refacturé » doit d'abord être « à refacturer ».");
  const expense: TravelExpense = must(await db.from("travel_expenses").insert({ ...patch, trip_id: trip.id, created_by: actor.userId }).select("*").single());
  await log(db, actor, "travel_expense_added", trip, { expense_id: expense.id, expense_type: expense.expense_type, amount: expense.amount });
  return expense;
}

export const RECEIPTS_BUCKET = "event-documents";
export const RECEIPTS_PREFIX = "deplacements";

export async function deleteExpense(db: Db, actor: Actor, expenseId: string): Promise<void> {
  const expense = must(await db.from("travel_expenses").select("*").eq("id", expenseId).maybeSingle()) as TravelExpense | null;
  if (!expense) throw new TravelError("Frais introuvable.");
  must(await db.from("travel_expenses").delete().eq("id", expenseId));
  if (expense.receipt_path) {
    const { error } = await db.storage.from(RECEIPTS_BUCKET).remove([expense.receipt_path]);
    if (error) console.error("[travel-trips] justificatif:", error.message);
  }
  await log(db, actor, "travel_expense_deleted", await getTrip(db, expense.trip_id), { expense_id: expenseId, expense_type: expense.expense_type, amount: expense.amount });
}

// ── Vue d'ensemble : alertes et dossiers sans déplacement ────────────

export interface TravelAlertLine {
  /** Clé stable de l'alerte : le déplacement, ou le bloc sans déplacement. */
  key: string;
  kind: "trip" | "gap";
  tripId: string | null;
  entityType: TravelEntityType;
  entityId: string;
  title: string;
  location: string | null;
  start: string;
  end: string;
  text: string;
  assignedTo: string | null;
}

/** Une ligne par déplacement à traiter, plus une ligne par bloc en présentiel sans déplacement. */
export async function travelOverview(db: Db, today = parisToday()): Promise<TravelAlertLine[]> {
  const trips: TravelTrip[] = must(await db.from("travel_trips").select("*")
    .neq("status", "cancelled").eq("no_travel", false)
    .or(`end_date.gte.${today},expenses_closed.eq.false`).order("start_date", { ascending: true }).limit(2000)) ?? [];
  const allTrips: TravelTrip[] = must(await db.from("travel_trips").select("*").gte("end_date", today).limit(2000)) ?? [];
  const dossiers = await loadDossiers(db, trips.map((t) => ({ type: t.entity_type, id: t.entity_id })), { today });
  await flagReviews(db, trips, dossiers, today);
  const ids = trips.map((t) => t.id);
  const [items, expenses] = await Promise.all([tripItems(db, ids), tripExpenses(db, ids)]);

  const lines: TravelAlertLine[] = [];
  for (const trip of trips) {
    const dossier = dossiers.get(`${trip.entity_type}:${trip.entity_id}`);
    if (!dossier) continue;
    const text = tripAlert(trip, items.filter((i) => i.trip_id === trip.id), expenses.filter((e) => e.trip_id === trip.id), today);
    if (!text) continue;
    const mode = trip.mode ? `${TRAVEL_MODE_LABELS[trip.mode].split(" /")[0]}, ` : "";
    lines.push({
      key: trip.id, kind: "trip", tripId: trip.id, entityType: trip.entity_type, entityId: trip.entity_id,
      title: dossier.title, location: trip.location, start: trip.start_date, end: trip.end_date,
      text: `${mode}${tripDatesLabel(trip.start_date, trip.end_date)} : ${text}`, assignedTo: dossier.assignedTo ?? null,
    });
  }
  for (const dossier of dossiers.values()) {
    const own = allTrips.filter((t) => t.entity_type === dossier.type && t.entity_id === dossier.id);
    for (const gap of dossierGaps(dossier, own, today)) {
      lines.push({
        key: `${dossier.type}:${dossier.id}:${gap.start}`, kind: "gap", tripId: null, entityType: dossier.type, entityId: dossier.id,
        title: dossier.title, location: dossier.location, start: gap.start, end: gap.end,
        text: `${tripDatesLabel(gap.start, gap.end)} : mode de transport à choisir (ou « pas de déplacement »)`, assignedTo: dossier.assignedTo ?? null,
      });
    }
  }
  return lines.sort((a, b) => a.start.localeCompare(b.start));
}

/** Points de réservation en attente par déplacement à venir, pour le rappel hebdomadaire. */
export async function pendingTripBookings(db: Db, today: string, until: string): Promise<Array<{ trip: TravelTrip; labels: string[] }>> {
  const trips: TravelTrip[] = must(await db.from("travel_trips").select("*")
    .in("status", ["to_book", "booked"]).eq("no_travel", false).not("mode", "is", null)
    .gte("end_date", today).lte("start_date", until).order("start_date", { ascending: true }).limit(1000)) ?? [];
  const items = await tripItems(db, trips.map((t) => t.id));
  return trips
    .map((trip) => ({
      trip,
      labels: items.filter((i) => i.trip_id === trip.id && !i.is_done && i.due_date && today >= i.due_date).map((i) => i.label),
    }))
    .filter((r) => r.labels.length > 0);
}

/** Dossiers ayant au moins un déplacement : leurs points génériques train et hôtel ne sont plus rappelés. */
export async function dossiersWithTrips(db: Db, type: TravelEntityType, ids: string[]): Promise<Set<string>> {
  if (!ids.length) return new Set();
  const rows = must(await db.from("travel_trips").select("entity_id").eq("entity_type", type).in("entity_id", ids).limit(5000)) ?? [];
  // deno-lint-ignore no-explicit-any
  return new Set(rows.map((r: any) => r.entity_id as string));
}

/**
 * Dossiers dont le train et l'hôtel sont suivis par les déplacements (présentiel suivi, ou au moins
 * un déplacement) : leurs points génériques « train » et « hôtel » ne sont plus rappelés à part,
 * pour ne pas alerter deux fois pour la même chose.
 */
export async function travelCoveredIds(db: Db, type: TravelEntityType, ids: string[]): Promise<Set<string>> {
  if (!ids.length) return new Set();
  try {
    const covered = await dossiersWithTrips(db, type, ids);
    const dossiers = await loadDossiers(db, ids.map((id) => ({ type, id })));
    for (const d of dossiers.values()) if (d.presentiel && !d.cancelled) covered.add(d.id);
    return covered;
  } catch (e) {
    console.error("[travel-trips] couverture:", e instanceof Error ? e.message : e);
    return new Set();
  }
}
