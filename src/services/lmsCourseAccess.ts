import { supabase } from "@/integrations/supabase/client";

/**
 * La personne connectée peut-elle ouvrir ce cours (équipe, ou rattachée à ce
 * cours publié) ? La règle vit en base (`lms_can_read_course`), la même que
 * celle qui filtre le contenu : l'écran ne la recalcule pas.
 */
export async function fetchCanReadCourse(courseId: string): Promise<boolean> {
  const { data, error } = await supabase.rpc("lms_can_read_course", { _course_id: courseId });
  if (error) throw error;
  return data === true;
}
