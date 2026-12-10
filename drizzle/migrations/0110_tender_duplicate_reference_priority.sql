CREATE OR REPLACE FUNCTION public.link_tender_duplicates()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $function$
DECLARE
  touched integer;
BEGIN
  WITH ranked AS (
    SELECT id,
           first_value(id) OVER (
             PARTITION BY dedup_key
             ORDER BY (status = 'filtered_out'), created_at, id
           ) AS ref_id,
           count(*) OVER (PARTITION BY dedup_key) AS copies
      FROM public.tender_opportunities
     WHERE dedup_key IS NOT NULL
  )
  UPDATE public.tender_opportunities t
     SET duplicate_of = CASE WHEN t.id = r.ref_id THEN NULL ELSE r.ref_id END
    FROM ranked r
   WHERE t.id = r.id
     AND r.copies > 1
     AND t.duplicate_of IS DISTINCT FROM
         CASE WHEN t.id = r.ref_id THEN NULL ELSE r.ref_id END;
  GET DIAGNOSTICS touched = ROW_COUNT;
  RETURN touched;
END;
$function$;

REVOKE ALL ON FUNCTION public.link_tender_duplicates() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.link_tender_duplicates() TO service_role;

DO $repair$
DECLARE
  previous_links jsonb;
BEGIN
  SELECT coalesce(jsonb_object_agg(id::text, to_jsonb(t)), '{}'::jsonb)
    INTO previous_links
    FROM (SELECT id, duplicate_of FROM public.tender_opportunities WHERE dedup_key IS NOT NULL) t;
  PERFORM public.link_tender_duplicates();
  INSERT INTO public.activity_logs (action_type, recipient_email, details)
  SELECT 'tender_duplicate_reference_repaired', '',
         jsonb_build_object('tender_id', t.id,
                            'before', p.value->'duplicate_of',
                            'after', t.duplicate_of,
                            'reason', 'Prefer non-filtered tender reference')
    FROM jsonb_each(previous_links) p
    JOIN public.tender_opportunities t ON t.id = p.key::uuid
   WHERE t.duplicate_of IS DISTINCT FROM nullif(p.value->>'duplicate_of', '')::uuid;
END;
$repair$;