import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  fetchCrmLinkCandidates,
  fetchTrainingCrmLink,
  fetchTrainingLinkProposals,
  saveTrainingCrmLink,
} from "@/services/trainingCrmLink";

export function useTrainingCrmLink(trainingId: string) {
  return useQuery({ queryKey: ["training-crm-link", trainingId], queryFn: () => fetchTrainingCrmLink(trainingId) });
}

export function useCrmLinkCandidates(enabled = true) {
  return useQuery({ queryKey: ["crm-link-candidates"], queryFn: fetchCrmLinkCandidates, staleTime: 5 * 60 * 1000, enabled });
}

export function useTrainingLinkProposals(enabled: boolean) {
  const candidates = useCrmLinkCandidates(enabled);
  const proposals = useQuery({
    queryKey: ["training-crm-link-proposals"],
    queryFn: () => fetchTrainingLinkProposals(candidates.data!),
    enabled: enabled && !!candidates.data,
  });
  return { ...proposals, isLoading: candidates.isLoading || proposals.isLoading, error: candidates.error ?? proposals.error };
}

export function useSaveTrainingCrmLink() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: { trainingId: string; cardId: string | null; quoteId: string | null; source: "manual" | "suggestion" }) =>
      saveTrainingCrmLink(input.trainingId, input.cardId, input.quoteId, input.source),
    onSuccess: (_data, input) => {
      queryClient.invalidateQueries({ queryKey: ["training-crm-link", input.trainingId] });
      queryClient.invalidateQueries({ queryKey: ["training-crm-link-proposals"] });
    },
  });
}
