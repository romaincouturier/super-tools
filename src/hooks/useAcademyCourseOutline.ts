import { useQuery } from "@tanstack/react-query";
import { fetchAcademyCourseOutline } from "@/services/academyCourseOutline";

export function useAcademyCourseOutline(courseId: string | undefined) {
  return useQuery({
    queryKey: ["academy-course-outline", courseId],
    enabled: !!courseId,
    queryFn: () => fetchAcademyCourseOutline(courseId!),
    staleTime: 5 * 60 * 1000,
  });
}
