/**
 * Outils MCP update_event (patch partiel, réponse avant/après) et create_event.
 */
import type { AuditFn, Supabase } from "./mission-tools.ts";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/;
const COLUMNS =
  "id, title, description, summary_notes, notes, status, cancellation_reason, event_date, event_time, event_end_time, location, location_type, event_type, event_url, cfp_deadline, cfp_url, cfp_submitted_at, private_group_url, updated_at";

const NULLABLE_TEXT = ["description", "summary_notes", "notes", "cancellation_reason", "location", "event_url", "cfp_url", "private_group_url"] as const;
const TIMESTAMP_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:?\d{2})$/;

/** cfp_deadline : date ou null. cfp_submitted_at : date (midi UTC), horodatage ISO ou null. */
function cfpFields(input: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  if (input.cfp_deadline !== undefined) {
    if (input.cfp_deadline !== null && !DATE_RE.test(String(input.cfp_deadline))) {
      throw new Error("cfp_deadline doit être au format YYYY-MM-DD ou null");
    }
    out.cfp_deadline = input.cfp_deadline;
  }
  if (input.cfp_submitted_at !== undefined) {
    const v = input.cfp_submitted_at === null ? null : String(input.cfp_submitted_at);
    if (v !== null && !DATE_RE.test(v) && !(TIMESTAMP_RE.test(v) && !Number.isNaN(Date.parse(v)))) {
      throw new Error("cfp_submitted_at doit être une date YYYY-MM-DD, un horodatage ISO ou null");
    }
    out.cfp_submitted_at = v && DATE_RE.test(v) ? `${v}T12:00:00Z` : v;
  }
  return out;
}

const ENUMS: Record<string, string[]> = {
  status: ["active", "cancelled"],
  location_type: ["physical", "visio"],
  event_type: ["internal", "external"],
};

export async function updateEvent(
  supabase: Supabase,
  eventId: string,
  input: Record<string, unknown>,
  audit: AuditFn,
): Promise<string> {
  const id = (eventId || "").trim();
  if (!UUID_RE.test(id)) throw new Error("event_id doit être un UUID");

  const { data: existing } = await (supabase as any).from("events").select(COLUMNS).eq("id", id).maybeSingle();
  if (!existing) throw new Error("Événement introuvable");

  const patch: Record<string, unknown> = {};
  if (input.title !== undefined) {
    const t = String(input.title ?? "").trim();
    if (!t) throw new Error("title ne peut pas être vide");
    patch.title = t;
  }
  for (const k of NULLABLE_TEXT) {
    if (input[k] === undefined) continue;
    patch[k] = input[k] === null ? null : String(input[k]).trim() || null;
  }
  for (const [k, allowed] of Object.entries(ENUMS)) {
    if (input[k] === undefined) continue;
    if (!allowed.includes(String(input[k]))) throw new Error(`${k} doit valoir : ${allowed.join(", ")}`);
    patch[k] = input[k];
  }
  if (input.event_date !== undefined) {
    if (!DATE_RE.test(String(input.event_date))) throw new Error("event_date doit être au format YYYY-MM-DD");
    patch.event_date = input.event_date;
  }
  for (const k of ["event_time", "event_end_time"] as const) {
    if (input[k] === undefined) continue;
    if (input[k] !== null && !TIME_RE.test(String(input[k]))) throw new Error(`${k} doit être au format HH:MM ou null`);
    patch[k] = input[k];
  }
  Object.assign(patch, cfpFields(input));
  const unknown = Object.keys(input).filter((k) => !(k in patch) && input[k] !== undefined);
  if (unknown.length) throw new Error(`Champs non modifiables : ${unknown.join(", ")}`);
  if (Object.keys(patch).length === 0) throw new Error("Aucun champ à modifier");

  const start = (patch.event_time ?? existing.event_time) as string | null;
  const end = (patch.event_end_time ?? existing.event_end_time) as string | null;
  if (start && end && end < start) throw new Error("event_end_time ne peut pas précéder event_time");

  await audit(`update_event ${id}: ${Object.keys(patch).join(", ")}`);
  const { data: updated, error } = await (supabase as any).from("events").update(patch).eq("id", id).select(COLUMNS).single();
  if (error) throw new Error(error.message);

  return JSON.stringify({
    saved: true,
    before: existing,
    event: updated,
    hint: "Seuls les champs fournis ont été modifiés. L'événement ne peut pas être supprimé depuis ici.",
  });
}

const CREATE_FIELDS = [
  "title", "event_date", "event_time", "event_end_time", "location", "location_type", "event_type",
  "description", "notes", "event_url", "cfp_deadline", "cfp_url", "cfp_submitted_at",
];

/** Crée un événement actif. `userId` devient son auteur. */
export async function createEvent(
  supabase: Supabase,
  input: Record<string, unknown>,
  userId: string,
  audit: AuditFn,
): Promise<string> {
  const unknown = Object.keys(input).filter((k) => input[k] !== undefined && !CREATE_FIELDS.includes(k));
  if (unknown.length) throw new Error(`Champs non reconnus : ${unknown.join(", ")}`);

  const title = String(input.title ?? "").trim();
  if (!title) throw new Error("title est obligatoire");
  if (!DATE_RE.test(String(input.event_date ?? ""))) throw new Error("event_date est obligatoire, au format YYYY-MM-DD");

  const row: Record<string, unknown> = { title, event_date: input.event_date, status: "active", created_by: userId };
  for (const k of ["description", "notes", "location", "event_url", "cfp_url"] as const) {
    const v = input[k] == null ? "" : String(input[k]).trim();
    if (v) row[k] = v;
  }
  for (const k of ["location_type", "event_type"] as const) {
    if (input[k] == null) continue;
    if (!ENUMS[k].includes(String(input[k]))) throw new Error(`${k} doit valoir : ${ENUMS[k].join(", ")}`);
    row[k] = input[k];
  }
  for (const k of ["event_time", "event_end_time"] as const) {
    if (input[k] == null) continue;
    if (!TIME_RE.test(String(input[k]))) throw new Error(`${k} doit être au format HH:MM`);
    row[k] = input[k];
  }
  if (row.event_time && row.event_end_time && (row.event_end_time as string) < (row.event_time as string)) {
    throw new Error("event_end_time ne peut pas précéder event_time");
  }
  for (const [k, v] of Object.entries(cfpFields(input))) if (v !== null) row[k] = v;
  // Un CFP n'a de sens que pour un événement externe : c'est aussi ce qui affiche le bloc CFP sur la fiche.
  if (!row.event_type && (row.cfp_deadline || row.cfp_url)) row.event_type = "external";

  await audit(`create_event ${title} (${row.event_date})`);
  const { data, error } = await (supabase as any).from("events").insert(row).select(COLUMNS).single();
  if (error) throw new Error(error.message);

  return JSON.stringify({
    saved: true,
    event: data,
    hint: "Événement créé. Utiliser update_event pour le modifier (cfp_deadline, cfp_url, cfp_submitted_at inclus).",
  });
}
