/**
 * Outil « set_prerequisite_decision » pour l'assistant : même opération que la modale
 * « Recueil des besoins » (fonction de base set_prerequisite_decision), sans valider le dossier.
 */
import { TRAINER_DECISION_CHOICES, type PrerequisiteDecision } from "./prerequisite-status.ts";

// deno-lint-ignore no-explicit-any
type Db = any;

const DECISIONS = TRAINER_DECISION_CHOICES.map((c) => c.value);
const ALIASES: Record<string, PrerequisiteDecision> = {
  valide: "admis", "validé": "admis", admis: "admis",
  repositionne: "reoriente", "repositionné": "reoriente", reoriente: "reoriente",
  refuse: "refuse", "refusé": "refuse",
};
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const PREREQUISITE_DECISION_MCP_TOOL = {
  name: "set_prerequisite_decision",
  description:
    "Record the trainer's decision on a participant's prerequisites (Qualiopi indicator 8) when the needs survey does not declare them all met. Writes decision, reason, today's date, the decider and the completed needs survey used as evidence on training_participants, and logs it. decision: admis (Validé), reoriente (Repositionné) or refuse (Refusé). reason is mandatory: base it on what the participant declared (job, experience). Replaces a previous decision and returns it as previous_decision. Does not validate the needs survey and sends no email. Get participant_id from query_database (training_participants).",
  inputSchema: {
    type: "object",
    properties: {
      participant_id: { type: "string", description: "training_participants id" },
      decision: { type: "string", enum: DECISIONS, description: "admis = Validé, reoriente = Repositionné, refuse = Refusé" },
      reason: { type: "string", description: "Short justification, mandatory (1000 characters max)" },
    },
    required: ["participant_id", "decision", "reason"],
  },
} as const;

export function normalizePrerequisiteDecisionInput(args: Record<string, unknown>): { participantId: string; decision: PrerequisiteDecision; reason: string } {
  const participantId = typeof args.participant_id === "string" ? args.participant_id.trim() : "";
  if (!UUID.test(participantId)) throw new Error("participant_id doit être un identifiant de participant valide");
  const decision = typeof args.decision === "string" ? ALIASES[args.decision.trim().toLowerCase()] : undefined;
  if (!decision) throw new Error(`decision doit valoir ${DECISIONS.join(", ")}`);
  const reason = typeof args.reason === "string" ? args.reason.trim() : "";
  if (!reason) throw new Error("reason (motif) est obligatoire");
  if (reason.length > 1000) throw new Error("reason (motif) : 1000 caractères maximum");
  return { participantId, decision, reason };
}

/** `decidedBy` : nom de la personne au nom de qui l'assistant agit (le serveur n'a pas de session). */
export async function setPrerequisiteDecisionTool(supabase: Db, args: Record<string, unknown>, decidedBy: string) {
  const input = normalizePrerequisiteDecisionInput(args);
  const by = decidedBy.trim();
  if (!by) throw new Error("Auteur de la décision inconnu");
  const { data, error } = await supabase.rpc("set_prerequisite_decision", {
    p_participant_id: input.participantId,
    p_decision: input.decision,
    p_reason: input.reason,
    p_validate_survey: false,
    p_decided_by: by,
  });
  if (error) throw new Error(error.message);
  return data;
}
