ALTER TABLE public.social_posts ADD COLUMN IF NOT EXISTS canva_url text, ADD COLUMN IF NOT EXISTS canva_design_id text;
ALTER TABLE public.media ADD COLUMN IF NOT EXISTS source_ref text;
CREATE INDEX IF NOT EXISTS media_source_ref_idx ON public.media (source_ref) WHERE source_ref IS NOT NULL;

-- Lien Canva : format contrôlé (miroir de supabase/functions/_shared/canva-link.ts), ID extrait de /design/<ID>/.
CREATE OR REPLACE FUNCTION public.social_posts_canva_link()
 RETURNS trigger LANGUAGE plpgsql SET search_path TO 'public'
AS $fn$
BEGIN
  NEW.canva_url := NULLIF(btrim(NEW.canva_url), '');
  IF TG_OP = 'UPDATE' AND NEW.canva_url IS NOT DISTINCT FROM OLD.canva_url THEN
    RETURN NEW;
  END IF;
  IF NEW.canva_url IS NULL THEN
    NEW.canva_design_id := NULL;
    RETURN NEW;
  END IF;
  IF NEW.canva_url !~* '^https://(www\.)?canva\.com/([^[:space:]]*/)?(design|d)/[^[:space:]]+$' THEN
    RAISE EXCEPTION 'Lien Canva invalide : https://www.canva.com/design/… ou /d/…' USING ERRCODE = '22023';
  END IF;
  NEW.canva_design_id := COALESCE(
    substring(NEW.canva_url from '/design/(D[A-Za-z0-9_-]+)'),
    CASE WHEN TG_OP = 'INSERT' THEN NEW.canva_design_id END
  );
  RETURN NEW;
END;
$fn$;
DROP TRIGGER IF EXISTS social_posts_canva_link ON public.social_posts;
CREATE TRIGGER social_posts_canva_link BEFORE INSERT OR UPDATE OF canva_url ON public.social_posts
  FOR EACH ROW EXECUTE FUNCTION public.social_posts_canva_link();

-- Propagation entre déclinaisons synchronisées : lien Canva comme le visuel.
CREATE OR REPLACE FUNCTION public.social_posts_propagate_text()
 RETURNS trigger LANGUAGE plpgsql SET search_path TO 'public'
AS $fn$
BEGIN
  IF pg_trigger_depth() <> 1 OR NEW.publication_status = 'published' THEN
    RETURN NULL;
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.social_content_groups g WHERE g.id = NEW.group_id AND g.sync
  ) THEN
    RETURN NULL;
  END IF;
  UPDATE public.social_posts
     SET text = NEW.text,
         media_id = NEW.media_id,
         canva_url = NEW.canva_url,
         canva_design_id = NEW.canva_design_id
   WHERE group_id = NEW.group_id
     AND id <> NEW.id
     AND publication_status <> 'published'
     AND (text IS DISTINCT FROM NEW.text OR media_id IS DISTINCT FROM NEW.media_id
          OR canva_url IS DISTINCT FROM NEW.canva_url OR canva_design_id IS DISTINCT FROM NEW.canva_design_id);
  RETURN NULL;
END;
$fn$;
DROP TRIGGER IF EXISTS social_posts_propagate_text ON public.social_posts;
CREATE TRIGGER social_posts_propagate_text AFTER UPDATE OF text, media_id, canva_url, canva_design_id ON public.social_posts
  FOR EACH ROW WHEN (old.text IS DISTINCT FROM new.text OR old.media_id IS DISTINCT FROM new.media_id
    OR old.canva_url IS DISTINCT FROM new.canva_url OR old.canva_design_id IS DISTINCT FROM new.canva_design_id)
  EXECUTE FUNCTION public.social_posts_propagate_text();

CREATE OR REPLACE FUNCTION public.save_social_content_group(p_group_id uuid, p_format text, p_sync boolean, p_posts jsonb, p_theme_id uuid DEFAULT NULL::uuid, p_details jsonb DEFAULT NULL::jsonb)
 RETURNS uuid
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
DECLARE
  v_channels UUID[];
  v_theme_id UUID;
  v_title TEXT;
