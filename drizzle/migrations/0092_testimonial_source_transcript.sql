ALTER TABLE public.testimonials ADD COLUMN IF NOT EXISTS source_transcript_id uuid REFERENCES public.transcripts(id) ON DELETE SET NULL;
CREATE UNIQUE INDEX IF NOT EXISTS testimonials_source_transcript_id_key ON public.testimonials(source_transcript_id) WHERE source_transcript_id IS NOT NULL;
CREATE OR REPLACE FUNCTION public.get_transcript_assignments()
 RETURNS TABLE(transcript_id uuid, kind text, entity_id uuid, label text)
 LANGUAGE sql STABLE SET search_path TO 'public'
AS $function$
 SELECT ct.transcript_id,'opportunity',c.id,COALESCE(NULLIF(c.company,'')||' · ','')||COALESCE(c.title,'Opportunité') FROM public.crm_card_transcripts ct JOIN public.crm_cards c ON c.id=ct.card_id
 UNION ALL SELECT et.transcript_id,'event',e.id,COALESCE(e.title,'Événement') FROM public.event_transcripts et JOIN public.events e ON e.id=et.event_id
 UNION ALL SELECT DISTINCT p.source_transcript_id,'mission',m.id,COALESCE(NULLIF(m.client_name,'')||' · ','')||COALESCE(m.title,'Mission') FROM public.mission_pages p JOIN public.missions m ON m.id=p.mission_id WHERE p.source_transcript_id IS NOT NULL
 UNION ALL SELECT l.source_transcript_id,'lesson',l.id,COALESCE(l.title,'Leçon e-learning') FROM public.lms_lessons l WHERE l.source_transcript_id IS NOT NULL
 UNION ALL SELECT nt.transcript_id,'network_contact',n.id,COALESCE(n.name,'Contact réseau') FROM public.network_contact_transcripts nt JOIN public.network_contacts n ON n.id=nt.contact_id
 UNION ALL SELECT tt.transcript_id,'training',t.id,COALESCE(t.training_name,'Formation') FROM public.training_transcripts tt JOIN public.trainings t ON t.id=tt.training_id
 UNION ALL SELECT s.source_transcript_id,'testimonial',s.id,COALESCE(NULLIF(s.company,'')||' · ','')||COALESCE(NULLIF(s.client_name,''),'Témoignage') FROM public.testimonials s WHERE s.source_transcript_id IS NOT NULL;
$function$;