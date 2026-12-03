ALTER TABLE public.trainings
  ADD COLUMN excluded_from_bpf_and_audit boolean NOT NULL DEFAULT false;

COMMENT ON COLUMN public.trainings.excluded_from_bpf_and_audit IS 'Exclut la session du BPF, de l’échantillonnage et des signalements de l’audit blanc Qualiopi.';