CREATE OR REPLACE FUNCTION public.learner_can_read_shared_deposit(_deposit_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.lms_work_deposits d
    WHERE d.id = _deposit_id
      AND d.visibility = 'shared'
      AND d.publication_status = 'published'
      AND public.lms_learner_is_enrolled(d.course_id)
  )
$$;
REVOKE EXECUTE ON FUNCTION public.learner_can_read_shared_deposit(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.learner_can_read_shared_deposit(uuid) TO authenticated, service_role;

DROP POLICY auth_learner_insert_deposit_comments ON public.lms_deposit_comments;
CREATE POLICY auth_learner_insert_deposit_comments ON public.lms_deposit_comments FOR INSERT TO authenticated
  WITH CHECK (lower(author_email) = public.get_learner_email() AND public.learner_can_read_shared_deposit(deposit_id));

DROP POLICY auth_learner_insert_deposit_reactions ON public.lms_deposit_reactions;
CREATE POLICY auth_learner_insert_deposit_reactions ON public.lms_deposit_reactions FOR INSERT TO authenticated
  WITH CHECK (lower(author_email) = public.get_learner_email() AND public.learner_can_read_shared_deposit(deposit_id));

CREATE VIEW public.lms_deposit_reactions_learner AS
SELECT r.id, r.deposit_id, public.learner_visible_email(r.author_email) AS author_email, r.created_at
FROM public.lms_deposit_reactions r
WHERE public.is_staff_user()
   OR lower(r.author_email) = public.get_learner_email()
   OR public.learner_can_read_shared_deposit(r.deposit_id)
   OR EXISTS (SELECT 1 FROM public.lms_work_deposits d WHERE d.id = r.deposit_id AND lower(d.learner_email) = public.get_learner_email());
REVOKE ALL ON public.lms_deposit_reactions_learner FROM PUBLIC, anon;
GRANT SELECT ON public.lms_deposit_reactions_learner TO authenticated, service_role;

DROP POLICY auth_learner_read_deposit_reactions ON public.lms_deposit_reactions;
CREATE POLICY auth_learner_read_deposit_reactions ON public.lms_deposit_reactions FOR SELECT TO authenticated
  USING (lower(author_email) = public.get_learner_email());