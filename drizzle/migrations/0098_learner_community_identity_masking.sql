CREATE TABLE public.learner_alias_secret (
  id boolean PRIMARY KEY DEFAULT true CHECK (id),
  salt text NOT NULL
);
GRANT ALL ON public.learner_alias_secret TO service_role;
ALTER TABLE public.learner_alias_secret ENABLE ROW LEVEL SECURITY;
INSERT INTO public.learner_alias_secret (id, salt)
VALUES (true, md5(gen_random_uuid()::text) || md5(gen_random_uuid()::text));

CREATE OR REPLACE FUNCTION public.learner_author_alias(_email text)
RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT CASE WHEN _email IS NULL THEN NULL
    ELSE 'membre-' || substr(md5(lower(_email) || (SELECT salt FROM public.learner_alias_secret)), 1, 20) || '@membre.invalid'
  END
$$;

CREATE OR REPLACE FUNCTION public.learner_is_staff_email(_email text)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT EXISTS (SELECT 1 FROM public.profiles WHERE lower(email) = lower(_email))
$$;

CREATE OR REPLACE FUNCTION public.learner_short_name(_first text, _last text)
RETURNS text LANGUAGE sql IMMUTABLE SET search_path TO 'public' AS $$
  SELECT NULLIF(trim(
    COALESCE(trim(_first), '') ||
    CASE WHEN COALESCE(trim(_last), '') <> '' THEN ' ' || upper(left(trim(_last), 1)) || '.' ELSE '' END
  ), '')
$$;

-- Adresse visible par l'appelant : la sienne, celle de l'équipe, ou tout pour l'équipe.
CREATE OR REPLACE FUNCTION public.learner_visible_email(_email text)
RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT CASE
    WHEN _email IS NULL THEN NULL
    WHEN public.is_staff_user() THEN _email
    WHEN lower(_email) = lower(auth.jwt() ->> 'email') THEN _email
    WHEN public.learner_is_staff_email(_email) THEN _email
    ELSE public.learner_author_alias(_email)
  END
$$;

-- Nom affiché : complet pour l'équipe (auteur ou lecteur), « Prénom I. » sinon.
CREATE OR REPLACE FUNCTION public.learner_public_name(_email text, _fallback text)
RETURNS text LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE
  v_first text;
  v_last text;
  v_parts text[];
BEGIN
  IF _email IS NULL THEN RETURN 'Apprenant·e'; END IF;

  SELECT first_name, last_name INTO v_first, v_last
  FROM public.profiles WHERE lower(email) = lower(_email) LIMIT 1;
  IF FOUND THEN
    RETURN COALESCE(NULLIF(trim(concat_ws(' ', v_first, v_last)), ''), NULLIF(trim(_fallback), ''), 'Équipe SuperTilt');
  END IF;

  SELECT first_name, last_name INTO v_first, v_last
  FROM public.learner_profiles WHERE lower(email) = lower(_email) LIMIT 1;

  IF COALESCE(trim(v_first), '') = '' THEN
    SELECT tp.first_name, tp.last_name INTO v_first, v_last
    FROM public.training_participants tp
    WHERE lower(tp.email) = lower(_email) AND COALESCE(trim(tp.first_name), '') <> ''
    ORDER BY tp.added_at DESC LIMIT 1;
  END IF;

  IF COALESCE(trim(v_first), '') = '' AND COALESCE(trim(_fallback), '') <> '' AND position('@' in _fallback) = 0 THEN
    v_parts := regexp_split_to_array(trim(_fallback), '\s+');
    v_first := v_parts[1];
    v_last := CASE WHEN array_length(v_parts, 1) > 1 THEN v_parts[array_length(v_parts, 1)] ELSE NULL END;
  END IF;

  IF COALESCE(trim(v_first), '') = '' THEN RETURN 'Apprenant·e'; END IF;

  IF public.is_staff_user() THEN
    RETURN trim(concat_ws(' ', v_first, v_last));
  END IF;
  RETURN public.learner_short_name(v_first, v_last);
END $$;

CREATE OR REPLACE FUNCTION public.learner_public_photo(_email text)
RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT COALESCE(
    (SELECT photo_url FROM public.profiles WHERE lower(email) = lower(_email) LIMIT 1),
    (SELECT photo_url FROM public.learner_profiles WHERE lower(email) = lower(_email) LIMIT 1)
  )
$$;

