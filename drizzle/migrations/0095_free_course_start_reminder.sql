ALTER TABLE public.lms_courses ADD COLUMN start_reminder_since timestamptz;
COMMENT ON COLUMN public.lms_courses.start_reminder_since IS 'Rappel de démarrage (formations gratuites) : NULL = désactivé ; sinon seules les inscriptions créées à partir de cette date reçoivent le rappel (pas d''envoi rétroactif).';

CREATE TABLE public.lms_start_reminders (
  enrollment_id uuid PRIMARY KEY REFERENCES public.lms_enrollments(id) ON DELETE CASCADE,
  course_id uuid NOT NULL REFERENCES public.lms_courses(id) ON DELETE CASCADE,
  learner_email text NOT NULL,
  sent_at timestamptz,
  error_message text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX lms_start_reminders_course_id_idx ON public.lms_start_reminders (course_id);
COMMENT ON TABLE public.lms_start_reminders IS 'Un rappel de démarrage au plus par inscription : la ligne est posée avant l''envoi (réservation), sent_at après un envoi réussi.';

GRANT SELECT ON public.lms_start_reminders TO authenticated;
GRANT ALL ON public.lms_start_reminders TO service_role;
ALTER TABLE public.lms_start_reminders ENABLE ROW LEVEL SECURITY;
CREATE POLICY "staff_read_start_reminders" ON public.lms_start_reminders
  FOR SELECT TO authenticated USING (public.is_staff_user());

UPDATE public.lms_courses SET start_reminder_since = now()
  WHERE id = '65592ca7-4cbb-43f1-b9f3-cc2a3134742e';