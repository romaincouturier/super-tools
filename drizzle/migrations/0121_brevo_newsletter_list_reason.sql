ALTER TABLE public.brevo_list_syncs DROP CONSTRAINT IF EXISTS brevo_list_syncs_reason_check;
ALTER TABLE public.brevo_list_syncs ADD CONSTRAINT brevo_list_syncs_reason_check
  CHECK (reason IN ('course_consent', 'paid_customer', 'newsletter'));
CREATE UNIQUE INDEX IF NOT EXISTS brevo_list_syncs_newsletter_key
  ON public.brevo_list_syncs (email) WHERE reason = 'newsletter';
COMMENT ON COLUMN public.brevo_list_syncs.reason IS 'course_consent : liste du cours après consentement ; paid_customer : liste « Client·es » ; newsletter : liste newsletter pour une cliente qui a consenti.';