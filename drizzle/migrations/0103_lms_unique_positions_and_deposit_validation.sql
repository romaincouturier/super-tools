-- 1. Renumber lessons in modules that hold duplicate positions (validated tie order).
UPDATE public.lms_lessons l
SET position = r.new_pos
FROM (
  SELECT id,
    (min(position) OVER (PARTITION BY module_id)
     + row_number() OVER (
         PARTITION BY module_id
         ORDER BY position,
           CASE
             WHEN title ILIKE 'Définir votre projet%' OR title ILIKE 'Exemples d_usages%' OR title ILIKE 'Les modèles conversationnels%' THEN 1
             ELSE 0
           END,
           created_at, id) - 1)::integer AS new_pos
  FROM public.lms_lessons
) r
WHERE r.id = l.id
  AND l.position IS DISTINCT FROM r.new_pos
  AND l.module_id IN (SELECT module_id FROM public.lms_lessons GROUP BY module_id, position HAVING count(*) > 1);

-- 2. Renumber modules in courses that hold duplicate positions.
UPDATE public.lms_modules m
SET position = r.new_pos
FROM (
  SELECT id,
    (min(position) OVER (PARTITION BY course_id)
     + row_number() OVER (
         PARTITION BY course_id
         ORDER BY position,
           CASE WHEN title ILIKE '%Parcours utilisateur%' THEN 1 ELSE 0 END,
           created_at, id) - 1)::integer AS new_pos
  FROM public.lms_modules
) r
WHERE r.id = m.id
  AND m.position IS DISTINCT FROM r.new_pos
  AND m.course_id IN (SELECT course_id FROM public.lms_modules GROUP BY course_id, position HAVING count(*) > 1);

-- 3. Uniqueness, checked at the end of the transaction so atomic reorders can swap positions.
ALTER TABLE public.lms_lessons
  ADD CONSTRAINT lms_lessons_module_position_key UNIQUE (module_id, position) DEFERRABLE INITIALLY DEFERRED;
ALTER TABLE public.lms_modules
  ADD CONSTRAINT lms_modules_course_position_key UNIQUE (course_id, position) DEFERRABLE INITIALLY DEFERRED;

-- 4. A new row landing on a taken position goes to the end instead of failing.
CREATE OR REPLACE FUNCTION public.lms_lessons_free_position()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF NEW.position IS NULL OR EXISTS (
    SELECT 1 FROM public.lms_lessons WHERE module_id = NEW.module_id AND position = NEW.position
  ) THEN
    SELECT coalesce(max(position), -1) + 1 INTO NEW.position FROM public.lms_lessons WHERE module_id = NEW.module_id;
  END IF;
  RETURN NEW;
END $$;

CREATE OR REPLACE FUNCTION public.lms_modules_free_position()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF NEW.position IS NULL OR EXISTS (
    SELECT 1 FROM public.lms_modules WHERE course_id = NEW.course_id AND position = NEW.position
  ) THEN
    SELECT coalesce(max(position), -1) + 1 INTO NEW.position FROM public.lms_modules WHERE course_id = NEW.course_id;
  END IF;
  RETURN NEW;
END $$;

CREATE TRIGGER trg_lms_lessons_free_position BEFORE INSERT ON public.lms_lessons
  FOR EACH ROW EXECUTE FUNCTION public.lms_lessons_free_position();
CREATE TRIGGER trg_lms_modules_free_position BEFORE INSERT ON public.lms_modules
  FOR EACH ROW EXECUTE FUNCTION public.lms_modules_free_position();

-- 5. Atomic reorders, caller rights (RLS decides who may write).
CREATE OR REPLACE FUNCTION public.reorder_lms_lessons(p_items jsonb)
RETURNS void LANGUAGE sql SECURITY INVOKER SET search_path = public AS $$
  UPDATE public.lms_lessons l
  SET position = (x->>'position')::integer
  FROM jsonb_array_elements(p_items) x
  WHERE l.id = (x->>'id')::uuid AND l.position IS DISTINCT FROM (x->>'position')::integer;
$$;

CREATE OR REPLACE FUNCTION public.reorder_lms_modules(p_items jsonb)
RETURNS void LANGUAGE sql SECURITY INVOKER SET search_path = public AS $$
  UPDATE public.lms_modules m
  SET position = (x->>'position')::integer
  FROM jsonb_array_elements(p_items) x
  WHERE m.id = (x->>'id')::uuid AND m.position IS DISTINCT FROM (x->>'position')::integer;
$$;

REVOKE EXECUTE ON FUNCTION public.reorder_lms_lessons(jsonb) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.reorder_lms_modules(jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.reorder_lms_lessons(jsonb) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.reorder_lms_modules(jsonb) TO authenticated, service_role;

-- 6. Lessons with a work deposit but no validation: mark completed at the first deposit date.
INSERT INTO public.lms_progress (course_id, lesson_id, learner_email, status, completed_at)
SELECT DISTINCT ON (d.lesson_id, lower(d.learner_email))
  d.course_id, d.lesson_id, d.learner_email, 'completed', d.created_at
FROM public.lms_work_deposits d
JOIN public.lms_lessons l ON l.id = d.lesson_id
WHERE d.learner_email IS NOT NULL
  AND d.course_id IS NOT NULL
  AND NOT EXISTS (
    SELECT 1 FROM public.lms_progress p
    WHERE p.lesson_id = d.lesson_id AND lower(p.learner_email) = lower(d.learner_email)
  )
ORDER BY d.lesson_id, lower(d.learner_email), d.created_at
ON CONFLICT (lesson_id, learner_email) DO NOTHING;