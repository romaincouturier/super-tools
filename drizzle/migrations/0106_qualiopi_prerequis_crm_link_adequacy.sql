ALTER TABLE public.formation_configs ADD COLUMN IF NOT EXISTS no_prerequisites boolean NOT NULL DEFAULT false;

ALTER TABLE public.trainings
  ADD COLUMN IF NOT EXISTS no_prerequisites boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS crm_card_id uuid REFERENCES public.crm_cards(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS devis_signature_id uuid REFERENCES public.devis_signatures(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS trainings_crm_card_id_idx ON public.trainings (crm_card_id);
CREATE INDEX IF NOT EXISTS trainings_devis_signature_id_idx ON public.trainings (devis_signature_id);

ALTER TABLE public.training_participants
  ADD COLUMN IF NOT EXISTS prerequisite_decision text,
  ADD COLUMN IF NOT EXISTS prerequisite_decision_reason text,
  ADD COLUMN IF NOT EXISTS prerequisite_decision_date date,
  ADD COLUMN IF NOT EXISTS prerequisite_decision_by text;

ALTER TABLE public.training_participants
  ADD CONSTRAINT training_participants_prerequisite_decision_check
  CHECK (prerequisite_decision IS NULL OR prerequisite_decision IN ('admis', 'admis_avec_adaptation', 'reoriente', 'reporte'));

COMMENT ON COLUMN public.questionnaire_besoins.modalites_preferences IS 'Réponses par prérequis : objet { "<prérequis>": "oui" | "partiellement" | "non" }.';
COMMENT ON COLUMN public.questionnaire_besoins.prerequis_validation IS 'Statut global : valides | partiellement | non_valides | sans_prerequis | a_confirmer.';

-- Rétro-application de « Sans prérequis »
UPDATE public.formation_configs
SET no_prerequisites = true
WHERE array_length(prerequisites, 1) = 1
  AND prerequisites[1] ~* '(aucun prérequis|pas de prérequis|pas nécessaire de|aucun niveau .* requis)';

UPDATE public.trainings t
SET no_prerequisites = true
WHERE (array_length(t.prerequisites, 1) = 1
       AND t.prerequisites[1] ~* '(aucun prérequis|pas de prérequis|pas nécessaire de|aucun niveau .* requis)')
   OR (COALESCE(array_length(t.prerequisites, 1), 0) = 0
       AND EXISTS (SELECT 1 FROM public.formation_configs fc WHERE fc.id = t.catalog_id AND fc.no_prerequisites));

-- Une nouvelle session reprend « Sans prérequis » de sa formation au catalogue
CREATE OR REPLACE FUNCTION public.trainings_inherit_no_prerequisites()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.catalog_id IS NOT NULL AND NOT COALESCE(NEW.no_prerequisites, false) THEN
    NEW.no_prerequisites := COALESCE(
      (SELECT fc.no_prerequisites FROM public.formation_configs fc WHERE fc.id = NEW.catalog_id), false);
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trainings_inherit_no_prerequisites ON public.trainings;
CREATE TRIGGER trainings_inherit_no_prerequisites
  BEFORE INSERT ON public.trainings
  FOR EACH ROW EXECUTE FUNCTION public.trainings_inherit_no_prerequisites();

-- Adéquation formateur validée à la création d'une session de Romain Couturier
CREATE OR REPLACE FUNCTION public.auto_validate_default_trainer_adequacy()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_trainer uuid;
BEGIN
  SELECT id INTO v_trainer FROM public.trainers
  WHERE lower(btrim(first_name)) = 'romain' AND lower(btrim(last_name)) = 'couturier'
  ORDER BY created_at LIMIT 1;
  IF v_trainer IS NULL THEN RETURN NEW; END IF;
  IF NEW.trainer_id = v_trainer
     OR (NEW.trainer_id IS NULL AND lower(btrim(NEW.trainer_name)) = 'romain couturier') THEN
    INSERT INTO public.trainer_training_adequacy (trainer_id, training_id, validated_by, validated_at, notes)
    VALUES (v_trainer, NEW.id, 'Romain Couturier', (now() AT TIME ZONE 'Europe/Paris')::date,
            'Validation automatique à la création de la session')
    ON CONFLICT (trainer_id, training_id) DO NOTHING;
  END IF;
  RETURN NEW;
EXCEPTION WHEN OTHERS THEN
  RAISE WARNING 'auto_validate_default_trainer_adequacy: %', SQLERRM;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trainings_auto_validate_default_trainer_adequacy ON public.trainings;
CREATE TRIGGER trainings_auto_validate_default_trainer_adequacy
  AFTER INSERT ON public.trainings
  FOR EACH ROW EXECUTE FUNCTION public.auto_validate_default_trainer_adequacy();

REVOKE EXECUTE ON FUNCTION public.trainings_inherit_no_prerequisites() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.auto_validate_default_trainer_adequacy() FROM PUBLIC, anon, authenticated;

-- Le questionnaire public sait si la session est « Sans prérequis »
CREATE OR REPLACE FUNCTION public.get_training_public_info(p_training_id uuid)
 RETURNS json
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT json_build_object('training_name', training_name, 'start_date', start_date, 'end_date', end_date, 'prerequisites', prerequisites, 'no_prerequisites', no_prerequisites, 'program_file_url', program_file_url, 'format_formation', format_formation, 'location', location, 'objectives', objectives, 'session_type', session_type, 'client_name', client_name)
  FROM trainings WHERE id = p_training_id;
$function$;