REVOKE EXECUTE ON FUNCTION public.learner_author_alias(text) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.learner_is_staff_email(text) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.learner_visible_email(text) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.learner_public_name(text, text) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.learner_public_photo(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.learner_author_alias(text), public.learner_is_staff_email(text), public.learner_visible_email(text), public.learner_public_name(text, text), public.learner_public_photo(text) TO service_role;

-- Vues de lecture côté apprenant : mêmes règles de visibilité qu'avant, sans l'adresse des autres.
CREATE VIEW public.practice_posts_learner AS
SELECT p.id, public.learner_visible_email(p.author_email) AS author_email, p.content, p.file_url, p.file_name,
       p.file_mime, p.file_size, p.created_at, p.updated_at, p.course_id, p.lesson_id, p.is_pinned, p.deposit_id,
       p.is_staff_treated, p.file_rotation, p.visibility_scope,
       public.learner_public_name(p.author_email, NULL) AS author_display_name,
       public.learner_public_photo(p.author_email) AS author_photo_url,
       public.learner_is_staff_email(p.author_email) AS author_is_staff
FROM public.practice_posts p
WHERE public.is_staff_user()
   OR lower(p.author_email) = public.get_learner_email()
   OR public.learner_can_read_community(p.course_id)
   OR public.learner_can_read_theme_post(p.course_id, p.visibility_scope);

CREATE VIEW public.practice_post_comments_learner AS
SELECT c.id, c.post_id, public.learner_visible_email(c.author_email) AS author_email, c.content, c.created_at,
       c.updated_at, public.learner_public_name(c.author_email, c.author_display_name) AS author_display_name,
       c.is_staff_reply,
       public.learner_public_photo(c.author_email) AS author_photo_url,
       public.learner_is_staff_email(c.author_email) AS author_is_staff
FROM public.practice_post_comments c
WHERE public.is_staff_user()
   OR lower(c.author_email) = public.get_learner_email()
   OR public.learner_can_read_practice_post(c.post_id);

CREATE VIEW public.practice_post_reactions_learner AS
SELECT r.id, r.post_id, public.learner_visible_email(r.author_email) AS author_email, r.created_at, r.reaction_type,
       public.learner_public_name(r.author_email, NULL) AS author_display_name
FROM public.practice_post_reactions r
WHERE public.is_staff_user()
   OR lower(r.author_email) = public.get_learner_email()
   OR public.learner_can_read_practice_post(r.post_id);

CREATE VIEW public.practice_poll_votes_learner AS
SELECT v.id, v.poll_id, v.option_id, public.learner_visible_email(v.author_email) AS author_email, v.created_at
FROM public.practice_poll_votes v
WHERE public.is_staff_user()
   OR lower(v.author_email) = public.get_learner_email()
   OR public.learner_can_read_practice_poll(v.poll_id);

CREATE VIEW public.lms_work_deposits_learner AS
SELECT d.id, d.lesson_id, d.course_id, d.module_id, public.learner_visible_email(d.learner_email) AS learner_email,
       d.file_url, d.file_name, d.file_size, d.file_mime, d.comment, d.visibility, d.publication_status,
       d.pedagogical_status, d.visibility_changed_at, d.created_at, d.updated_at, d.trainer_notified_at,
       public.learner_public_name(d.learner_email, d.author_display_name) AS author_display_name,
       d.file_rotation, d.trainer_notify_requested_at
FROM public.lms_work_deposits d
WHERE public.is_staff_user()
   OR lower(d.learner_email) = public.get_learner_email()
   OR (d.visibility = 'shared' AND d.publication_status = 'published' AND public.lms_learner_is_enrolled(d.course_id));

CREATE VIEW public.lms_deposit_comments_learner AS
SELECT c.id, c.deposit_id, public.learner_visible_email(c.author_email) AS author_email, c.content, c.status,
       c.created_at, c.updated_at, public.learner_public_name(c.author_email, NULL) AS author_display_name
FROM public.lms_deposit_comments c
WHERE public.is_staff_user()
   OR lower(c.author_email) = public.get_learner_email()
   OR (c.status = 'published' AND EXISTS (
        SELECT 1 FROM public.lms_work_deposits d
        WHERE d.id = c.deposit_id
          AND (lower(d.learner_email) = public.get_learner_email()
               OR (d.visibility = 'shared' AND d.publication_status = 'published' AND public.lms_learner_is_enrolled(d.course_id)))));

REVOKE ALL ON public.practice_posts_learner, public.practice_post_comments_learner, public.practice_post_reactions_learner,
  public.practice_poll_votes_learner, public.lms_work_deposits_learner, public.lms_deposit_comments_learner FROM PUBLIC, anon;
GRANT SELECT ON public.practice_posts_learner, public.practice_post_comments_learner, public.practice_post_reactions_learner,
  public.practice_poll_votes_learner, public.lms_work_deposits_learner, public.lms_deposit_comments_learner TO authenticated, service_role;

-- Accès direct des apprenants : uniquement leurs propres lignes (l'équipe garde son accès complet).
DROP POLICY auth_learner_read_practice_posts ON public.practice_posts;
CREATE POLICY auth_learner_read_practice_posts ON public.practice_posts FOR SELECT TO authenticated
  USING (lower(author_email) = public.get_learner_email());

DROP POLICY auth_learner_read_practice_comments ON public.practice_post_comments;
CREATE POLICY auth_learner_read_practice_comments ON public.practice_post_comments FOR SELECT TO authenticated
  USING (lower(author_email) = public.get_learner_email());

DROP POLICY auth_learner_read_practice_reactions ON public.practice_post_reactions;
CREATE POLICY auth_learner_read_practice_reactions ON public.practice_post_reactions FOR SELECT TO authenticated
  USING (lower(author_email) = public.get_learner_email());

DROP POLICY auth_learner_read_practice_poll_votes ON public.practice_poll_votes;
CREATE POLICY auth_learner_read_practice_poll_votes ON public.practice_poll_votes FOR SELECT TO authenticated
  USING (lower(author_email) = public.get_learner_email());

DROP POLICY auth_learner_read_work_deposits ON public.lms_work_deposits;
CREATE POLICY auth_learner_read_work_deposits ON public.lms_work_deposits FOR SELECT TO authenticated
  USING (lower(learner_email) = public.get_learner_email());

DROP POLICY auth_learner_read_deposit_comments ON public.lms_deposit_comments;
CREATE POLICY auth_learner_read_deposit_comments ON public.lms_deposit_comments FOR SELECT TO authenticated
  USING (lower(author_email) = public.get_learner_email());