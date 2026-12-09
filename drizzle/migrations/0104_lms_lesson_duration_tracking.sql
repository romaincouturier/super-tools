ALTER TABLE public.lms_lessons
  ADD COLUMN IF NOT EXISTS video_durations jsonb NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS duration_is_manual boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS computed_kind text,
  ADD COLUMN IF NOT EXISTS duration_computed_at timestamptz;

ALTER TABLE public.lms_lessons
  ADD CONSTRAINT lms_lessons_computed_kind_check
  CHECK (computed_kind IS NULL OR computed_kind IN ('video', 'exercise', 'mixed', 'reading', 'quiz'));

COMMENT ON COLUMN public.lms_lessons.video_durations IS 'Durées des vidéos de la leçon en secondes, par identifiant de vidéo, relevées depuis le navigateur du staff.';
COMMENT ON COLUMN public.lms_lessons.duration_is_manual IS 'Vrai quand estimated_minutes a été saisi à la main : le calcul ne l''écrase jamais.';
COMMENT ON COLUMN public.lms_lessons.computed_kind IS 'Type de leçon calculé depuis les blocs (video, exercise, mixed, reading, quiz).';
COMMENT ON COLUMN public.lms_lessons.duration_computed_at IS 'Date du dernier relevé de durée.';