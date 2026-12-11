ALTER TABLE public.lms_courses ADD COLUMN IF NOT EXISTS public_tagline text;

COMMENT ON COLUMN public.lms_courses.public_tagline IS 'Accroche publique affichée aux apprenant·es (page d''inscription, catalogue Academy). Seul texte de présentation du cours visible hors équipe.';
COMMENT ON COLUMN public.lms_courses.description IS 'Description interne, visible uniquement par l''équipe. Ne jamais afficher côté apprenant ou public : utiliser public_tagline.';

UPDATE public.lms_courses
SET public_tagline = btrim(description)
WHERE status = 'published'
  AND access_type = 'gratuit'
  AND public_tagline IS NULL
  AND description IS NOT NULL
  AND btrim(description) <> '';