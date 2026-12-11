import { useQuery } from "@tanstack/react-query";
import { fetchCanReadCourse } from "@/services/lmsCourseAccess";

/**
 * `denied` n'est vrai que sur un refus explicite de la base. Une erreur ou une
 * réponse en attente ne bloque pas l'écran : le contenu reste de toute façon
 * filtré en base.
 */
export function useCourseAccess(courseId: string | undefined, enabled = true) {
  const query = useQuery({
    queryKey: ["lms-course-access", courseId],
    enabled: !!courseId && enabled,
    staleTime: 0,
    refetchOnMount: "always",
    retry: 1,
    queryFn: () => fetchCanReadCourse(courseId!),
  });
  return { denied: query.data === false, isLoading: query.isLoading };
}
