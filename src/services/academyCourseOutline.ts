import { supabase } from "@/integrations/supabase/client";

export type AcademyCourseOutline = {
  modules: { title: string; position: number }[];
  lessonCount: number;
};

/** Sommaire public d'un cours gratuit publié : modules (hors sections spéciales) et nombre de leçons. Vide pour tout autre cours. */
export async function fetchAcademyCourseOutline(courseId: string): Promise<AcademyCourseOutline> {
  const { data, error } = await supabase.rpc("get_academy_course_outline", { p_course_id: courseId });
  if (error) throw error;
  const raw = (data ?? {}) as { modules?: { title: string; position: number }[]; lesson_count?: number };
  return { modules: raw.modules ?? [], lessonCount: raw.lesson_count ?? 0 };
}
