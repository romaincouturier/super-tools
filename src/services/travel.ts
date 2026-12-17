import { supabase } from "@/integrations/supabase/client";
import { invokeEdge } from "@/lib/invokeEdge";
import type { TravelDossier, TravelEntityType, TravelExpense, TravelItem, TravelTrip } from "../../supabase/functions/_shared/travel-rules";

export const RECEIPTS_BUCKET = "event-documents";

export interface TripView extends TravelTrip {
  items: TravelItem[];
  expenses: TravelExpense[];
  totals: { total: number; rebillable: number; rebilled: number };
  alert: string | null;
  parking_text: string | null;
}
export interface DossierTravel {
  dossier: TravelDossier;
  trips: TripView[];
  proposals: Array<{ start: string; end: string }>;
  totals: { total: number; rebillable: number; rebilled: number };
}
export interface TripSaveResult { trip: TripView; calendar: { ok: boolean; error: string | null } }

/** Une demande refusée par une règle revient avec `error` : on la remonte telle quelle à l'écran. */
async function call<T>(body: Record<string, unknown>): Promise<T> {
  const data = await invokeEdge<T & { error?: string }>("travel-trips", body);
  if (data && typeof data === "object" && typeof data.error === "string") throw new Error(data.error);
  return data;
}

export const fetchDossierTravel = (entityType: TravelEntityType, entityId: string) =>
  call<DossierTravel>({ action: "dossier", entity_type: entityType, entity_id: entityId });

export const saveTrip = (args: { tripId?: string; entityType?: TravelEntityType; entityId?: string; trip: Record<string, unknown> }) =>
  call<TripSaveResult>({ action: "save", trip_id: args.tripId, entity_type: args.entityType, entity_id: args.entityId, trip: args.trip });

export const markNoTravel = (args: { tripId?: string; entityType?: TravelEntityType; entityId?: string; start?: string; end?: string }) =>
  call<TripSaveResult>({ action: "no_travel", trip_id: args.tripId, entity_type: args.entityType, entity_id: args.entityId, start_date: args.start, end_date: args.end });

export const tripAction = (action: "cancel" | "validate" | "sync_calendar", tripId: string) =>
  call<TripSaveResult>({ action, trip_id: tripId });

export const setTripItem = (itemId: string, done: boolean) => call<TripSaveResult>({ action: "set_item", item_id: itemId, done });

/**
 * Enregistre un frais, puis son justificatif s'il y en a un. Si le dépôt du fichier échoue,
 * le frais reste enregistré sans justificatif : il peut être joint ensuite.
 */
export async function saveExpense(args: { tripId: string; expenseId?: string; expense: Record<string, unknown>; file?: File | null }): Promise<void> {
  let expenseId = args.expenseId;
  if (!expenseId || Object.keys(args.expense).length > 0) {
    const saved = await call<{ expense: { id: string } }>({ action: "save_expense", trip_id: args.tripId, expense_id: expenseId, expense: args.expense });
    expenseId = saved.expense.id;
  }
  if (!args.file) return;
  const form = new FormData();
  form.append("expenseId", expenseId);
  form.append("tripId", args.tripId);
  form.append("file", args.file);
  const { data, error } = await supabase.functions.invoke("upload-travel-receipt", { body: form });
  const refused = (data as { error?: string } | null)?.error;
  if (error || refused) throw new Error(`Frais enregistré, mais le justificatif n'a pas pu être joint${refused ? ` : ${refused}` : "."}`);
}

export const deleteExpense = (expenseId: string) => call<{ success: boolean }>({ action: "delete_expense", expense_id: expenseId });

/** Lien temporaire (5 minutes) vers un justificatif du stockage privé. */
export async function receiptUrl(path: string): Promise<string> {
  const { data, error } = await supabase.storage.from(RECEIPTS_BUCKET).createSignedUrl(path, 300);
  if (error || !data?.signedUrl) throw new Error("Justificatif inaccessible.");
  return data.signedUrl;
}
