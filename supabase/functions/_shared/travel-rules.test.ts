import { describe, expect, it } from "vitest";
import {
  applyCalendarPlan, calendarPlan, checklistPlan, consecutiveBlocks, deriveStatus, dossierGaps, dossierSnapshot,
  expenseTotals, homeDeparture, logisticsEmailWithParking, missingReceipts, reconcileChecklist, taxiReminderAt,
  tripAlert, tripReviewReason,
  type CalendarApi, type CalendarSlot, type TravelDossier, type TravelItem, type TravelTrip,
} from "./travel-rules";

const trip = (over: Partial<TravelTrip> = {}): TravelTrip => ({
  id: "t1", entity_type: "training", entity_id: "d1", start_date: "2027-03-10", end_date: "2027-03-11", location: "Lyon",
  mode: null, status: "to_book", no_travel: false, overnight: false, arrive_day_before: false,
  outbound_departure: null, outbound_arrival: null, return_departure: null, return_arrival: null,
  home_lead_minutes: null, kilometers: null, notes: null, review_reason: null, dossier_snapshot: null, expenses_closed: false,
  gcal_outbound_event_id: null, gcal_return_event_id: null, gcal_taxi_event_id: null, gcal_sync_error: null, ...over,
});
const dossier = (over: Partial<TravelDossier> = {}): TravelDossier => ({
  type: "training", id: "d1", title: "Facilitation", location: "Lyon", cancelled: false, presentiel: true,
  days: ["2027-03-10", "2027-03-11"], ...over,
});
/** Matérialise un plan en points de checklist, comme le ferait la base. */
const itemsFor = (t: TravelTrip, done: string[] = []): TravelItem[] =>
  checklistPlan(t).map((p) => ({ id: `${t.id}-${p.key}`, trip_id: t.id, item_key: p.key, label: p.label, due_date: p.due_date, is_done: done.includes(p.key), notify_days_before: 0 }));
const fakeCalendar = () => {
  const events = new Map<string, CalendarSlot>();
  const calls = { create: 0, update: 0, remove: 0 };
  const api: CalendarApi = {
    create: async (slot) => { calls.create++; const id = `evt${events.size + 1}-${calls.create}`; events.set(id, slot); return id; },
    update: async (id, slot) => { calls.update++; events.set(id, slot); return id; },
    remove: async (id) => { calls.remove++; events.delete(id); },
  };
  return { api, events, calls };
};

describe("blocs de jours consécutifs", () => {
  it("propose un déplacement par bloc pour une formation à dates éclatées", () => {
    expect(consecutiveBlocks(["2027-03-11", "2027-03-10", "2027-04-02", "2027-05-31", "2027-06-01", "2027-03-10"]).map((b) => [b.start, b.end])).toEqual([
      ["2027-03-10", "2027-03-11"], ["2027-04-02", "2027-04-02"], ["2027-05-31", "2027-06-01"],
    ]);
  });
  it("signale chaque bloc sans déplacement à partir de J-67, et se tait une fois la réponse donnée", () => {
    const d = dossier({ days: ["2027-03-10", "2027-03-11", "2027-04-02"] });
    expect(dossierGaps(d, [], "2027-01-01")).toEqual([]);
    expect(dossierGaps(d, [], "2027-01-02")).toEqual([{ start: "2027-03-10", end: "2027-03-11" }]);
    expect(dossierGaps(d, [], "2027-02-20").length).toBe(2);
    const answered = [trip({ no_travel: true }), trip({ id: "t2", start_date: "2027-04-02", end_date: "2027-04-02", status: "cancelled" })];
    expect(dossierGaps(d, answered, "2027-02-20")).toEqual([]);
  });
  it("ne pose aucune question et n'alerte pas pour un dossier en distanciel ou annulé", () => {
    expect(dossierGaps(dossier({ presentiel: false }), [], "2027-03-01")).toEqual([]);
    expect(dossierGaps(dossier({ cancelled: true }), [], "2027-03-01")).toEqual([]);
    expect(tripAlert(trip({ no_travel: true }), [], [], "2027-03-01")).toBeNull();
  });
  it("événement : alerte tant qu'aucune réponse, plus rien après « pas de déplacement »", () => {
    const ev = dossier({ type: "event", days: ["2027-03-23"] });
    expect(dossierGaps(ev, [], "2027-02-01")).toEqual([{ start: "2027-03-23", end: "2027-03-23" }]);
    expect(dossierGaps(ev, [trip({ entity_type: "event", start_date: "2027-03-23", end_date: "2027-03-23", no_travel: true })], "2027-02-01")).toEqual([]);
  });
});

