-- Cours dont la personne connectée peut lire le contenu : cours publiés auxquels
-- elle est rattachée. Le rattachement n'est pas recopié : il vient de
-- learner_community_course_ids() (inscription ou participation à une session
-- dont le cours est le support), elle-même fondée sur get_learner_email().
CREATE OR REPLACE FUNCTION public.lms_readable_course_ids()
RETURNS SETOF uuid
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT c.id
  FROM public.lms_courses c
  WHERE c.status = 'published'
    AND c.id IN (SELECT public.learner_community_course_ids());
$$;

REVOKE ALL ON FUNCTION public.lms_readable_course_ids() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.lms_readable_course_ids() TO authenticated, service_role;

-- Réponse unique pour les écrans : la personne connectée peut-elle ouvrir ce cours ?
CREATE OR REPLACE FUNCTION public.lms_can_read_course(_course_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT public.is_staff_user()
      OR _course_id IN (SELECT public.lms_readable_course_ids());
$$;

REVOKE ALL ON FUNCTION public.lms_can_read_course(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.lms_can_read_course(uuid) TO authenticated, service_role;

-- Modules
DROP POLICY IF EXISTS anon_read_modules ON public.lms_modules;
DROP POLICY IF EXISTS auth_read_modules ON public.lms_modules;
CREATE POLICY auth_read_modules ON public.lms_modules
  FOR SELECT TO authenticated
  USING (course_id IN (SELECT public.lms_readable_course_ids()));

-- Leçons
DROP POLICY IF EXISTS anon_read_lessons ON public.lms_lessons;
DROP POLICY IF EXISTS auth_read_lessons ON public.lms_lessons;
CREATE POLICY auth_read_lessons ON public.lms_lessons
  FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.lms_modules m
    WHERE m.id = lms_lessons.module_id
      AND m.course_id IN (SELECT public.lms_readable_course_ids())
  ));

-- Blocs de leçon
DROP POLICY IF EXISTS anon_read_lesson_blocks ON public.lms_lesson_blocks;
DROP POLICY IF EXISTS auth_read_lesson_blocks_published ON public.lms_lesson_blocks;
CREATE POLICY auth_read_lesson_blocks_published ON public.lms_lesson_blocks
  FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.lms_lessons l
    JOIN public.lms_modules m ON m.id = l.module_id
    WHERE l.id = lms_lesson_blocks.lesson_id
      AND m.course_id IN (SELECT public.lms_readable_course_ids())
  ));

-- Quiz
DROP POLICY IF EXISTS anon_read_quizzes ON public.lms_quizzes;
DROP POLICY IF EXISTS auth_read_quizzes ON public.lms_quizzes;
CREATE POLICY auth_read_quizzes ON public.lms_quizzes
  FOR SELECT TO authenticated
  USING (course_id IN (SELECT public.lms_readable_course_ids()));

-- Questions de quiz
DROP POLICY IF EXISTS anon_read_quiz_questions ON public.lms_quiz_questions;
DROP POLICY IF EXISTS auth_read_quiz_questions ON public.lms_quiz_questions;
CREATE POLICY auth_read_quiz_questions ON public.lms_quiz_questions
  FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.lms_quizzes q
    WHERE q.id = lms_quiz_questions.quiz_id
      AND q.course_id IN (SELECT public.lms_readable_course_ids())
  ));

-- Devoirs
DROP POLICY IF EXISTS anon_read_assignments ON public.lms_assignments;
DROP POLICY IF EXISTS auth_read_assignments ON public.lms_assignments;
CREATE POLICY auth_read_assignments ON public.lms_assignments
  FOR SELECT TO authenticated
  USING (course_id IN (SELECT public.lms_readable_course_ids()));

-- Forums
DROP POLICY IF EXISTS anon_read_forums ON public.lms_forums;
DROP POLICY IF EXISTS auth_read_forums ON public.lms_forums;
CREATE POLICY auth_read_forums ON public.lms_forums
  FOR SELECT TO authenticated
  USING (course_id IN (SELECT public.lms_readable_course_ids()));

-- Badges : comptes connectés seulement
DROP POLICY IF EXISTS anon_read_badges ON public.lms_badges;

-- Fiche des cours : le visiteur ne voit que le catalogue public
DROP POLICY IF EXISTS anon_read_published_courses ON public.lms_courses;
CREATE POLICY anon_read_published_courses ON public.lms_courses
  FOR SELECT TO anon
  USING (status = 'published' AND access_type IN ('gratuit', 'payant'));

DROP POLICY IF EXISTS auth_read_published_courses ON public.lms_courses;
CREATE POLICY auth_read_published_courses ON public.lms_courses
  FOR SELECT TO authenticated
  USING (
    (status = 'published' AND access_type IN ('gratuit', 'payant'))
    OR id IN (SELECT public.lms_readable_course_ids())
  );