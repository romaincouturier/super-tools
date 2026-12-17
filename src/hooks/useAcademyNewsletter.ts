import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { hasAnsweredNewsletterConsent, recordNewsletterConsent } from "@/services/academyNewsletter";

/** Réponse à la case newsletter. Un échec ne remonte jamais à l'écran : l'inscription ne dépend pas de lui. */
export function useNewsletterConsent() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: recordNewsletterConsent,
    onError: (error) => console.warn("[newsletter] Réponse non enregistrée", error),
    onSettled: (_data, _error, input) => queryClient.invalidateQueries({ queryKey: ["academy-newsletter-answered", input.courseId] }),
  });
}

/** true tant que la personne n'a pas répondu à la case newsletter de ce cours. */
export function useNewsletterPromptDue(courseId: string | undefined, email: string | undefined, enabled: boolean) {
  return useQuery({
    queryKey: ["academy-newsletter-answered", courseId, email],
    enabled: enabled && !!courseId && !!email,
    queryFn: async () => !(await hasAnsweredNewsletterConsent(courseId!, email!)),
    staleTime: Infinity,
  });
}
