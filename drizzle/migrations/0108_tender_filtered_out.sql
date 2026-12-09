ALTER TABLE public.tender_opportunities ADD COLUMN IF NOT EXISTS filter_reason text;
COMMENT ON COLUMN public.tender_opportunities.filter_reason IS 'Motif du rejet par le préfiltre automatique (statut filtered_out).';

ALTER TABLE public.tender_opportunities DROP CONSTRAINT tender_opportunities_status_check;
ALTER TABLE public.tender_opportunities ADD CONSTRAINT tender_opportunities_status_check
  CHECK (status = ANY (ARRAY['raw'::text, 'to_review'::text, 'go'::text, 'no_go'::text, 'expired'::text, 'filtered_out'::text]));

CREATE OR REPLACE FUNCTION public.upsert_tender_opportunity(p_source text, p_source_ref text, p_payload jsonb, p_initial_status text DEFAULT 'to_review'::text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_id uuid;
BEGIN
  INSERT INTO public.tender_opportunities AS t (
    source, source_ref, source_email_id, url_avis, objet, acheteur, nature,
    type_marche, famille_libelle, code_departement, cpv_codes, dateparution,
    datelimitereponse, decision, matched_on, dedup_key, raw, parse_error, status,
    filter_reason
  )
  VALUES (
    p_source,
    p_source_ref,
    nullif(p_payload->>'source_email_id', '')::uuid,
    p_payload->>'url_avis',
    p_payload->>'objet',
    p_payload->>'acheteur',
    p_payload->>'nature',
    p_payload->>'type_marche',
    p_payload->>'famille_libelle',
    coalesce(
      (SELECT array_agg(value::text) FROM jsonb_array_elements_text(coalesce(p_payload->'code_departement', '[]'::jsonb)) AS value),
      '{}'
    ),
    coalesce(
      (SELECT array_agg(value::text) FROM jsonb_array_elements_text(coalesce(p_payload->'cpv_codes', '[]'::jsonb)) AS value),
      '{}'
    ),
    nullif(p_payload->>'dateparution', '')::date,
    nullif(p_payload->>'datelimitereponse', '')::timestamptz,
    coalesce(p_payload->'decision', '{}'::jsonb),
    coalesce(
      (SELECT array_agg(value::text) FROM jsonb_array_elements_text(coalesce(p_payload->'matched_on', '[]'::jsonb)) AS value),
      '{}'
    ),
    p_payload->>'dedup_key',
    p_payload->'raw',
    p_payload->>'parse_error',
    p_initial_status,
    CASE WHEN p_initial_status = 'filtered_out' THEN p_payload->>'filter_reason' END
  )
  ON CONFLICT (source, source_ref) DO UPDATE SET
    url_avis          = excluded.url_avis,
    objet             = excluded.objet,
    acheteur          = excluded.acheteur,
    nature            = excluded.nature,
    type_marche       = excluded.type_marche,
    famille_libelle   = excluded.famille_libelle,
    code_departement  = excluded.code_departement,
    cpv_codes         = excluded.cpv_codes,
    dateparution      = excluded.dateparution,
    -- Un rectificatif prolonge souvent le délai : c'est la seule raison de
    -- réécrire cette colonne.
    datelimitereponse = excluded.datelimitereponse,
    decision          = excluded.decision,
    -- Un avis déjà retenu garde ses mots-clés si une relecture l'écarterait.
    matched_on        = CASE WHEN excluded.status = 'filtered_out' AND t.status <> 'filtered_out'
                             THEN t.matched_on ELSE excluded.matched_on END,
    dedup_key         = excluded.dedup_key,
    raw               = excluded.raw,
    parse_error       = excluded.parse_error,
    -- Seul un rejet AUTOMATIQUE se rejoue : un avis écarté par le filtre
    -- rejoint la revue quand les critères le retiennent désormais. Les autres
    -- statuts appartiennent à la décision humaine et ne sont jamais réécrits.
    status            = CASE WHEN t.status = 'filtered_out' AND excluded.status <> 'filtered_out'
                             THEN excluded.status ELSE t.status END,
    filter_reason     = CASE WHEN t.status = 'filtered_out' AND excluded.status = 'filtered_out'
                             THEN excluded.filter_reason ELSE t.filter_reason END,
    updated_at        = now()
    -- no_go_reason, no_go_detail, reviewed_at, reviewed_by et crm_card_id sont
    -- volontairement absents : ils appartiennent à la décision humaine.
  RETURNING id INTO v_id;

  RETURN v_id;
END;
$function$;