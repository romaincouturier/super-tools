/**
 * Outils « déplacements » pour l'assistant : définitions et exécution.
 * Chaque outil appelle les mêmes opérations que l'interface (travel-trips.ts).
 */
import {
  cancelTrip, getDossierTravel, markNoTravel, parisToday, saveExpense, saveTrip, setTripItem, travelOverview, validateTrip,
  TravelError, type Actor, type TravelDeps,
} from "./travel-trips.ts";
import { EXPENSE_TYPES, TRAVEL_MODES, type TravelEntityType } from "./travel-rules.ts";

// deno-lint-ignore no-explicit-any
type Db = any;
type Args = Record<string, unknown>;

const TRIP_FIELDS = {
  start_date: { type: "string", description: "First day on site, YYYY-MM-DD" },
  end_date: { type: "string", description: "Last day on site, YYYY-MM-DD (defaults to start_date)" },
  location: { type: "string", description: "Place of the trip (defaults to the record's location)" },
  mode: { type: "string", enum: [...TRAVEL_MODES], description: "car, train, plane, or transit (public transport / on site). Sets the checklist and creates [Option] calendar slots." },
  overnight: { type: "boolean", description: "Night on site (adds the hotel checklist)" },
  arrive_day_before: { type: "boolean", description: "Arrival the day before (implies a night on site)" },
  outbound_departure: { type: "string", description: "Outbound departure, Paris local time YYYY-MM-DDTHH:mm (train or flight departure, or leaving by car)" },
  outbound_arrival: { type: "string", description: "Outbound arrival, Paris local time" },
  return_departure: { type: "string", description: "Return departure, Paris local time" },
  return_arrival: { type: "string", description: "Return arrival, Paris local time" },
  home_lead_minutes: { type: "number", description: "Minutes between leaving home and the departure (default 60 for train, 180 for plane)" },
  kilometers: { type: "number", description: "Round-trip kilometres (car)" },
  notes: { type: "string" },
} as const;

export const TRAVEL_MCP_TOOLS = [
  {
    name: "list_travel_trips",
    description: "List the trips (déplacements) of one record with their checklist, expenses, totals, calendar state and pending alert. Pass entity_type (training, mission, event) and entity_id. Also returns the on-site day blocks that have no trip yet.",
    inputSchema: { type: "object", properties: { entity_type: { type: "string", enum: ["training", "mission", "event"] }, entity_id: { type: "string" } }, required: ["entity_type", "entity_id"] },
  },
  {
    name: "list_travel_alerts",
    description: "List every pending travel alert (one line per trip) and every upcoming on-site record or day block with NO trip set up (kind=gap): use it to catch up upcoming trainings, missions and events. Remote records are never listed.",
    inputSchema: { type: "object", properties: {} },
  },
  {
    name: "create_travel_trip",
    description: "Create a trip on a training, mission or event. Same effects as the app: checklist for the chosen mode (unchecked generic 'train' and 'hotel' items of the record are replaced), [Option] calendar slots, then real slots once times are given (the same calendar events are updated, never duplicated). No email is sent. If Google Calendar is unavailable the trip is still saved and calendar.error says so.",
    inputSchema: { type: "object", properties: { entity_type: { type: "string", enum: ["training", "mission", "event"] }, entity_id: { type: "string" }, ...TRIP_FIELDS }, required: ["entity_type", "entity_id", "start_date"] },
  },
  {
    name: "update_travel_trip",
    description: "Update a trip: only the fields given change (empty string clears a text or time field). Changing the mode removes the unchecked items of the previous mode and keeps checked ones. Use it to enter times and round-trip kilometres. Set validate_changes=true to confirm a trip flagged 'to_modify' after the record's date or place changed: only then is the calendar corrected.",
    inputSchema: { type: "object", properties: { trip_id: { type: "string" }, ...TRIP_FIELDS, expenses_closed: { type: "boolean", description: "Close the expenses of a finished trip (stops the missing receipt alert)" }, validate_changes: { type: "boolean" } }, required: ["trip_id"] },
  },
  {
    name: "cancel_travel_trip",
    description: "Cancel a trip: status 'cancelled', unchecked checklist items removed, its calendar events deleted. Expenses are kept.",
    inputSchema: { type: "object", properties: { trip_id: { type: "string" } }, required: ["trip_id"] },
  },
  {
    name: "mark_no_travel",
    description: "Record that there is no trip for an on-site day block or an event, which silences the alerts. Pass trip_id, or entity_type + entity_id + start_date (+ end_date).",
    inputSchema: { type: "object", properties: { trip_id: { type: "string" }, entity_type: { type: "string", enum: ["training", "mission", "event"] }, entity_id: { type: "string" }, start_date: { type: "string" }, end_date: { type: "string" } } },
  },
  {
    name: "set_travel_checklist_item",
    description: "Check or uncheck one checklist item of a trip (item_id, or trip_id + item_key such as tickets_booked, hotel_booked, parking_requested, parking_confirmed, taxi_out, ride_return, checked_bag, itinerary_checked, travel_light, hotel_walkable). Only this trip is affected.",
    inputSchema: { type: "object", properties: { item_id: { type: "string" }, trip_id: { type: "string" }, item_key: { type: "string" }, done: { type: "boolean" } }, required: ["done"] },
  },
  {
    name: "get_parking_request_text",
    description: "Return the ready-to-copy parking request text for a car trip. Nothing is sent.",
    inputSchema: { type: "object", properties: { trip_id: { type: "string" } }, required: ["trip_id"] },
  },
  {
    name: "add_travel_expense",
    description: "Add an expense to a trip (no invoice is created, nothing goes to accounting). The receipt file itself is attached from the app.",
    inputSchema: { type: "object", properties: { trip_id: { type: "string" }, expense_type: { type: "string", enum: [...EXPENSE_TYPES] }, expense_date: { type: "string", description: "YYYY-MM-DD (defaults to the trip start)" }, amount: { type: "number", description: "Amount in euros" }, rebillable: { type: "boolean" }, rebilled: { type: "boolean" }, notes: { type: "string" } }, required: ["trip_id", "expense_type", "amount"] },
  },
  {
    name: "update_travel_expense",
    description: "Update an expense: only the fields given change (type, date, amount, rebillable, rebilled, notes).",
    inputSchema: { type: "object", properties: { expense_id: { type: "string" }, expense_type: { type: "string", enum: [...EXPENSE_TYPES] }, expense_date: { type: "string" }, amount: { type: "number" }, rebillable: { type: "boolean" }, rebilled: { type: "boolean" }, notes: { type: "string" } }, required: ["expense_id"] },
  },
  {
    name: "set_travel_kilometers",
    description: "Record the round-trip kilometres of a car trip (no allowance is computed).",
    inputSchema: { type: "object", properties: { trip_id: { type: "string" }, kilometers: { type: "number" } }, required: ["trip_id", "kilometers"] },
  },
] as const;

