ALTER TABLE public.training_participants
  ADD COLUMN IF NOT EXISTS crm_card_id uuid REFERENCES public.crm_cards(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS devis_signature_id uuid REFERENCES public.devis_signatures(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS training_participants_crm_card_id_idx ON public.training_participants (crm_card_id) WHERE crm_card_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS training_participants_devis_signature_id_idx ON public.training_participants (devis_signature_id) WHERE devis_signature_id IS NOT NULL;
COMMENT ON COLUMN public.training_participants.crm_card_id IS 'Carte CRM a l''origine de l''inscription (Qualiopi indicateur 4, sessions multi-clients).';
COMMENT ON COLUMN public.training_participants.devis_signature_id IS 'Devis a l''origine de l''inscription (Qualiopi indicateur 4, sessions multi-clients).';