BEGIN
  IF p_group_id IS NULL THEN
    RAISE EXCEPTION 'Identifiant de contenu manquant' USING ERRCODE = '22004';
  END IF;

  IF p_posts IS NULL OR jsonb_typeof(p_posts) <> 'array' OR jsonb_array_length(p_posts) = 0 THEN
    RAISE EXCEPTION 'Choisissez au moins un canal' USING ERRCODE = '23514';
  END IF;

  IF EXISTS (
    SELECT 1 FROM jsonb_array_elements(p_posts) AS elem
     WHERE elem ? 'publication_status'
       AND COALESCE(elem->>'publication_status', '') NOT IN ('unscheduled', 'scheduled')
  ) THEN
    RAISE EXCEPTION 'Statut invalide : Brouillon ou Programmé' USING ERRCODE = '22023';
  END IF;

  -- Contrôles des détails, avec des messages lisibles par une API.
  IF p_details IS NOT NULL THEN
    IF jsonb_typeof(p_details) <> 'object' THEN
      RAISE EXCEPTION 'Détails invalides' USING ERRCODE = '22023';
    END IF;
    v_title := NULLIF(btrim(p_details->>'title'), '');
    IF v_title IS NOT NULL AND char_length(v_title) > 120 THEN
      RAISE EXCEPTION 'Le titre interne ne dépasse pas 120 caractères' USING ERRCODE = '22023';
    END IF;
    IF NULLIF(p_details->>'editorial_category', '') IS NOT NULL AND p_details->>'editorial_category' NOT IN
       ('tutorial', 'reflection', 'resource', 'behind_the_scenes', 'humor', 'community', 'offer') THEN
      RAISE EXCEPTION 'Catégorie éditoriale inconnue' USING ERRCODE = '22023';
    END IF;
    IF NULLIF(p_details->>'visual_type', '') IS NOT NULL AND p_details->>'visual_type' NOT IN
       ('illustration', 'sketchnote', 'carousel', 'photo', 'video', 'diagram', 'other') THEN
      RAISE EXCEPTION 'Type de visuel inconnu' USING ERRCODE = '22023';
    END IF;
    IF p_details ? 'visual_slides' AND (
         jsonb_typeof(p_details->'visual_slides') <> 'array'
         OR EXISTS (SELECT 1 FROM jsonb_array_elements(p_details->'visual_slides') s
                     WHERE jsonb_typeof(s) <> 'object' OR jsonb_typeof(s->'content') IS DISTINCT FROM 'string')
       ) THEN
      RAISE EXCEPTION 'Diapositives invalides : liste de { content }' USING ERRCODE = '22023';
    END IF;
    IF p_details ? 'sources' AND (
         jsonb_typeof(p_details->'sources') <> 'array'
         OR EXISTS (SELECT 1 FROM jsonb_array_elements(p_details->'sources') s
                     WHERE NULLIF(btrim(s->>'url'), '') IS NOT NULL AND btrim(s->>'url') !~* '^https?://[^[:space:]]+$')
       ) THEN
      RAISE EXCEPTION 'Adresse de source invalide : elle commence par http:// ou https://' USING ERRCODE = '22023';
    END IF;
    IF p_details ? 'theme_ids' AND jsonb_typeof(p_details->'theme_ids') <> 'array' THEN
      RAISE EXCEPTION 'Expertises invalides : liste d''identifiants' USING ERRCODE = '22023';
    END IF;
  END IF;

  SELECT array_agg(DISTINCT (elem->>'channel_id')::uuid)
    INTO v_channels
    FROM jsonb_array_elements(p_posts) AS elem;

  IF EXISTS (
    SELECT 1
      FROM jsonb_array_elements(p_posts) AS elem
      LEFT JOIN public.social_posts sp
        ON sp.group_id = p_group_id AND sp.channel_id = (elem->>'channel_id')::uuid
     WHERE NULLIF(elem->>'scheduled_at', '') IS NULL
       AND COALESCE(sp.publication_status, '') <> 'published'
       AND COALESCE(elem->>'publication_status', sp.publication_status, 'unscheduled') = 'scheduled'
  ) THEN
    IF EXISTS (
      SELECT 1 FROM jsonb_array_elements(p_posts) AS elem
       WHERE elem->>'publication_status' = 'scheduled' AND NULLIF(elem->>'scheduled_at', '') IS NULL
    ) THEN
      RAISE EXCEPTION 'Indiquez une date et une heure pour programmer' USING ERRCODE = '23514';
    END IF;
    RAISE EXCEPTION 'Repassez en Brouillon avant de retirer la date' USING ERRCODE = '23514';
  END IF;

  SELECT t.id INTO v_theme_id FROM public.social_themes t WHERE t.id = p_theme_id FOR KEY SHARE;

  INSERT INTO public.social_content_groups (id, format, sync, theme_id)
  VALUES (p_group_id, COALESCE(p_format, 'post'), COALESCE(p_sync, true), v_theme_id)
  ON CONFLICT (id) DO UPDATE SET format = EXCLUDED.format, sync = EXCLUDED.sync, theme_id = EXCLUDED.theme_id;

  IF p_details IS NOT NULL THEN
    UPDATE public.social_content_groups g SET
      title = CASE WHEN p_details ? 'title' THEN v_title ELSE g.title END,
      editorial_category = CASE WHEN p_details ? 'editorial_category' THEN NULLIF(p_details->>'editorial_category', '') ELSE g.editorial_category END,
      visual_type = CASE WHEN p_details ? 'visual_type' THEN NULLIF(p_details->>'visual_type', '') ELSE g.visual_type END,
      visual_message = CASE WHEN p_details ? 'visual_message' THEN NULLIF(p_details->>'visual_message', '') ELSE g.visual_message END,
      visual_elements = CASE WHEN p_details ? 'visual_elements' THEN NULLIF(p_details->>'visual_elements', '') ELSE g.visual_elements END,
      visual_texts = CASE WHEN p_details ? 'visual_texts' THEN NULLIF(p_details->>'visual_texts', '') ELSE g.visual_texts END,
      visual_composition = CASE WHEN p_details ? 'visual_composition' THEN NULLIF(p_details->>'visual_composition', '') ELSE g.visual_composition END,
      visual_slides = CASE WHEN p_details ? 'visual_slides'
        THEN (SELECT COALESCE(jsonb_agg(jsonb_build_object('content', s->>'content') ORDER BY ord), '[]'::jsonb)
                FROM jsonb_array_elements(p_details->'visual_slides') WITH ORDINALITY AS x(s, ord))
        ELSE g.visual_slides END,
      internal_notes = CASE WHEN p_details ? 'internal_notes' THEN NULLIF(p_details->>'internal_notes', '') ELSE g.internal_notes END,
      check_text_ready = CASE WHEN p_details ? 'check_text_ready' THEN COALESCE((p_details->>'check_text_ready')::boolean, false) ELSE g.check_text_ready END,
      check_visual_ready = CASE WHEN p_details ? 'check_visual_ready' THEN COALESCE((p_details->>'check_visual_ready')::boolean, false) ELSE g.check_visual_ready END,
      check_links_checked = CASE WHEN p_details ? 'check_links_checked' THEN COALESCE((p_details->>'check_links_checked')::boolean, false) ELSE g.check_links_checked END,
      check_proofread = CASE WHEN p_details ? 'check_proofread' THEN COALESCE((p_details->>'check_proofread')::boolean, false) ELSE g.check_proofread END
     WHERE g.id = p_group_id;

    IF p_details ? 'theme_ids' THEN
      DELETE FROM public.social_content_group_themes WHERE group_id = p_group_id;
      INSERT INTO public.social_content_group_themes (group_id, theme_id)
      SELECT DISTINCT p_group_id, t.id
        FROM jsonb_array_elements_text(p_details->'theme_ids') AS x(tid)
        JOIN public.social_themes t ON t.id::text = x.tid;
    END IF;

    IF p_details ? 'sources' THEN
      DELETE FROM public.social_content_sources WHERE group_id = p_group_id;
      INSERT INTO public.social_content_sources (group_id, position, url, label, content_card_id)
      SELECT p_group_id, (ord - 1)::int,
             NULLIF(btrim(s->>'url'), ''),
             NULLIF(btrim(s->>'label'), ''),
             (SELECT c.id FROM public.content_cards c WHERE c.id::text = NULLIF(s->>'content_card_id', ''))
        FROM jsonb_array_elements(p_details->'sources') WITH ORDINALITY AS x(s, ord)
       WHERE NULLIF(btrim(s->>'url'), '') IS NOT NULL OR NULLIF(s->>'content_card_id', '') IS NOT NULL;
    END IF;
  END IF;

  DELETE FROM public.social_posts
   WHERE group_id = p_group_id
     AND NOT (channel_id = ANY (v_channels))
     AND publication_status <> 'published';

  INSERT INTO public.social_posts (group_id, channel_id, text, scheduled_at, publication_status, media_id, canva_url)
  SELECT DISTINCT ON (channel_id)
         p_group_id, channel_id, text, scheduled_at,
         COALESCE(requested_status,
           (SELECT sp.publication_status FROM public.social_posts sp
             WHERE sp.group_id = p_group_id AND sp.channel_id = src.channel_id),
           'unscheduled'),
         CASE WHEN has_media THEN
           (SELECT m.id FROM public.media m WHERE m.id = requested_media_id)
         ELSE
           (SELECT sp.media_id FROM public.social_posts sp
             WHERE sp.group_id = p_group_id AND sp.channel_id = src.channel_id)
         END,
         CASE WHEN has_canva THEN requested_canva_url
         ELSE
           (SELECT sp.canva_url FROM public.social_posts sp
             WHERE sp.group_id = p_group_id AND sp.channel_id = src.channel_id)
         END
    FROM (
      SELECT (elem->>'channel_id')::uuid AS channel_id,
             COALESCE(elem->>'text', '') AS text,
             NULLIF(elem->>'scheduled_at', '')::timestamptz AS scheduled_at,
             NULLIF(elem->>'publication_status', '') AS requested_status,
             NULLIF(elem->>'media_id', '')::uuid AS requested_media_id,
             elem ? 'media_id' AS has_media,
             NULLIF(btrim(elem->>'canva_url'), '') AS requested_canva_url,
             elem ? 'canva_url' AS has_canva
        FROM jsonb_array_elements(p_posts) AS elem
    ) AS src
  ON CONFLICT (group_id, channel_id) DO UPDATE
     SET text = EXCLUDED.text,
         scheduled_at = EXCLUDED.scheduled_at,
         publication_status = EXCLUDED.publication_status,
         media_id = EXCLUDED.media_id,
         canva_url = EXCLUDED.canva_url
   WHERE public.social_posts.publication_status <> 'published';

  RETURN p_group_id;
