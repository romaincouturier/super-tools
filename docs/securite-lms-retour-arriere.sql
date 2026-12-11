-- Retour arrière de la migration 0113_lms_content_enrolled_only.
-- À n'exécuter que sur décision explicite : rouvre la lecture du contenu de
-- tout cours publié au visiteur non connecté et à tout compte connecté.
DROP POLICY IF EXISTS auth_read_modules ON public.lms_modules;
CREATE POLICY anon_read_modules ON public.lms_modules FOR SELECT TO anon USING (EXISTS (SELECT 1 FROM lms_courses c WHERE c.id = lms_modules.course_id AND c.status = 'published'));
CREATE POLICY auth_read_modules ON public.lms_modules FOR SELECT TO authenticated USING (EXISTS (SELECT 1 FROM lms_courses c WHERE c.id = lms_modules.course_id AND c.status = 'published'));

DROP POLICY IF EXISTS auth_read_lessons ON public.lms_lessons;
CREATE POLICY anon_read_lessons ON public.lms_lessons FOR SELECT TO anon USING (EXISTS (SELECT 1 FROM lms_modules m JOIN lms_courses c ON c.id = m.course_id WHERE m.id = lms_lessons.module_id AND c.status = 'published'));
CREATE POLICY auth_read_lessons ON public.lms_lessons FOR SELECT TO authenticated USING (EXISTS (SELECT 1 FROM lms_modules m JOIN lms_courses c ON c.id = m.course_id WHERE m.id = lms_lessons.module_id AND c.status = 'published'));

DROP POLICY IF EXISTS auth_read_lesson_blocks_published ON public.lms_lesson_blocks;
CREATE POLICY anon_read_lesson_blocks ON public.lms_lesson_blocks FOR SELECT TO anon USING (EXISTS (SELECT 1 FROM lms_lessons l JOIN lms_modules m ON m.id = l.module_id JOIN lms_courses c ON c.id = m.course_id WHERE l.id = lms_lesson_blocks.lesson_id AND c.status = 'published'));
CREATE POLICY auth_read_lesson_blocks_published ON public.lms_lesson_blocks FOR SELECT TO authenticated USING (EXISTS (SELECT 1 FROM lms_lessons l JOIN lms_modules m ON m.id = l.module_id JOIN lms_courses c ON c.id = m.course_id WHERE l.id = lms_lesson_blocks.lesson_id AND c.status = 'published'));

DROP POLICY IF EXISTS auth_read_quizzes ON public.lms_quizzes;
CREATE POLICY anon_read_quizzes ON public.lms_quizzes FOR SELECT TO anon USING (EXISTS (SELECT 1 FROM lms_courses c WHERE c.id = lms_quizzes.course_id AND c.status = 'published'));
CREATE POLICY auth_read_quizzes ON public.lms_quizzes FOR SELECT TO authenticated USING (EXISTS (SELECT 1 FROM lms_courses c WHERE c.id = lms_quizzes.course_id AND c.status = 'published'));

DROP POLICY IF EXISTS auth_read_quiz_questions ON public.lms_quiz_questions;
CREATE POLICY anon_read_quiz_questions ON public.lms_quiz_questions FOR SELECT TO anon USING (EXISTS (SELECT 1 FROM lms_quizzes q JOIN lms_courses c ON c.id = q.course_id WHERE q.id = lms_quiz_questions.quiz_id AND c.status = 'published'));
CREATE POLICY auth_read_quiz_questions ON public.lms_quiz_questions FOR SELECT TO authenticated USING (EXISTS (SELECT 1 FROM lms_quizzes q JOIN lms_courses c ON c.id = q.course_id WHERE q.id = lms_quiz_questions.quiz_id AND c.status = 'published'));

DROP POLICY IF EXISTS auth_read_assignments ON public.lms_assignments;
CREATE POLICY anon_read_assignments ON public.lms_assignments FOR SELECT TO anon USING (EXISTS (SELECT 1 FROM lms_courses c WHERE c.id = lms_assignments.course_id AND c.status = 'published'));
CREATE POLICY auth_read_assignments ON public.lms_assignments FOR SELECT TO authenticated USING (EXISTS (SELECT 1 FROM lms_courses c WHERE c.id = lms_assignments.course_id AND c.status = 'published'));

DROP POLICY IF EXISTS auth_read_forums ON public.lms_forums;
CREATE POLICY anon_read_forums ON public.lms_forums FOR SELECT TO anon USING (EXISTS (SELECT 1 FROM lms_courses c WHERE c.id = lms_forums.course_id AND c.status = 'published'));
CREATE POLICY auth_read_forums ON public.lms_forums FOR SELECT TO authenticated USING (EXISTS (SELECT 1 FROM lms_courses c WHERE c.id = lms_forums.course_id AND c.status = 'published'));

CREATE POLICY anon_read_badges ON public.lms_badges FOR SELECT TO anon USING (true);

DROP POLICY IF EXISTS anon_read_published_courses ON public.lms_courses;
CREATE POLICY anon_read_published_courses ON public.lms_courses FOR SELECT TO anon USING (status = 'published');
DROP POLICY IF EXISTS auth_read_published_courses ON public.lms_courses;
CREATE POLICY auth_read_published_courses ON public.lms_courses FOR SELECT TO authenticated USING (status = 'published');
