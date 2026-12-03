/**
 * Témoignages exposés au connecteur MCP : versement d'une interview depuis un
 * transcript existant et listing. Même logique que l'import vidéo
 * (poll-drive-testimonials) : champs déduits du nom de fichier Drive, analyse
 * IA seulement pour les champs manquants, statut pending_review, aucune
 * publication automatique.
 */
import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.49.4";

type Supabase = SupabaseClient;
type Meta = { client_name: string; company: string; service_type: string };

export const TESTIMONIAL_STATUSES = ["pending_review", "published", "rejected"] as const;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const COLS = "id, client_name, company, service_type, status, drive_file_id, drive_file_name, source_transcript_id, created_at";

function optStr(v: unknown, field: string): string | null {
  if (v === undefined || v === null) return null;
  if (typeof v !== "string") throw new Error(`${field} must be a string`);
  return v.trim() || null;
}

export type TestimonialDeps = {
  parseFilename: (name: string) => Meta;
  extractMeta: (text: string) => Promise<Meta>;
};

export async function createTestimonialFromTranscript(
  supabase: Supabase,
  args: Record<string, unknown>,
  deps: TestimonialDeps,
) {
  const transcriptId = args.transcript_id;
  if (typeof transcriptId !== "string" || !UUID.test(transcriptId)) throw new Error("transcript_id must be a UUID");
  const status = optStr(args.status, "status") ?? "pending_review";
  if (!TESTIMONIAL_STATUSES.includes(status as typeof TESTIMONIAL_STATUSES[number])) {
    throw new Error(`status must be one of: ${TESTIMONIAL_STATUSES.join(", ")}`);
  }

  const { data: t, error: tErr } = await supabase
    .from("transcripts")
    .select("id, source, title, external_id, raw_text, status")
    .eq("id", transcriptId)
    .maybeSingle();
  if (tErr) throw new Error(tErr.message);
  if (!t) throw new Error("Transcript not found");
  if (t.status !== "ready") throw new Error(`Transcript is not ready (status: ${t.status})`);
  const raw = typeof t.raw_text === "string" ? t.raw_text.trim() : "";
  if (!raw) throw new Error("Transcript has no text");

  const isDrive = t.source === "google_drive";
  const driveFileId = optStr(args.drive_file_id, "drive_file_id") ?? (isDrive ? (t.external_id as string | null) : null);
  const driveFileName = optStr(args.drive_file_name, "drive_file_name") ?? (isDrive ? (t.title as string | null) : null);

  const { data: byTranscript, error: e1 } = await supabase.from("testimonials").select(COLS).eq("source_transcript_id", transcriptId).limit(1);
  if (e1) throw new Error(e1.message);
  if (byTranscript?.length) return { status: "already_exists", reason: "transcript", testimonial: byTranscript[0] };
  if (driveFileId) {
    const { data: byDrive, error: e2 } = await supabase.from("testimonials").select(COLS).eq("drive_file_id", driveFileId).limit(1);
    if (e2) throw new Error(e2.message);
    if (byDrive?.length) return { status: "already_exists", reason: "drive_file_id", testimonial: byDrive[0] };
  }

  const fromName = deps.parseFilename(driveFileName ?? "");
  const given = {
    client_name: optStr(args.client_name, "client_name") ?? fromName.client_name,
    company: optStr(args.company, "company") ?? fromName.company,
    service_type: optStr(args.service_type, "service_type") ?? fromName.service_type,
  };
  const ai = given.client_name && given.company && given.service_type
    ? { client_name: "", company: "", service_type: "" }
    : await deps.extractMeta(raw);
  const meta = {
    client_name: given.client_name || ai.client_name || null,
    company: given.company || ai.company || null,
    service_type: given.service_type || ai.service_type || null,
  };

  const { data: created, error } = await supabase
    .from("testimonials")
    .insert({
      ...meta,
      raw_transcript: raw,
      reviewer_notes: optStr(args.reviewer_notes, "reviewer_notes"),
      video_url: optStr(args.video_url, "video_url"),
      drive_file_id: driveFileId,
      drive_file_name: driveFileName,
      status,
      published_at: status === "published" ? new Date().toISOString() : null,
      source_transcript_id: transcriptId,
      metadata: { source: "mcp", transcript_id: transcriptId },
    })
    .select("id, client_name, company, status")
    .single();
  if (error) throw new Error(error.message);
  return { status: "created", testimonial: created };
}

export async function listTestimonials(supabase: Supabase, args: Record<string, unknown>) {
  const limit = Math.min(Math.max(Number(args.limit) || 50, 1), 200);
  let q = supabase.from("testimonials").select(COLS).order("created_at", { ascending: false }).limit(limit);
  const status = optStr(args.status, "status");
  if (status) q = q.eq("status", status);
  const company = optStr(args.company, "company");
  if (company) q = q.ilike("company", `%${company.replace(/[%_]/g, " ")}%`);
  const since = optStr(args.since, "since");
  if (since) q = q.gte("created_at", since);
  const { data, error } = await q;
  if (error) throw new Error(error.message);
  return { count: data?.length ?? 0, testimonials: data ?? [] };
}
