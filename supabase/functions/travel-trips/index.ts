import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { z } from "https://esm.sh/zod@3.25.76";
import { handleCorsPreflightIfNeeded, createJsonResponse, createErrorResponse } from "../_shared/cors.ts";
import { requireStaff } from "../_shared/cron-auth.ts";
import { getSupabaseClient } from "../_shared/supabase-client.ts";
import { getCalendarAccessToken, googleCalendarApi } from "../_shared/google-calendar-client.ts";
import {
  cancelTrip, deleteExpense, getDossierTravel, markNoTravel, retryCalendar, saveExpense, saveTrip, setTripItem,
  validateTrip, TravelError, type Actor, type TravelDeps,
} from "../_shared/travel-trips.ts";

/**
 * Déplacements d'un dossier (formation, mission, événement) : lecture et écritures de l'interface.
 * Réservé à l'équipe. N'envoie aucun email ; l'agenda touché est celui de la personne connectée.
 */
const Body = z.object({
  action: z.enum(["dossier", "save", "no_travel", "cancel", "validate", "sync_calendar", "set_item", "save_expense", "delete_expense"]),
  entity_type: z.enum(["mission", "training", "event"]).optional(),
  entity_id: z.string().uuid().optional(),
  trip_id: z.string().uuid().optional(),
  expense_id: z.string().uuid().optional(),
  item_id: z.string().uuid().optional(),
  done: z.boolean().optional(),
  start_date: z.string().optional(),
  end_date: z.string().optional(),
  trip: z.record(z.unknown()).optional(),
  expense: z.record(z.unknown()).optional(),
});

const deps: TravelDeps = {
  calendar: async (db, userId) => googleCalendarApi(await getCalendarAccessToken(db, userId)),
};

serve(async (req) => {
  const cors = handleCorsPreflightIfNeeded(req);
  if (cors) return cors;
  try {
    const user = await requireStaff(req);
    if (!user) return createErrorResponse("Accès réservé à l'équipe.", 403);
    const parsed = Body.safeParse(await req.json().catch(() => null));
    if (!parsed.success) return createJsonResponse({ error: "Demande invalide.", fields: parsed.error.flatten().fieldErrors }, 400);
    const b = parsed.data;
    const db = getSupabaseClient();
    const actor: Actor = { userId: user.id, email: user.email ?? null, source: "interface" };
    const need = <T>(v: T | undefined, what: string): T => { if (v === undefined) throw new TravelError(`${what} requis.`); return v; };

    switch (b.action) {
      case "dossier":
        return createJsonResponse(await getDossierTravel(db, need(b.entity_type, "Dossier"), need(b.entity_id, "Dossier")));
      case "save":
        return createJsonResponse(await saveTrip(db, deps, actor, { ...(b.trip ?? {}), id: b.trip_id, entity_type: b.entity_type, entity_id: b.entity_id }));
      case "no_travel":
        return createJsonResponse(await markNoTravel(db, deps, actor, { trip_id: b.trip_id, entity_type: b.entity_type, entity_id: b.entity_id, start_date: b.start_date, end_date: b.end_date }));
      case "cancel":
        return createJsonResponse(await cancelTrip(db, deps, actor, need(b.trip_id, "Déplacement")));
      case "validate":
        return createJsonResponse(await validateTrip(db, deps, actor, need(b.trip_id, "Déplacement")));
      case "sync_calendar":
        return createJsonResponse(await retryCalendar(db, deps, actor, need(b.trip_id, "Déplacement")));
      case "set_item":
        return createJsonResponse(await setTripItem(db, deps, actor, { item_id: need(b.item_id, "Point"), done: need(b.done, "État") }));
      case "save_expense":
        return createJsonResponse({ expense: await saveExpense(db, actor, { ...(b.expense ?? {}), id: b.expense_id, trip_id: b.trip_id }) });
      case "delete_expense":
        await deleteExpense(db, actor, need(b.expense_id, "Frais"));
        return createJsonResponse({ success: true });
    }
  } catch (error) {
    // Demande refusée par une règle métier : message lisible, sans alerte technique.
    if (error instanceof TravelError) return createJsonResponse({ error: error.message });
    return createErrorResponse(error instanceof Error ? error.message : "Erreur inconnue", 500, { cause: error, fn: "travel-trips" });
  }
});