describe("checklist selon le mode", () => {
  const keys = (t: Partial<TravelTrip>) => checklistPlan(trip(t)).map((p) => p.key);
  it("donne les points de chaque mode, la nuit sur place étant indépendante", () => {
    expect(keys({ mode: "car" })).toEqual(["parking_requested", "parking_confirmed"]);
    expect(keys({ mode: "train" })).toEqual(["tickets_booked", "taxi_out", "ride_return"]);
    expect(checklistPlan(trip({ mode: "train" })).map((p) => p.label)).toEqual(["Billets de train réservés", "Taxi aller", "Uber retour"]);
    expect(keys({ mode: "plane" })).toEqual(["tickets_booked", "checked_bag", "taxi_out", "ride_return"]);
    expect(keys({ mode: "transit" })).toEqual(["itinerary_checked", "travel_light"]);
    expect(keys({ mode: "car", overnight: true })).toEqual(["parking_requested", "parking_confirmed", "hotel_booked", "hotel_walkable"]);
    expect(keys({ mode: "transit", arrive_day_before: true })).toContain("hotel_booked");
    expect(keys({ mode: null })).toEqual([]);
  });
  it("change de mode sans doublon : retire les points non cochés, garde les cochés", () => {
    const train = trip({ mode: "train", overnight: true });
    const existing = itemsFor(train, ["hotel_booked"]);
    const plane = { ...train, mode: "plane" as const };
    const r = reconcileChecklist(existing, checklistPlan(plane));
    // tickets_booked, taxi_out, ride_return et les points hôtel existent déjà : seul le bagage est ajouté.
    expect(r.toInsert.map((p) => p.key)).toEqual(["checked_bag"]);
    expect(r.toDelete).toEqual([]);
    expect(r.toUpdate.map((u) => u.label)).toEqual(["Billets d'avion réservés", "Taxi retour"]);

    const car = { ...train, mode: "car" as const };
    const toCar = reconcileChecklist(existing, checklistPlan(car));
    expect(toCar.toDelete.sort()).toEqual(["t1-ride_return", "t1-taxi_out", "t1-tickets_booked"]);
    expect(toCar.toInsert.map((p) => p.key)).toEqual(["parking_requested", "parking_confirmed"]);
  });
  it("garde un point coché de l'ancien mode et rejouer la synchronisation n'ajoute rien", () => {
    const train = trip({ mode: "train" });
    const existing = itemsFor(train, ["tickets_booked"]);
    const car = reconcileChecklist(existing, checklistPlan({ ...train, mode: "car" }));
    expect(car.toDelete).not.toContain("t1-tickets_booked");
    const again = reconcileChecklist(existing, checklistPlan(train));
    expect(again).toEqual({ toDelete: [], toInsert: [], toUpdate: [] });
  });
  it("remplace les points génériques train et hôtel non cochés du dossier, conserve ceux qui sont cochés", () => {
    const generic: TravelItem[] = [
      { id: "g-train", trip_id: null, item_key: null, label: "Train réservé", is_done: false, due_date: null, legacy_field: "train_booked" },
      { id: "g-hotel", trip_id: null, item_key: null, label: "Hôtel réservé", is_done: true, due_date: null, legacy_field: "hotel_booked" },
      { id: "g-room", trip_id: null, item_key: null, label: "Salle réservée", is_done: false, due_date: null, legacy_field: "room_rental_booked" },
    ];
    expect(reconcileChecklist([], checklistPlan(trip({ mode: "car" })), generic).toDelete).toEqual(["g-train"]);
    expect(reconcileChecklist([], [], generic).toDelete).toEqual([]);
  });
  it("déduit « réservé » quand billets et hôtel sont cochés, sans toucher « à modifier »", () => {
    const t = trip({ mode: "train", overnight: true });
    expect(deriveStatus(t, itemsFor(t, ["tickets_booked"]))).toBe("to_book");
    expect(deriveStatus(t, itemsFor(t, ["tickets_booked", "hotel_booked"]))).toBe("booked");
    expect(deriveStatus({ status: "to_modify" }, itemsFor(t, ["tickets_booked", "hotel_booked"]))).toBe("to_modify");
  });
});

