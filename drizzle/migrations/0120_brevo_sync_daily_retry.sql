ALTER TABLE public.brevo_list_syncs
  ADD COLUMN IF NOT EXISTS last_attempt_at timestamptz,
  ADD COLUMN IF NOT EXISTS last_error text,
  ADD COLUMN IF NOT EXISTS alerted_at timestamptz;
COMMENT ON COLUMN public.brevo_list_syncs.last_attempt_at IS 'Date de la dernière tentative d''ajout à Brevo.';
COMMENT ON COLUMN public.brevo_list_syncs.last_error IS 'Dernier message d''erreur renvoyé par une tentative.';
COMMENT ON COLUMN public.brevo_list_syncs.alerted_at IS 'Date du signalement interne de l''échec définitif (un seul signalement par ajout).';

ALTER TABLE public.brevo_list_syncs DROP CONSTRAINT IF EXISTS brevo_list_syncs_status_check;
ALTER TABLE public.brevo_list_syncs ADD CONSTRAINT brevo_list_syncs_status_check
  CHECK (status IN ('pending', 'processing', 'added', 'skipped', 'failed', 'failed_permanent'));