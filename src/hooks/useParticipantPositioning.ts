import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  fetchParticipantPositioning,
  savePrerequisiteDecision,
  type PrerequisiteDecisionInput,
} from "@/services/participantPositioning";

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