describe("rappel taxi", () => {
  it("départ à 7 h : la veille à 18 h", () => {
    expect(taxiReminderAt("2027-03-10T07:00")).toBe("2027-03-09T18:00");
  });
  it("départ à 15 h : le jour même à 12 h", () => {
    expect(taxiReminderAt("2027-03-10T15:00")).toBe("2027-03-10T12:00");
  });
  it("le départ pris en compte est celui du domicile : 1 h avant le train, 3 h avant l'avion, modifiable", () => {
    expect(homeDeparture(trip({ mode: "train", outbound_departure: "2027-03-10T08:00:00" }))).toBe("2027-03-10T07:00");
    expect(homeDeparture(trip({ mode: "plane", outbound_departure: "2027-03-10T18:00" }))).toBe("2027-03-10T15:00");
    expect(homeDeparture(trip({ mode: "train", outbound_departure: "2027-03-10T08:00", home_lead_minutes: 30 }))).toBe("2027-03-10T07:30");
    const plan = calendarPlan(trip({ mode: "plane", outbound_departure: "2027-03-01T00:30" }));
    expect(plan.outbound?.start).toBe("2027-02-28T21:30");
    expect(plan.taxi).toMatchObject({ summary: "Commander le taxi", start: "2027-02-28T18:30", popup: true });
  });
  it("pas de rappel taxi en voiture ni sans horaire", () => {
    expect(calendarPlan(trip({ mode: "car", outbound_departure: "2027-03-10T07:00" })).taxi).toBeNull();
    expect(calendarPlan(trip({ mode: "train" })).taxi).toBeNull();
  });
});

describe("agenda", () => {
  it("crée des créneaux [Option], puis met à jour les mêmes événements à la saisie des horaires", async () => {
    const cal = fakeCalendar();
    let t = trip({ mode: "train" });
    let r = await applyCalendarPlan(calendarPlan(t), t, cal.api);
    expect(r.error).toBeNull();
    expect([...cal.events.values()].map((e) => e.summary)).toEqual(["[Option] Aller en train : Lyon", "[Option] Retour en train : Lyon"]);
    t = { ...t, ...r.ids };
    const optionIds = [t.gcal_outbound_event_id, t.gcal_return_event_id];

    // Changement de mode, puis horaires réels.
    t = { ...t, mode: "plane" };
    r = await applyCalendarPlan(calendarPlan(t), t, cal.api);
    t = { ...t, ...r.ids, outbound_departure: "2027-03-10T07:30", outbound_arrival: "2027-03-10T09:00", return_departure: "2027-03-11T18:00" };
    r = await applyCalendarPlan(calendarPlan(t), t, cal.api);
    t = { ...t, ...r.ids };

    expect([t.gcal_outbound_event_id, t.gcal_return_event_id]).toEqual(optionIds);
    expect(cal.calls.create).toBe(3); // aller, retour, puis le seul rappel taxi
    expect(cal.events.size).toBe(3);
    expect(cal.events.get(t.gcal_outbound_event_id!)).toMatchObject({ summary: "Aller en avion : Lyon", start: "2027-03-10T04:30", end: "2027-03-10T09:00" });
    expect(cal.events.get(t.gcal_return_event_id!)).toMatchObject({ summary: "Retour en avion : Lyon", start: "2027-03-11T18:00", end: "2027-03-11T20:00" });

    // Rejouer ne crée rien.
    await applyCalendarPlan(calendarPlan(t), t, cal.api);
    expect(cal.calls.create).toBe(3);
  });
  it("supprime les événements d'un déplacement annulé ou sans déplacement", async () => {
    const cal = fakeCalendar();
    let t = trip({ mode: "train", outbound_departure: "2027-03-10T08:00" });
    t = { ...t, ...(await applyCalendarPlan(calendarPlan(t), t, cal.api)).ids };
    expect(cal.events.size).toBe(3);
    const r = await applyCalendarPlan(calendarPlan({ ...t, status: "cancelled" }), t, cal.api);
    expect(cal.events.size).toBe(0);
    expect(r.ids).toEqual({ ...r.ids, gcal_outbound_event_id: null, gcal_return_event_id: null, gcal_taxi_event_id: null });
  });
  it("agenda en panne : conserve les identifiants déjà obtenus et signale l'échec", async () => {
    const cal = fakeCalendar();
    let n = 0;
    const flaky: CalendarApi = { ...cal.api, create: async (s) => { if (++n === 2) throw new Error("Google Agenda ne répond pas"); return cal.api.create(s); } };
    const t = trip({ mode: "car" });
    const r = await applyCalendarPlan(calendarPlan(t), t, flaky);
    expect(r.error).toBe("Google Agenda ne répond pas");
    expect(r.ids.gcal_outbound_event_id).toBeTruthy();
    // La relance ne recrée pas l'aller.
    await applyCalendarPlan(calendarPlan(t), { ...t, ...r.ids }, cal.api);
    expect(cal.events.size).toBe(2);
  });
});

