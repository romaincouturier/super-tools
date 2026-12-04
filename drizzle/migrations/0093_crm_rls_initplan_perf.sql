ALTER POLICY crm_cards_select ON public.crm_cards USING ((select public.has_crm_access((select auth.uid()))));
ALTER POLICY crm_cards_update ON public.crm_cards USING ((select public.has_crm_access((select auth.uid()))));
ALTER POLICY crm_cards_delete ON public.crm_cards USING ((select public.has_crm_access((select auth.uid()))));
ALTER POLICY crm_cards_insert ON public.crm_cards WITH CHECK ((select public.has_crm_access((select auth.uid()))));
ALTER POLICY staff_only_select ON public.crm_cards USING ((select public.is_staff_user()));
ALTER POLICY crm_cards_org_isolation ON public.crm_cards
  USING ((NOT (select public.is_feature_enabled('multi_tenant_enabled'::text))) OR (org_id = (select public.get_user_org_id((select auth.uid())))))
  WITH CHECK ((NOT (select public.is_feature_enabled('multi_tenant_enabled'::text))) OR (org_id = (select public.get_user_org_id((select auth.uid())))));
ALTER POLICY crm_card_tags_select ON public.crm_card_tags USING ((select public.has_crm_access((select auth.uid()))));
ALTER POLICY crm_card_tags_delete ON public.crm_card_tags USING ((select public.has_crm_access((select auth.uid()))));
ALTER POLICY crm_card_tags_insert ON public.crm_card_tags WITH CHECK ((select public.has_crm_access((select auth.uid()))));
ALTER POLICY staff_only_select ON public.crm_card_tags USING ((select public.is_staff_user()));
ALTER POLICY crm_tags_select ON public.crm_tags USING ((select public.has_crm_access((select auth.uid()))));
ALTER POLICY crm_tags_update ON public.crm_tags USING ((select public.has_crm_access((select auth.uid()))));
ALTER POLICY crm_tags_delete ON public.crm_tags USING ((select public.has_crm_access((select auth.uid()))));
ALTER POLICY crm_tags_insert ON public.crm_tags WITH CHECK ((select public.has_crm_access((select auth.uid()))));
ALTER POLICY staff_only_select ON public.crm_tags USING ((select public.is_staff_user()));
ALTER POLICY crm_activity_log_select ON public.crm_activity_log USING ((select public.has_crm_access((select auth.uid()))));
ALTER POLICY crm_activity_log_insert ON public.crm_activity_log WITH CHECK ((select public.has_crm_access((select auth.uid()))));
ALTER POLICY staff_only_select ON public.crm_activity_log USING ((select public.is_staff_user()));