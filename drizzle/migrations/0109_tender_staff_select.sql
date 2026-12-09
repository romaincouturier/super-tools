DROP POLICY IF EXISTS "Staff read tender_opportunities" ON public.tender_opportunities;
CREATE POLICY "Staff read tender_opportunities" ON public.tender_opportunities
  FOR SELECT TO authenticated USING (public.is_staff_user());

DROP POLICY IF EXISTS "Staff read tender_documents" ON public.tender_documents;
CREATE POLICY "Staff read tender_documents" ON public.tender_documents
  FOR SELECT TO authenticated USING (public.is_staff_user());