describe("changement ou annulation du dossier", () => {
  const d = dossier();
  const t = trip({ mode: "train", status: "booked", dossier_snapshot: dossierSnapshot(d, trip()) });
  it("ne signale rien quand le dossier n'a pas bougé", () => {
    expect(tripReviewReason(t, d, "2027-02-01")).toBeNull();
  });
  it("signale un changement de date, y compris un bloc allongé", () => {
    expect(tripReviewReason(t, dossier({ days: ["2027-03-17", "2027-03-18"] }), "2027-02-01")).toBe("dates modifiées");
    expect(tripReviewReason(t, dossier({ days: ["2027-03-10", "2027-03-11", "2027-03-12"] }), "2027-02-01")).toBe("dates modifiées");
  });
  it("signale un changement de lieu et une annulation", () => {
    expect(tripReviewReason(t, dossier({ location: "Nantes" }), "2027-02-01")).toBe("lieu modifié");
    expect(tripReviewReason(t, dossier({ location: " lyon " }), "2027-02-01")).toBeNull();
    expect(tripReviewReason(t, dossier({ cancelled: true }), "2027-02-01")).toBe("dossier annulé");
  });
  it("ne touche ni au passé ni aux déplacements annulés", () => {
    expect(tripReviewReason(t, dossier({ cancelled: true }), "2027-03-12")).toBeNull();
    expect(tripReviewReason({ ...t, status: "cancelled" }, dossier({ cancelled: true }), "2027-02-01")).toBeNull();
  });
  it("alerte « billets à échanger, hôtel et taxi à revoir » et gèle l'agenda jusqu'à validation", () => {
    const flagged = { ...t, status: "to_modify" as const, review_reason: "dates modifiées" };
    expect(tripAlert(flagged, itemsFor(flagged), [], "2027-02-01")).toBe("à modifier (dates modifiées) : billets à échanger, hôtel et taxi à revoir");
  });
});

