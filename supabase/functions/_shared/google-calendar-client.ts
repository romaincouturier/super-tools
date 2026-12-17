/**
 * Accès à l'agenda Google d'un membre de l'équipe : création, modification et suppression
 * d'un événement personnel. Aucun invité, aucun lien Meet, aucune notification à des tiers.
 */
import { refreshGoogleAccessToken } from "./google-oauth.ts";
import type { CalendarApi, CalendarSlot } from "./travel-rules.ts";

const EVENTS_URL = "https://www.googleapis.com/calendar/v3/calendars/primary/events";
export const CALENDAR_NOT_CONNECTED = "Google Agenda n'est pas connecté : connectez votre agenda puis relancez.";
export const CALENDAR_UNAVAILABLE = "Google Agenda ne répond pas ou l'accès a expiré : réessayez, sinon reconnectez votre agenda.";

// deno-lint-ignore no-explicit-any
type Db = any;

/** Jeton d'accès valide de l'utilisateur, rafraîchi au besoin. Lève un message lisible sinon. */
export async function getCalendarAccessToken(db: Db, userId: string | null): Promise<string> {
  if (!userId) throw new Error(CALENDAR_NOT_CONNECTED);
  let table = "google_tokens";
  let { data: row } = await db.from(table).select("*").eq("user_id", userId).maybeSingle();
  if (!row) {
    table = "google_calendar_tokens";
    ({ data: row } = await db.from(table).select("*").eq("user_id", userId).maybeSingle());
  }
  if (!row) throw new Error(CALENDAR_NOT_CONNECTED);
  if (new Date(row.token_expires_at) > new Date(Date.now() + 60000)) return row.access_token;
  if (!row.refresh_token) throw new Error(CALENDAR_UNAVAILABLE);
  try {
    const { accessToken } = await refreshGoogleAccessToken(row.refresh_token);
    await db.from(table)
      .update({ access_token: accessToken, token_expires_at: new Date(Date.now() + 3600 * 1000).toISOString(), updated_at: new Date().toISOString() })
      .eq("user_id", userId);
    return accessToken;
  } catch (e) {
    console.error("[google-calendar-client] refresh:", e instanceof Error ? e.message : e);
    throw new Error(CALENDAR_UNAVAILABLE);
  }
}

/** Corps d'événement : heure locale Europe/Paris, sans invité ni visioconférence. */
export function slotToEvent(slot: CalendarSlot): Record<string, unknown> {
  const at = (dt: string) => ({ dateTime: `${dt.slice(0, 16)}:00`, timeZone: "Europe/Paris" });
  return {
    summary: slot.summary,
    description: slot.description || "",
    location: slot.location || "",
    start: at(slot.start),
    end: at(slot.end),
    status: "confirmed",
    reminders: slot.popup ? { useDefault: false, overrides: [{ method: "popup", minutes: 0 }] } : { useDefault: true },
  };
}

async function call(token: string, method: string, url: string, body?: unknown): Promise<Response> {
  return await fetch(`${url}?sendUpdates=none`, {
    method,
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

async function fail(res: Response, what: string): Promise<never> {
  const text = await res.text().catch(() => "");
  console.error(`[google-calendar-client] ${what} ${res.status}: ${text.slice(0, 300)}`);
  if (res.status === 401 || res.status === 403) throw new Error(CALENDAR_UNAVAILABLE);
  throw new Error(`Google Agenda a refusé l'opération (${res.status}).`);
}

export function googleCalendarApi(token: string): CalendarApi {
  const create = async (slot: CalendarSlot): Promise<string> => {
    const res = await call(token, "POST", EVENTS_URL, slotToEvent(slot));
    if (!res.ok) return await fail(res, "create");
    return (await res.json()).id as string;
  };
  return {
    create,
    async update(eventId, slot) {
      const res = await call(token, "PATCH", `${EVENTS_URL}/${encodeURIComponent(eventId)}`, slotToEvent(slot));
      if (res.status === 404 || res.status === 410) { await res.body?.cancel(); return await create(slot); }
      if (!res.ok) return await fail(res, "update");
      await res.body?.cancel();
      return eventId;
    },
    async remove(eventId) {
      const res = await call(token, "DELETE", `${EVENTS_URL}/${encodeURIComponent(eventId)}`);
      await res.body?.cancel();
      if (!res.ok && res.status !== 404 && res.status !== 410) await fail(res, "delete");
    },
  };
}
