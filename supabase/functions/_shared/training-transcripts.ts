/**
 * Rattachement transcript → formation pour le connecteur MCP.
 * Reproduit link_transcript_to_training (RPC de l'app) : ligne
 * training_transcripts + journal activity_logs « training_transcript_linked ».
 */
import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.49.4";

export const TRAINING_LINK_ACTION = "training_transcript_linked";

export function trainingLinkRow(trainingId: string, transcriptId: string, userId: string) {
  return { training_id: trainingId, transcript_id: transcriptId, created_by: userId };
}

/** Mêmes champs que le journal écrit par la RPC ; sans JWT, l'email vaut « mcp ». */
export function trainingLinkLog(trainingId: string, transcriptId: string, linkId: string, userId: string) {
  return {
    action_type: TRAINING_LINK_ACTION,
    recipient_email: "mcp",
    user_id: userId,
    details: { training_id: trainingId, transcript_id: transcriptId, link_id: linkId },
  };
}

export async function linkTranscriptToTraining(
  supabase: SupabaseClient,
  userId: string | null,
  trainingId: string,
  transcriptId: string,
) {
  if (!userId) throw new Error("No authorized MCP user configured");
  const { data: training, error: tErr } = await supabase
    .from("trainings").select("id, training_name, start_date").eq("id", trainingId).maybeSingle();
  if (tErr) throw new Error(tErr.message);
  if (!training) throw new Error("Training not found");
  const { data: link, error } = await supabase
    .from("training_transcripts").insert(trainingLinkRow(trainingId, transcriptId, userId)).select("id").single();
  if (error) throw new Error(error.message);
  const { error: logErr } = await supabase
    .from("activity_logs").insert(trainingLinkLog(trainingId, transcriptId, link.id as string, userId));
  if (logErr) throw new Error(logErr.message);
  return { training, link_id: link.id as string };
}