describe("alertes par déplacement", () => {
  it("mission déjà commencée avec trois venues : trois déplacements et leurs rappels, calculés sur leurs propres dates", () => {
    const venues = [
      trip({ id: "v1", entity_type: "mission", mode: "train", start_date: "2027-02-10", end_date: "2027-02-10" }),
      trip({ id: "v2", entity_type: "mission", mode: "train", overnight: true, start_date: "2027-03-20", end_date: "2027-03-21" }),
      trip({ id: "v3", entity_type: "mission", mode: "car", start_date: "2027-06-15", end_date: "2027-06-15" }),
    ];
    const today = "2027-02-03"; // la mission a commencé en janvier
    const alerts = venues.map((v) => tripAlert(v, itemsFor(v), [], today));
    expect(alerts[0]).toBe("billets de train réservés : à faire ; horaires à saisir");
    expect(alerts[1]).toBe("billets de train réservés : à faire ; hôtel réservé : à faire ; hôtel à distance de marche du lieu : à faire");
    expect(alerts[2]).toBeNull();
    // Cocher les billets de la première venue ne change rien aux deux autres.
    expect(tripAlert(venues[0], itemsFor(venues[0], ["tickets_booked"]), [], today)).toBe("horaires à saisir");
    expect(tripAlert(venues[1], itemsFor(venues[1]), [], today)).toBe(alerts[1]);
  });
  it("sans mode : alerte à partir de J-67 seulement", () => {
    expect(tripAlert(trip(), [], [], "2027-01-01")).toBeNull();
    expect(tripAlert(trip(), [], [], "2027-01-02")).toContain("mode de transport à choisir");
  });
  it("parking non confirmé à J-7 : relance, sur une seule ligne", () => {
    const car = trip({ mode: "car", outbound_departure: "2027-03-10T07:00", return_departure: "2027-03-11T18:00" });
    expect(tripAlert(car, itemsFor(car, ["parking_requested"]), [], "2027-03-02")).toBeNull();
    expect(tripAlert(car, itemsFor(car, ["parking_requested"]), [], "2027-03-03")).toBe("parking non confirmé : relancer");
    expect(tripAlert(car, itemsFor(car), [], "2027-03-03")).toBe("parking non confirmé : relancer");
    expect(tripAlert(car, itemsFor(car, ["parking_requested", "parking_confirmed"]), [], "2027-03-03")).toBeNull();
  });
  it("déplacement terminé : justificatifs et kilomètres, jusqu'à ce que ce soit réglé", () => {
    const done = trip({ mode: "train", overnight: true, status: "booked" });
    const items = itemsFor(done, ["tickets_booked", "hotel_booked", "taxi_out"]);
    expect(missingReceipts(done, items, [])).toEqual(["train", "hôtel", "taxi"]);
    expect(tripAlert(done, items, [], "2027-03-12")).toBe("terminé, justificatif manquant : train, hôtel, taxi");
    const receipts = (["train", "hotel", "taxi"] as const).map((type, i) => ({ id: `e${i}`, trip_id: "t1", expense_type: type, expense_date: "2027-03-10", amount: 50, receipt_path: `deplacements/t1/${type}.pdf`, rebillable: i === 0, rebilled: false }));
    expect(tripAlert(done, items, receipts, "2027-03-12")).toBeNull();
    expect(tripAlert(done, items, [{ ...receipts[0], receipt_path: null }], "2027-03-12")).toContain("train");
    expect(tripAlert({ ...done, expenses_closed: true }, items, [], "2027-03-12")).toBeNull();
    const car = trip({ mode: "car" });
    expect(tripAlert(car, [], [], "2027-03-12")).toBe("terminé, kilomètres à saisir");
    expect(tripAlert({ ...car, kilometers: 420 }, [], [], "2027-03-12")).toBeNull();
    expect(expenseTotals(receipts)).toEqual({ total: 150, rebillable: 50, rebilled: 0 });
  });
});

describe("email logistique et parking", () => {
  const body = "Bonjour Claire,\n\nVoici les besoins logistiques.";
  const car = trip({ mode: "car" });
  it("sans voiture : l'email reste inchangé", () => {
    expect(logisticsEmailWithParking(body, [], true, "2027-02-01")).toEqual({ text: body, carTrips: 0 });
    expect(logisticsEmailWithParking(body, [trip({ mode: "train" })], true, "2027-02-01").text).toBe(body);
    expect(logisticsEmailWithParking(body, [{ ...car, status: "cancelled" }], true, "2027-02-01").text).toBe(body);
    expect(logisticsEmailWithParking(body, [{ ...car, no_travel: true }], false, "2027-02-01").text).toBe(body);
  });
  it("en voiture, version vous", () => {
    const r = logisticsEmailWithParking(body, [car], true, "2027-02-01");
    expect(r.carTrips).toBe(1);
    expect(r.text.startsWith(body)).toBe(true);
    expect(r.text).toContain("Je viendrai en voiture du 10 au 11 mars 2027. Pourriez-vous me réserver une place de parking");
    expect(r.text).not.toContain("Peux-tu");
  });
  it("en voiture, version tu", () => {
    const r = logisticsEmailWithParking(body, [car], false, "2027-02-01");
    expect(r.text).toContain("Je viendrai en voiture du 10 au 11 mars 2027. Peux-tu me réserver une place de parking");
    expect(r.text).not.toContain("Pourriez-vous");
    expect(r.text).not.toContain("—");
  });
});
