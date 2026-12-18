CREATE OR REPLACE FUNCTION public.set_prerequisite_decision(
  p_participant_id uuid,
  p_decision text,
  p_reason text,
  p_validate_survey boolean DEFAULT false,
  p_decided_by text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $function$
DECLARE
  v_uid uuid := auth.uid();
  v_service boolean := coalesce(auth.role(), '') = 'service_role';
  v_reason text := btrim(coalesce(p_reason, ''));
  v_by text;
  v_date date := (now() AT TIME ZONE 'Europe/Paris')::date;
  v_p record;
  v_q record;
  v_validated boolean := false;
BEGIN
  IF NOT v_service AND (v_uid IS NULL OR NOT (public.is_admin(v_uid) OR public.has_module_access(v_uid, 'formations'))) THEN
    RAISE EXCEPTION 'Accès refusé' USING ERRCODE = '42501';
  END IF;
  IF p_decision IS NULL OR p_decision NOT IN ('admis', 'admis_avec_adaptation', 'reoriente', 'reporte', 'refuse') THEN
    RAISE EXCEPTION 'Décision invalide' USING ERRCODE = '22023';
  END IF;
  IF v_reason = '' THEN
    RAISE EXCEPTION 'Le motif est obligatoire' USING ERRCODE = '22023';
  END IF;
  IF length(v_reason) > 1000 THEN
    RAISE EXCEPTION 'Le motif est trop long (1000 caractères maximum)' USING ERRCODE = '22023';
  END IF;

  -- L'auteur est la personne connectée ; un nom fourni n'est accepté que pour un appel serveur.
  IF v_uid IS NOT NULL THEN
    SELECT nullif(btrim(concat_ws(' ', pr.first_name, pr.last_name)), '') INTO v_by
    FROM public.profiles pr WHERE pr.user_id = v_uid;
    v_by := coalesce(v_by, nullif(split_part(coalesce(auth.jwt() ->> 'email', ''), '@', 1), ''));
  ELSE
    v_by := nullif(btrim(coalesce(p_decided_by, '')), '');
  END IF;
  IF v_by IS NULL THEN
    RAISE EXCEPTION 'Le nom du décideur est obligatoire' USING ERRCODE = '22023';
  END IF;

  SELECT tp.id, tp.training_id, tp.email, tp.prerequisite_decision, tp.prerequisite_decision_reason
  INTO v_p
  FROM public.training_participants tp
  WHERE tp.id = p_participant_id
  FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Participant introuvable' USING ERRCODE = 'P0002';
  END IF;

  SELECT q.id, q.etat INTO v_q
  FROM public.questionnaire_besoins q
  WHERE q.participant_id = v_p.id AND q.training_id = v_p.training_id
    AND q.etat IN ('complete', 'valide_formateur')
  ORDER BY q.date_soumission DESC NULLS LAST
  LIMIT 1;

  UPDATE public.training_participants
  SET prerequisite_decision = p_decision,
      prerequisite_decision_reason = v_reason,
      prerequisite_decision_date = v_date,
      prerequisite_decision_by = v_by,
      prerequisite_decision_questionnaire_id = v_q.id
  WHERE id = v_p.id;

  IF p_validate_survey AND v_q.id IS NOT NULL AND v_q.etat = 'complete' THEN
    UPDATE public.questionnaire_besoins
    SET etat = 'valide_formateur',
        date_validation_formateur = now(),
        necessite_validation_formateur = false
    WHERE id = v_q.id AND etat = 'complete';
    v_validated := FOUND;
  END IF;

  INSERT INTO public.activity_logs (action_type, recipient_email, user_id, details)
  VALUES ('prerequisite_decision_recorded', coalesce(v_p.email, ''), v_uid, jsonb_build_object(
    'participant_id', v_p.id, 'training_id', v_p.training_id,
    'decision', p_decision, 'reason', v_reason, 'date', v_date, 'decided_by', v_by,
    'automatic', false, 'questionnaire_id', v_q.id, 'survey_validated', v_validated,
    'previous_decision', v_p.prerequisite_decision, 'previous_reason', v_p.prerequisite_decision_reason,
    'source', CASE WHEN v_uid IS NULL THEN 'mcp' ELSE 'app' END));

  RETURN jsonb_build_object(
    'participant_id', v_p.id, 'training_id', v_p.training_id,
    'decision', p_decision, 'reason', v_reason, 'date', v_date, 'decided_by', v_by,
    'questionnaire_id', v_q.id, 'survey_validated', v_validated,
    'previous_decision', v_p.prerequisite_decision);
END;
$function$;

REVOKE EXECUTE ON FUNCTION public.set_prerequisite_decision(uuid, text, text, boolean, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.set_prerequisite_decision(uuid, text, text, boolean, text) TO authenticated, service_role;