import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  fetchParticipantPositioning,
  recordPrerequisiteDecision,
  savePrerequisiteDecision,
  type PrerequisiteDecisionInput,
} from "@/services/participantPositioning";
import type { PrerequisiteDecision } from "../../supabase/functions/_shared/prerequisite-status";

export function useParticipantPositioning(participantId: string, trainingId: string, enabled: boolean) {
  return useQuery({
    queryKey: ["participant-positioning", participantId, trainingId],
    queryFn: () => fetchParticipantPositioning(participantId, trainingId),
    enabled,
  });
}

export function useSavePrerequisiteDecision(participantId: string, trainingId: string, participantEmail: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: PrerequisiteDecisionInput) => savePrerequisiteDecision(participantId, trainingId, participantEmail, input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["participant-positioning", participantId, trainingId] }),
  });
}

/** Décision prise depuis la modale « Recueil des besoins », avec ou sans validation du dossier. */
export function useRecordPrerequisiteDecision(participantId: string, trainingId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: { decision: PrerequisiteDecision; reason: string; validateSurvey: boolean }) =>
      recordPrerequisiteDecision(participantId, input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["participant-positioning", participantId, trainingId] }),
  });
}
