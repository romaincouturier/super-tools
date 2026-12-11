CREATE TABLE public.event_documents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id uuid NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
  file_name text NOT NULL,
  file_url text NOT NULL,
  storage_path text NOT NULL,
  file_size bigint,
  mime_type text,
  uploaded_by uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_event_documents_event ON public.event_documents (event_id, created_at DESC);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.event_documents TO authenticated;
GRANT ALL ON public.event_documents TO service_role;

ALTER TABLE public.event_documents ENABLE ROW LEVEL SECURITY;

CREATE POLICY staff_manage_all ON public.event_documents
  FOR ALL TO authenticated
  USING (public.is_staff_user()) WITH CHECK (public.is_staff_user());

CREATE POLICY staff_only_select ON public.event_documents
  AS RESTRICTIVE FOR SELECT TO authenticated USING (public.is_staff_user());
CREATE POLICY staff_only_insert ON public.event_documents
  AS RESTRICTIVE FOR INSERT TO authenticated WITH CHECK (public.is_staff_user());
CREATE POLICY staff_only_update ON public.event_documents
  AS RESTRICTIVE FOR UPDATE TO authenticated USING (public.is_staff_user());
CREATE POLICY staff_only_delete ON public.event_documents
  AS RESTRICTIVE FOR DELETE TO authenticated USING (public.is_staff_user());

CREATE POLICY "event_documents_storage_select" ON storage.objects
  FOR SELECT TO authenticated
  USING (bucket_id = 'event-documents' AND public.is_staff_user());
CREATE POLICY "event_documents_storage_insert" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'event-documents' AND public.is_staff_user());
CREATE POLICY "event_documents_storage_delete" ON storage.objects
  FOR DELETE TO authenticated
  USING (bucket_id = 'event-documents' AND public.is_staff_user());