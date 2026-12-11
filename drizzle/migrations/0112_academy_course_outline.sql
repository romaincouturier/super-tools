CREATE OR REPLACE FUNCTION public.get_academy_course_outline(p_course_id uuid)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT jsonb_build_object(
    'modules', COALESCE(jsonb_agg(jsonb_build_object('title', m.title, 'position', m.position) ORDER BY m.position, m.created_at), '[]'::jsonb),
    'lesson_count', COALESCE(SUM((SELECT count(*) FROM public.lms_lessons l WHERE l.module_id = m.id)), 0)::int
  )
  FROM public.lms_courses c
  JOIN public.lms_modules m ON m.course_id = c.id
  WHERE c.id = p_course_id
    AND c.status = 'published'
    AND c.access_type = 'gratuit'
    AND m.is_special_section = false;
$$;

COMMENT ON FUNCTION public.get_academy_course_outline(uuid) IS 'Sommaire public d''un cours gratuit publié pour la page d''inscription Academy : titre et position des modules (hors sections spéciales) et nombre de leçons. Ne renvoie jamais de contenu de leçon ; liste vide pour tout autre cours.';

REVOKE ALL ON FUNCTION public.get_academy_course_outline(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_academy_course_outline(uuid) TO anon, authenticated, service_role;