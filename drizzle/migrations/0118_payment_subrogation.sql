ALTER TABLE public.training_participants
  ADD COLUMN IF NOT EXISTS payment_subrogation boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS convention_subrogation boolean;

ALTER TABLE public.trainings
  ADD COLUMN IF NOT EXISTS payment_subrogation boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS convention_subrogation boolean;

COMMENT ON COLUMN public.training_participants.payment_subrogation IS
  'Subrogation de paiement : l''OPCO règle SuperTilt directement. Lue par generate-convention-formation.';
COMMENT ON COLUMN public.training_participants.convention_subrogation IS
  'Modalité utilisée par la dernière convention générée (NULL = convention antérieure, générée sans subrogation).';
COMMENT ON COLUMN public.trainings.payment_subrogation IS
  'Subrogation de paiement de la convention de session (intra). Lue par generate-convention-formation.';
COMMENT ON COLUMN public.trainings.convention_subrogation IS
  'Modalité utilisée par la dernière convention de session générée (NULL = convention antérieure, générée sans subrogation).';

-- Inscription : jamais de subrogation pour un paiement en ligne ; préremplie à « oui »
-- quand l'inscription est rattachée à un devis avec subrogation envoyé ou signé.
CREATE OR REPLACE FUNCTION public.apply_participant_payment_subrogation()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $function$
BEGIN
  IF NEW.payment_mode = 'online' THEN
    NEW.payment_subrogation := false;
    RETURN NEW;
  END IF;
  IF NEW.devis_signature_id IS NOT NULL
     AND (TG_OP = 'INSERT' OR NEW.devis_signature_id IS DISTINCT FROM OLD.devis_signature_id)
     AND EXISTS (
       SELECT 1 FROM public.devis_signatures d
       WHERE d.id = NEW.devis_signature_id
         AND d.devis_type = 'avec_subrogation'
         AND d.status IN ('pending', 'signed')
     ) THEN
    NEW.payment_subrogation := true;
  END IF;
  RETURN NEW;
END;
$function$;

-- Session (convention intra) : préremplie à « oui » au rattachement d'un devis avec subrogation.
CREATE OR REPLACE FUNCTION public.apply_training_payment_subrogation()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $function$
BEGIN
  IF NEW.devis_signature_id IS NOT NULL
     AND (TG_OP = 'INSERT' OR NEW.devis_signature_id IS DISTINCT FROM OLD.devis_signature_id)
     AND EXISTS (
       SELECT 1 FROM public.devis_signatures d
       WHERE d.id = NEW.devis_signature_id
         AND d.devis_type = 'avec_subrogation'
         AND d.status IN ('pending', 'signed')
     ) THEN
    NEW.payment_subrogation := true;
  END IF;
  RETURN NEW;
END;
$function$;

REVOKE ALL ON FUNCTION public.apply_participant_payment_subrogation() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.apply_training_payment_subrogation() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_participant_payment_subrogation ON public.training_participants;
CREATE TRIGGER trg_participant_payment_subrogation
  BEFORE INSERT OR UPDATE OF payment_mode, payment_subrogation, devis_signature_id
  ON public.training_participants
  FOR EACH ROW EXECUTE FUNCTION public.apply_participant_payment_subrogation();

DROP TRIGGER IF EXISTS trg_training_payment_subrogation ON public.trainings;
CREATE TRIGGER trg_training_payment_subrogation
  BEFORE INSERT OR UPDATE OF devis_signature_id
  ON public.trainings
  FOR EACH ROW EXECUTE FUNCTION public.apply_training_payment_subrogation();