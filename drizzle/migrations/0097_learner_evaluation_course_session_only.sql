CREATE OR REPLACE FUNCTION public.learner_evaluation_course_id(p_email text, p_lms_course_id uuid)
 RETURNS integer
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT COALESCE(ff.learndash_course_id, fc.learndash_course_id)
  FROM public.training_participants tp
  JOIN public.trainings t ON t.id = tp.training_id
  LEFT JOIN public.formation_formulas ff ON ff.id = tp.formula_id
  LEFT JOIN public.formation_configs fc ON fc.id = t.catalog_id
  WHERE lower(tp.email) = lower(p_email)
    AND (lower(p_email) = lower(auth.jwt() ->> 'email') OR public.is_staff_user())
    AND t.supports_lms_course_id = p_lms_course_id
    AND COALESCE(ff.learndash_course_id, fc.learndash_course_id) IS NOT NULL
  ORDER BY tp.added_at DESC
  LIMIT 1
$function$;

REVOKE EXECUTE ON FUNCTION public.learner_evaluation_course_id(text, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.learner_evaluation_course_id(text, uuid) TO authenticated, service_role;