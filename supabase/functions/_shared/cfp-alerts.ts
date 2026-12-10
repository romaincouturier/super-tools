/**
 * Règle de l'alerte « CFP à soumettre » du récap quotidien (mail + app).
 * Événement actif, date limite entre aujourd'hui et J+21 inclus, CFP non soumis.
 */
export const CFP_ALERT_WINDOW_DAYS = 21;
export const CFP_URGENT_DAYS = 7;

const DAY_MS = 24 * 60 * 60 * 1000;
const dayUtc = (day: string) => Date.parse(`${day.slice(0, 10)}T00:00:00Z`);

export function cfpDaysUntil(deadline: string, today: string): number {
  return Math.round((dayUtc(deadline) - dayUtc(today)) / DAY_MS);
}

export function cfpAlertWindow(today: string): { from: string; to: string } {
  const from = today.slice(0, 10);
  return { from, to: new Date(dayUtc(from) + CFP_ALERT_WINDOW_DAYS * DAY_MS).toISOString().slice(0, 10) };
}

export function isCfpToSubmit(
  ev: { status?: string | null; cfp_deadline?: string | null; cfp_submitted_at?: string | null },
  today: string,
): boolean {
  if (ev.status !== "active" || !ev.cfp_deadline || ev.cfp_submitted_at) return false;
  const days = cfpDaysUntil(ev.cfp_deadline, today);
  return days >= 0 && days <= CFP_ALERT_WINDOW_DAYS;
}

/** « J-12 », ou « ⚠️ J-5 » à sept jours ou moins. */
export function cfpCountdownLabel(daysUntil: number): string {
  return `${daysUntil <= CFP_URGENT_DAYS ? "⚠️ " : ""}J-${daysUntil}`;
}

function safeHttpUrl(value: string | null | undefined): string | null {
  const url = (value ?? "").trim();
  return /^https?:\/\/\S+$/i.test(url) ? url : null;
}

/** Lien du CFP s'il existe, sinon celui de l'événement. */
export function cfpAlertLink(ev: { cfpUrl?: string | null; eventUrl?: string | null }): string | null {
  return safeHttpUrl(ev.cfpUrl) ?? safeHttpUrl(ev.eventUrl);
}

/** « 12 mars 2027, Lyon » : date de l'événement suivie du lieu s'il est connu. */
export function cfpEventLabel(ev: { eventDate: string; location?: string | null }): string {
  const date = new Date(dayUtc(ev.eventDate)).toLocaleDateString("fr-FR", {
    day: "numeric", month: "long", year: "numeric", timeZone: "UTC",
  });
  const place = (ev.location ?? "").trim();
  return place ? `${date}, ${place}` : date;
}
