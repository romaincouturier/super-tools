ALTER TABLE public.lms_courses ADD COLUMN IF NOT EXISTS brevo_list_id integer;
DO $$ BEGIN
  ALTER TABLE public.lms_courses ADD CONSTRAINT lms_courses_brevo_list_id_check CHECK (brevo_list_id IS NULL OR brevo_list_id > 0);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
COMMENT ON COLUMN public.lms_courses.brevo_list_id IS 'Liste Brevo alimentée par les inscrit·es consentant·es (cours gratuit). NULL = aucun envoi.';

CREATE TABLE IF NOT EXISTS public.academy_newsletter_consents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL CHECK (email = lower(email)),
  user_id uuid,
  course_id uuid REFERENCES public.lms_courses(id) ON DELETE SET NULL,
  course_title text NOT NULL,
  granted boolean NOT NULL,
  consent_text text NOT NULL,
  origin text NOT NULL CHECK (origin IN ('signup_form', 'course_home')),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS academy_newsletter_consents_email_course_key
  ON public.academy_newsletter_consents (email, course_id);
CREATE INDEX IF NOT EXISTS academy_newsletter_consents_course_idx
  ON public.academy_newsletter_consents (course_id);

GRANT SELECT ON public.academy_newsletter_consents TO authenticated;
GRANT ALL ON public.academy_newsletter_consents TO service_role;
ALTER TABLE public.academy_newsletter_consents ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "staff_read_newsletter_consents" ON public.academy_newsletter_consents;
CREATE POLICY "staff_read_newsletter_consents" ON public.academy_newsletter_consents
  FOR SELECT TO authenticated USING (public.is_staff_user());
DROP POLICY IF EXISTS "learner_read_own_newsletter_consents" ON public.academy_newsletter_consents;
CREATE POLICY "learner_read_own_newsletter_consents" ON public.academy_newsletter_consents
  FOR SELECT TO authenticated USING (email = lower(auth.jwt() ->> 'email'));

CREATE TABLE IF NOT EXISTS public.brevo_list_syncs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL CHECK (email = lower(email)),
  list_id integer NOT NULL CHECK (list_id > 0),
  reason text NOT NULL CHECK (reason IN ('course_consent', 'paid_customer')),
  course_id uuid REFERENCES public.lms_courses(id) ON DELETE SET NULL,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'processing', 'added', 'skipped', 'failed')),
  detail text,
  attempts integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  done_at timestamptz
);
CREATE UNIQUE INDEX IF NOT EXISTS brevo_list_syncs_consent_key
  ON public.brevo_list_syncs (email, course_id) WHERE reason = 'course_consent';
CREATE UNIQUE INDEX IF NOT EXISTS brevo_list_syncs_customer_key
  ON public.brevo_list_syncs (email) WHERE reason = 'paid_customer';
CREATE INDEX IF NOT EXISTS brevo_list_syncs_status_idx
  ON public.brevo_list_syncs (status, updated_at);
CREATE INDEX IF NOT EXISTS brevo_list_syncs_course_idx
  ON public.brevo_list_syncs (course_id);

GRANT SELECT ON public.brevo_list_syncs TO authenticated;
GRANT ALL ON public.brevo_list_syncs TO service_role;
ALTER TABLE public.brevo_list_syncs ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "staff_read_brevo_list_syncs" ON public.brevo_list_syncs;
CREATE POLICY "staff_read_brevo_list_syncs" ON public.brevo_list_syncs
  FOR SELECT TO authenticated USING (public.is_staff_user());