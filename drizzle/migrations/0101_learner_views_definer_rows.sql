ALTER VIEW public.practice_posts_learner RENAME TO practice_posts_learner_src;
REVOKE ALL ON public.practice_posts_learner_src FROM PUBLIC, anon, authenticated;
CREATE FUNCTION public.practice_posts_learner_rows() RETURNS SETOF public.practice_posts_learner_src LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$ SELECT * FROM public.practice_posts_learner_src $$;
REVOKE EXECUTE ON FUNCTION public.practice_posts_learner_rows() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.practice_posts_learner_rows() TO authenticated, service_role;
CREATE VIEW public.practice_posts_learner AS SELECT * FROM public.practice_posts_learner_rows();
REVOKE ALL ON public.practice_posts_learner FROM PUBLIC, anon;
GRANT SELECT ON public.practice_posts_learner TO authenticated, service_role;

ALTER VIEW public.practice_post_comments_learner RENAME TO practice_post_comments_learner_src;
REVOKE ALL ON public.practice_post_comments_learner_src FROM PUBLIC, anon, authenticated;
CREATE FUNCTION public.practice_post_comments_learner_rows() RETURNS SETOF public.practice_post_comments_learner_src LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$ SELECT * FROM public.practice_post_comments_learner_src $$;
REVOKE EXECUTE ON FUNCTION public.practice_post_comments_learner_rows() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.practice_post_comments_learner_rows() TO authenticated, service_role;
CREATE VIEW public.practice_post_comments_learner AS SELECT * FROM public.practice_post_comments_learner_rows();
REVOKE ALL ON public.practice_post_comments_learner FROM PUBLIC, anon;
GRANT SELECT ON public.practice_post_comments_learner TO authenticated, service_role;

ALTER VIEW public.practice_post_reactions_learner RENAME TO practice_post_reactions_learner_src;
REVOKE ALL ON public.practice_post_reactions_learner_src FROM PUBLIC, anon, authenticated;
CREATE FUNCTION public.practice_post_reactions_learner_rows() RETURNS SETOF public.practice_post_reactions_learner_src LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$ SELECT * FROM public.practice_post_reactions_learner_src $$;
REVOKE EXECUTE ON FUNCTION public.practice_post_reactions_learner_rows() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.practice_post_reactions_learner_rows() TO authenticated, service_role;
CREATE VIEW public.practice_post_reactions_learner AS SELECT * FROM public.practice_post_reactions_learner_rows();
REVOKE ALL ON public.practice_post_reactions_learner FROM PUBLIC, anon;
GRANT SELECT ON public.practice_post_reactions_learner TO authenticated, service_role;

ALTER VIEW public.practice_poll_votes_learner RENAME TO practice_poll_votes_learner_src;
REVOKE ALL ON public.practice_poll_votes_learner_src FROM PUBLIC, anon, authenticated;
CREATE FUNCTION public.practice_poll_votes_learner_rows() RETURNS SETOF public.practice_poll_votes_learner_src LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$ SELECT * FROM public.practice_poll_votes_learner_src $$;
REVOKE EXECUTE ON FUNCTION public.practice_poll_votes_learner_rows() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.practice_poll_votes_learner_rows() TO authenticated, service_role;
CREATE VIEW public.practice_poll_votes_learner AS SELECT * FROM public.practice_poll_votes_learner_rows();
REVOKE ALL ON public.practice_poll_votes_learner FROM PUBLIC, anon;
GRANT SELECT ON public.practice_poll_votes_learner TO authenticated, service_role;

ALTER VIEW public.lms_work_deposits_learner RENAME TO lms_work_deposits_learner_src;
REVOKE ALL ON public.lms_work_deposits_learner_src FROM PUBLIC, anon, authenticated;
CREATE FUNCTION public.lms_work_deposits_learner_rows() RETURNS SETOF public.lms_work_deposits_learner_src LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$ SELECT * FROM public.lms_work_deposits_learner_src $$;
REVOKE EXECUTE ON FUNCTION public.lms_work_deposits_learner_rows() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.lms_work_deposits_learner_rows() TO authenticated, service_role;
CREATE VIEW public.lms_work_deposits_learner AS SELECT * FROM public.lms_work_deposits_learner_rows();
REVOKE ALL ON public.lms_work_deposits_learner FROM PUBLIC, anon;
GRANT SELECT ON public.lms_work_deposits_learner TO authenticated, service_role;

ALTER VIEW public.lms_deposit_comments_learner RENAME TO lms_deposit_comments_learner_src;
REVOKE ALL ON public.lms_deposit_comments_learner_src FROM PUBLIC, anon, authenticated;
CREATE FUNCTION public.lms_deposit_comments_learner_rows() RETURNS SETOF public.lms_deposit_comments_learner_src LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$ SELECT * FROM public.lms_deposit_comments_learner_src $$;
REVOKE EXECUTE ON FUNCTION public.lms_deposit_comments_learner_rows() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.lms_deposit_comments_learner_rows() TO authenticated, service_role;
CREATE VIEW public.lms_deposit_comments_learner AS SELECT * FROM public.lms_deposit_comments_learner_rows();
REVOKE ALL ON public.lms_deposit_comments_learner FROM PUBLIC, anon;
GRANT SELECT ON public.lms_deposit_comments_learner TO authenticated, service_role;

ALTER VIEW public.lms_deposit_reactions_learner RENAME TO lms_deposit_reactions_learner_src;
REVOKE ALL ON public.lms_deposit_reactions_learner_src FROM PUBLIC, anon, authenticated;
CREATE FUNCTION public.lms_deposit_reactions_learner_rows() RETURNS SETOF public.lms_deposit_reactions_learner_src LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$ SELECT * FROM public.lms_deposit_reactions_learner_src $$;
REVOKE EXECUTE ON FUNCTION public.lms_deposit_reactions_learner_rows() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.lms_deposit_reactions_learner_rows() TO authenticated, service_role;
CREATE VIEW public.lms_deposit_reactions_learner AS SELECT * FROM public.lms_deposit_reactions_learner_rows();
REVOKE ALL ON public.lms_deposit_reactions_learner FROM PUBLIC, anon;
GRANT SELECT ON public.lms_deposit_reactions_learner TO authenticated, service_role;