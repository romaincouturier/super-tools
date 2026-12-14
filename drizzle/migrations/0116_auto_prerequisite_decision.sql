ALTER TABLE public.training_participants
  ADD COLUMN IF NOT EXISTS prerequisite_decision_questionnaire_id uuid REFERENCES public.questionnaire_besoins(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS training_participants_prereq_questionnaire_idx
  ON public.training_participants (prerequisite_decision_questionnaire_id);

COMMENT ON COLUMN public.training_participants.prerequisite_decision_questionnaire_id IS
  'Questionnaire de besoins dont les réponses aux prérequis servent de preuve à la décision.';

ALTER TABLE public.training_participants DROP CONSTRAINT IF EXISTS training_participants_prerequisite_decision_check;
ALTER TABLE public.training_participants
  ADD CONSTRAINT training_participants_prerequisite_decision_check
  CHECK (prerequisite_decision IS NULL OR prerequisite_decision IN ('admis', 'admis_avec_adaptation', 'reoriente', 'reporte', 'refuse'));

-- Tous les prérequis d'une formation à vrais prérequis sont déclarés « oui » (miroir de computePrerequisiteStatus = valides)
CREATE OR REPLACE FUNCTION public.prerequisites_declared_met(p_prerequisites text[], p_no_prerequisites boolean, p_answers jsonb)
RETURNS boolean
LANGUAGE sql
IMMUTABLE
SET search_path = public
AS $function$
  SELECT NOT COALESCE(p_no_prerequisites, false)
    AND COALESCE(array_length(p_prerequisites, 1), 0) > 0
    AND p_answers IS NOT NULL
    AND jsonb_typeof(p_answers) = 'object'
    AND NOT EXISTS (
      SELECT 1 FROM unnest(p_prerequisites) AS p(label)
      WHERE (p_answers ->> p.label) IS DISTINCT FROM 'oui'
    );
$function$;

-- Enregistre la décision « admis » quand le questionnaire complété déclare tous les prérequis remplis
CREATE OR REPLACE FUNCTION public.apply_auto_prerequisite_decision(p_questionnaire_id uuid, p_catch_up boolean DEFAULT false)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $function$
DECLARE
  v_q record;
  v_email text;
  v_reason constant text := 'Prérequis déclarés remplis dans le questionnaire de positionnement';
  v_by constant text := 'automatique (questionnaire)';
  v_date date := (now() AT TIME ZONE 'Europe/Paris')::date;
BEGIN
  SELECT q.id, q.participant_id, q.training_id, q.modalites_preferences, q.date_soumission,
         t.prerequisites, t.no_prerequisites
  INTO v_q
  FROM public.questionnaire_besoins q
  JOIN public.trainings t ON t.id = q.training_id
  WHERE q.id = p_questionnaire_id
    AND q.etat IN ('complete', 'valide_formateur')
    AND q.participant_id IS NOT NULL;
  IF NOT FOUND THEN RETURN false; END IF;
  IF NOT public.prerequisites_declared_met(v_q.prerequisites, v_q.no_prerequisites, v_q.modalites_preferences) THEN
    RETURN false;
  END IF;

  UPDATE public.training_participants
  SET prerequisite_decision = 'admis',
      prerequisite_decision_reason = v_reason,
      prerequisite_decision_date = v_date,
      prerequisite_decision_by = v_by,
      prerequisite_decision_questionnaire_id = v_q.id
  WHERE id = v_q.participant_id
    AND training_id = v_q.training_id
    AND prerequisite_decision IS NULL
  RETURNING email INTO v_email;
  IF NOT FOUND THEN RETURN false; END IF;

  INSERT INTO public.activity_logs (action_type, recipient_email, details)
  VALUES ('prerequisite_decision_recorded', COALESCE(v_email, ''), jsonb_build_object(
    'participant_id', v_q.participant_id, 'training_id', v_q.training_id,
    'decision', 'admis', 'reason', v_reason, 'date', v_date, 'decided_by', v_by,
    'automatic', true, 'catch_up', p_catch_up,
    'questionnaire_id', v_q.id, 'questionnaire_submitted_at', v_q.date_soumission,
    'answers', v_q.modalites_preferences));
  RETURN true;
END;
$function$;

CREATE OR REPLACE FUNCTION public.questionnaire_auto_prerequisite_decision()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $function$
BEGIN
  IF NEW.etat IN ('complete', 'valide_formateur') THEN
    PERFORM public.apply_auto_prerequisite_decision(NEW.id, false);
  END IF;
  RETURN NEW;
EXCEPTION WHEN OTHERS THEN
  -- La trace automatique ne doit jamais empêcher l'envoi du questionnaire.
  RAISE WARNING 'questionnaire_auto_prerequisite_decision: %', SQLERRM;
  RETURN NEW;
END;
$function$;

DROP TRIGGER IF EXISTS trg_questionnaire_auto_prerequisite_decision ON public.questionnaire_besoins;
CREATE TRIGGER trg_questionnaire_auto_prerequisite_decision
  AFTER INSERT OR UPDATE OF etat, modalites_preferences ON public.questionnaire_besoins
  FOR EACH ROW EXECUTE FUNCTION public.questionnaire_auto_prerequisite_decision();

REVOKE EXECUTE ON FUNCTION public.apply_auto_prerequisite_decision(uuid, boolean) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.questionnaire_auto_prerequisite_decision() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.apply_auto_prerequisite_decision(uuid, boolean) TO service_role;

-- Rattrapage : questionnaires déjà complétés depuis le 1er juin 2026
DO $do$
DECLARE
  r record;
  n integer := 0;
BEGIN
  FOR r IN
    SELECT DISTINCT ON (q.participant_id) q.id
    FROM public.questionnaire_besoins q
    WHERE q.etat IN ('complete', 'valide_formateur')
      AND q.participant_id IS NOT NULL
      AND q.date_soumission >= '2026-06-01'
    ORDER BY q.participant_id, q.date_soumission DESC
  LOOP
    IF public.apply_auto_prerequisite_decision(r.id, true) THEN n := n + 1; END IF;
  END LOOP;
  INSERT INTO public.activity_logs (action_type, recipient_email, details)
  VALUES ('prerequisite_decision_catch_up', 'system', jsonb_build_object('recorded', n, 'since', '2026-06-01'));
END;
$do$;