END;
$function$;

-- Lecture seule MCP (query_database).
INSERT INTO public.agent_schema_registry (table_name, description, columns, is_queryable, display_order)
SELECT v.t, v.d, v.c::jsonb, true, 172 FROM (VALUES
  ('social_content_groups', 'Contenus sociaux (un contenu = plusieurs déclinaisons par canal)',
   '[{"name":"id","type":"UUID PK"},{"name":"title","type":"TEXT"},{"name":"format","type":"TEXT"},{"name":"sync","type":"BOOL","description":"texte et visuel communs"},{"name":"editorial_category","type":"TEXT"},{"name":"visual_type","type":"TEXT"},{"name":"validated_at","type":"TIMESTAMPTZ"},{"name":"origin","type":"TEXT"},{"name":"created_at","type":"TIMESTAMPTZ"}]'),
  ('social_posts', 'Déclinaisons d''un contenu social par canal',
   '[{"name":"id","type":"UUID PK"},{"name":"group_id","type":"UUID","description":"social_content_groups.id"},{"name":"channel_id","type":"UUID","description":"social_channels.id"},{"name":"text","type":"TEXT"},{"name":"scheduled_at","type":"TIMESTAMPTZ"},{"name":"publication_status","type":"TEXT","description":"unscheduled, scheduled, published"},{"name":"media_id","type":"UUID","description":"media.id du visuel"},{"name":"canva_url","type":"TEXT"},{"name":"canva_design_id","type":"TEXT"},{"name":"updated_at","type":"TIMESTAMPTZ"}]'),
  ('social_channels', 'Canaux de diffusion sociale',
   '[{"name":"id","type":"UUID PK"},{"name":"slug","type":"TEXT"},{"name":"name","type":"TEXT"},{"name":"abbreviation","type":"TEXT"},{"name":"text_limit","type":"INT"},{"name":"is_active","type":"BOOL"}]')
) AS v(t, d, c)
WHERE NOT EXISTS (SELECT 1 FROM public.agent_schema_registry r WHERE r.table_name = v.t);

UPDATE public.agent_schema_registry
   SET columns = columns || '[{"name":"source_ref","type":"TEXT","description":"origine externe, ex. canva:<design_id>[:page]"}]'::jsonb
 WHERE table_name = 'media' AND NOT columns @> '[{"name":"source_ref"}]'::jsonb;