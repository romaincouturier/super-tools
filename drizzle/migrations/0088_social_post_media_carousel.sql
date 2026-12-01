CREATE TABLE public.social_post_media (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id uuid NOT NULL REFERENCES public.social_posts(id) ON DELETE CASCADE,
  media_id uuid NOT NULL REFERENCES public.media(id) ON DELETE CASCADE,
  position integer NOT NULL CHECK (position >= 1),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (post_id, position)
);
CREATE INDEX social_post_media_media_id_idx ON public.social_post_media (media_id);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.social_post_media TO authenticated;
GRANT ALL ON public.social_post_media TO service_role;
ALTER TABLE public.social_post_media ENABLE ROW LEVEL SECURITY;

CREATE POLICY social_post_media_module_select ON public.social_post_media FOR SELECT TO authenticated
  USING ((select is_admin((select auth.uid()))) OR (select has_module_access((select auth.uid()), 'supertilt_fr'::text)));
CREATE POLICY social_post_media_module_insert ON public.social_post_media FOR INSERT TO authenticated
  WITH CHECK ((select is_admin((select auth.uid()))) OR (select has_module_access((select auth.uid()), 'supertilt_fr'::text)));
CREATE POLICY social_post_media_module_update ON public.social_post_media FOR UPDATE TO authenticated
  USING ((select is_admin((select auth.uid()))) OR (select has_module_access((select auth.uid()), 'supertilt_fr'::text)))
  WITH CHECK ((select is_admin((select auth.uid()))) OR (select has_module_access((select auth.uid()), 'supertilt_fr'::text)));
CREATE POLICY social_post_media_module_delete ON public.social_post_media FOR DELETE TO authenticated
  USING ((select is_admin((select auth.uid()))) OR (select has_module_access((select auth.uid()), 'supertilt_fr'::text)));

-- Reprise : le visuel actuel devient l'image n°1.
INSERT INTO public.social_post_media (post_id, media_id, position)
SELECT id, media_id, 1 FROM public.social_posts WHERE media_id IS NOT NULL;

-- Écrit une série ordonnée (sans doublon, positions 1..n) pour une déclinaison.
CREATE OR REPLACE FUNCTION public._write_social_post_media(p_post_id uuid, p_media_ids uuid[])
 RETURNS void LANGUAGE plpgsql SET search_path TO 'public'
AS $fn$
BEGIN
  DELETE FROM public.social_post_media WHERE post_id = p_post_id;
  INSERT INTO public.social_post_media (post_id, media_id, position)
  SELECT p_post_id, m, row_number() OVER (ORDER BY ord)
    FROM (SELECT DISTINCT ON (m) m, ord FROM unnest(p_media_ids) WITH ORDINALITY AS u(m, ord)
           WHERE m IS NOT NULL ORDER BY m, ord) d;
END;
$fn$;
REVOKE EXECUTE ON FUNCTION public._write_social_post_media(uuid, uuid[]) FROM public, anon;

-- Couverture modifiée par un autre chemin (sélecteur, propagation, MCP image unique) :
-- retirée = série vidée ; déjà dans la série = remontée en n°1 ; sinon remplace l'image n°1.
CREATE OR REPLACE FUNCTION public.social_posts_sync_media_list()
 RETURNS trigger LANGUAGE plpgsql SET search_path TO 'public'
AS $fn$
DECLARE
  v_ids uuid[];
BEGIN
  IF NEW.media_id IS NULL THEN
    IF TG_OP = 'UPDATE' THEN
      DELETE FROM public.social_post_media WHERE post_id = NEW.id;
    END IF;
    RETURN NULL;
  END IF;
  SELECT array_agg(media_id ORDER BY position) INTO v_ids FROM public.social_post_media WHERE post_id = NEW.id;
  IF v_ids IS NOT NULL AND v_ids[1] = NEW.media_id THEN
    RETURN NULL;
  END IF;
  IF v_ids IS NULL THEN
    v_ids := ARRAY[NEW.media_id];
  ELSIF NEW.media_id = ANY (v_ids) THEN
    v_ids := NEW.media_id || array_remove(v_ids, NEW.media_id);
  ELSE
    v_ids := NEW.media_id || v_ids[2:];
  END IF;
  PERFORM public._write_social_post_media(NEW.id, v_ids);
  RETURN NULL;
END;
$fn$;
CREATE TRIGGER social_posts_sync_media_list AFTER INSERT OR UPDATE OF media_id ON public.social_posts
  FOR EACH ROW EXECUTE FUNCTION public.social_posts_sync_media_list();

-- Remplace la série d'images d'une déclinaison non publiée ; couverture = n°1 ;
-- recopie sur les déclinaisons synchronisées non publiées du même contenu.
CREATE OR REPLACE FUNCTION public.set_social_post_media(p_post_id uuid, p_media_ids uuid[])
 RETURNS uuid[] LANGUAGE plpgsql SET search_path TO 'public'
AS $fn$
DECLARE
  v_post public.social_posts%ROWTYPE;
  v_ids uuid[];
  v_sibling uuid;
BEGIN
  SELECT * INTO v_post FROM public.social_posts WHERE id = p_post_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Déclinaison introuvable' USING ERRCODE = 'P0002';
  END IF;
  IF v_post.publication_status = 'published' THEN
    RAISE EXCEPTION 'Déclinaison déjà publiée : sa série d''images n''est pas modifiée' USING ERRCODE = '22023';
  END IF;
  IF EXISTS (SELECT 1 FROM unnest(coalesce(p_media_ids, '{}')) m
              WHERE m IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.media WHERE id = m)) THEN
    RAISE EXCEPTION 'Média introuvable dans la série' USING ERRCODE = '22023';
  END IF;
  PERFORM public._write_social_post_media(p_post_id, coalesce(p_media_ids, '{}'));
  SELECT coalesce(array_agg(media_id ORDER BY position), '{}') INTO v_ids
    FROM public.social_post_media WHERE post_id = p_post_id;
  UPDATE public.social_posts SET media_id = v_ids[1]
   WHERE id = p_post_id AND media_id IS DISTINCT FROM v_ids[1];
  IF EXISTS (SELECT 1 FROM public.social_content_groups g WHERE g.id = v_post.group_id AND g.sync) THEN
    FOR v_sibling IN
      SELECT id FROM public.social_posts
       WHERE group_id = v_post.group_id AND id <> p_post_id AND publication_status <> 'published'
    LOOP
      PERFORM public._write_social_post_media(v_sibling, v_ids);
      UPDATE public.social_posts SET media_id = v_ids[1]
       WHERE id = v_sibling AND media_id IS DISTINCT FROM v_ids[1];
    END LOOP;
  END IF;
  RETURN v_ids;
END;
$fn$;
REVOKE EXECUTE ON FUNCTION public.set_social_post_media(uuid, uuid[]) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.set_social_post_media(uuid, uuid[]) TO authenticated, service_role;