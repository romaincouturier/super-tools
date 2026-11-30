ALTER TABLE public.games ADD COLUMN IF NOT EXISTS signed_contract_path text, ADD COLUMN IF NOT EXISTS signed_contract_uploaded_at timestamptz;
CREATE POLICY "Dropshipping staff upload game contracts" ON storage.objects FOR INSERT TO authenticated
WITH CHECK (bucket_id = 'author-onboarding' AND (storage.foldername(name))[1] = 'game-contracts' AND (public.is_admin(auth.uid()) OR public.has_module_access(auth.uid(), 'dropshipping')));
CREATE POLICY "Dropshipping staff update game contracts" ON storage.objects FOR UPDATE TO authenticated
USING (bucket_id = 'author-onboarding' AND (storage.foldername(name))[1] = 'game-contracts' AND (public.is_admin(auth.uid()) OR public.has_module_access(auth.uid(), 'dropshipping')));