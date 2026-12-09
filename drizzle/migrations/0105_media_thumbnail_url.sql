-- Vignette réduite d'un média (image de très grande taille ou image figée d'une vidéo).
-- Ajout uniquement : colonne facultative, aucune ligne modifiée, aucun droit changé.
ALTER TABLE public.media ADD COLUMN IF NOT EXISTS thumbnail_url TEXT;
COMMENT ON COLUMN public.media.thumbnail_url IS 'URL publique d''une vignette réduite (bucket media, dossier thumbs/). NULL : vignette calculée à l''affichage.';