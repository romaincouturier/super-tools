ALTER TABLE public.games ADD COLUMN IF NOT EXISTS photo_paths text[] NOT NULL DEFAULT '{}';
COMMENT ON COLUMN public.games.photo_paths IS 'Photos du jeu (chemins du bucket privé author-onboarding), dans l''ordre de dépôt par l''auteur. cover_url = première photo par défaut.';

WITH photos AS (
  SELECT i.game_id, array_agg(f.storage_path ORDER BY f.created_at, f.id) AS paths
  FROM public.author_onboarding_files f
  JOIN public.author_onboarding_invitations i ON i.id = f.invitation_id
  WHERE f.kind = 'photo' AND i.submitted_at IS NOT NULL
  GROUP BY i.game_id
), updated AS (
  UPDATE public.games g
  SET photo_paths = p.paths, cover_url = COALESCE(NULLIF(g.cover_url, ''), p.paths[1])
  FROM photos p
  WHERE g.id = p.game_id AND g.photo_paths = '{}'
  RETURNING g.id, cardinality(p.paths) AS photo_count
)
INSERT INTO public.activity_logs (action_type, recipient_email, details)
SELECT 'game_photos_backfilled', '', jsonb_build_object('game_id', id, 'photo_count', photo_count, 'source', 'migration game_photo_paths')
FROM updated;