export const TRAVEL_MCP_TOOL_NAMES: string[] = TRAVEL_MCP_TOOLS.map((t) => t.name);

const TRIP_KEYS = Object.keys(TRIP_FIELDS);
const TEXT_KEYS = new Set(["location", "notes", "outbound_departure", "outbound_arrival", "return_departure", "return_arrival", "mode"]);

/** Seuls les champs fournis changent ; une chaîne vide vide un champ texte ou un horaire. */
export function tripFieldsFromArgs(args: Args): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const k of TRIP_KEYS) {
    if (args[k] === undefined) continue;
    out[k] = TEXT_KEYS.has(k) && (args[k] === "" || args[k] === null) ? null : args[k];
  }
  return out;
}

/** Exécute un outil « déplacements ». Renvoie un objet sérialisable ; lève TravelError sur une demande invalide. */
export async function runTravelTool(db: Db, deps: TravelDeps, actor: Actor, name: string, args: Args): Promise<unknown> {
  const str = (k: string) => (typeof args[k] === "string" && args[k] ? (args[k] as string) : undefined);
  const need = (k: string) => { const v = str(k); if (!v) throw new TravelError(`${k} requis.`); return v; };
  switch (name) {
    case "list_travel_trips":
      return await getDossierTravel(db, need("entity_type") as TravelEntityType, need("entity_id"), deps.today ?? parisToday());
    case "list_travel_alerts":
      return await travelOverview(db, deps.today ?? parisToday());
    case "create_travel_trip":
      return await saveTrip(db, deps, actor, { entity_type: need("entity_type") as TravelEntityType, entity_id: need("entity_id"), ...tripFieldsFromArgs(args) });
    case "update_travel_trip": {
      const id = need("trip_id");
      const fields = { ...tripFieldsFromArgs(args), ...(typeof args.expenses_closed === "boolean" ? { expenses_closed: args.expenses_closed } : {}) };
      let result = await saveTrip(db, deps, actor, { id, ...fields });
      if (args.validate_changes === true) result = await validateTrip(db, deps, actor, id);
      return result;
    }
    case "cancel_travel_trip":
      return await cancelTrip(db, deps, actor, need("trip_id"));
    case "mark_no_travel":
      return await markNoTravel(db, deps, actor, { trip_id: str("trip_id"), entity_type: str("entity_type") as TravelEntityType | undefined, entity_id: str("entity_id"), start_date: str("start_date"), end_date: str("end_date") });
    case "set_travel_checklist_item":
      if (typeof args.done !== "boolean") throw new TravelError("done requis (true ou false).");
      return await setTripItem(db, deps, actor, { item_id: str("item_id"), trip_id: str("trip_id"), item_key: str("item_key"), done: args.done });
    case "get_parking_request_text": {
      const tripId = need("trip_id");
      const { data: row } = await db.from("travel_trips").select("entity_type, entity_id").eq("id", tripId).maybeSingle();
      if (!row) throw new TravelError("Déplacement introuvable.");
      const view = await getDossierTravel(db, row.entity_type, row.entity_id, deps.today ?? parisToday());
      const trip = view.trips.find((t) => t.id === tripId);
      if (!trip?.parking_text) throw new TravelError("Le texte de parking n'existe que pour un déplacement en voiture.");
      return { text: trip.parking_text, sent: false };
    }
    case "add_travel_expense":
      return await saveExpense(db, actor, {
        trip_id: need("trip_id"), expense_type: need("expense_type"), expense_date: str("expense_date"), amount: Number(args.amount),
        rebillable: args.rebillable === true, rebilled: args.rebilled === true, notes: str("notes"),
      });
    case "update_travel_expense":
      return await saveExpense(db, actor, {
        id: need("expense_id"), expense_type: str("expense_type"), expense_date: str("expense_date"),
        ...(args.amount !== undefined ? { amount: Number(args.amount) } : {}),
        ...(typeof args.rebillable === "boolean" ? { rebillable: args.rebillable } : {}),
        ...(typeof args.rebilled === "boolean" ? { rebilled: args.rebilled } : {}),
        ...(args.notes !== undefined ? { notes: (args.notes as string) || null } : {}),
      });
    case "set_travel_kilometers":
      return await saveTrip(db, deps, actor, { id: need("trip_id"), kilometers: Number(args.kilometers) });
    default:
      throw new TravelError(`Outil inconnu : ${name}`);
  }
}
