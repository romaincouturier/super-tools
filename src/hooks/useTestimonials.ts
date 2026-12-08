import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { logActivity } from "@/services/activityLog";

export type TestimonialStatus = "pending_review" | "published" | "rejected";

export interface Testimonial {
  id: string;
  drive_file_id: string | null;
  video_url: string | null;
  client_name: string | null;
  company: string | null;
  service_type: string | null;
  raw_transcript: string | null;
  reviewer_notes: string | null;
  status: TestimonialStatus;
  metadata?: Record<string, unknown> | null;
  published_at: string | null;
  created_at: string;
  updated_at: string;
}

/** Témoignage écrit (citation issue d'un retour de formation), sans vidéo. */
export const isWrittenTestimonial = (t: Pick<Testimonial, "drive_file_id" | "video_url">) => !t.drive_file_id && !t.video_url;

export function useTestimonials(status?: TestimonialStatus | "") {
  return useQuery({
    queryKey: ["testimonials", status],
    queryFn: async () => {
      let q = (supabase as any)
        .from("testimonials")
        .select("*")
        .order("created_at", { ascending: false });
      if (status) q = q.eq("status", status);
      const { data, error } = await q;
      if (error) throw error;
      return data as Testimonial[];
    },
  });
}

export function useTestimonialCounts() {
  return useQuery({
    queryKey: ["testimonials-counts"],
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .from("testimonials")
        .select("status");
      if (error) throw error;
      const rows = data as Array<{ status: TestimonialStatus }>;
      return {
        pending_review: rows.filter((r) => r.status === "pending_review").length,
        published: rows.filter((r) => r.status === "published").length,
        rejected: rows.filter((r) => r.status === "rejected").length,
      };
    },
  });
}

interface CreateTestimonialPayload {
  client_name?: string;
  company?: string;
  service_type?: string;
  video_url: string;
  reviewer_notes?: string;
}

export function useCreateTestimonial() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (payload: CreateTestimonialPayload) => {
      const { data, error } = await (supabase as any)
        .from("testimonials")
        .insert({ ...payload, status: "pending_review" })
        .select()
        .single();
      if (error) throw error;
      return data as Testimonial;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["testimonials"] });
      qc.invalidateQueries({ queryKey: ["testimonials-counts"] });
    },
  });
}

interface UpdateTestimonialPayload {
  id: string;
  client_name?: string;
  company?: string;
  service_type?: string;
  video_url?: string | null;
  reviewer_notes?: string;
  raw_transcript?: string;
  status?: TestimonialStatus;
}

export function useUpdateTestimonial() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...updates }: UpdateTestimonialPayload) => {
      const payload: Record<string, unknown> = { ...updates };
      if (updates.status === "published") {
        payload.published_at = new Date().toISOString();
      }
      const { data, error } = await (supabase as any)
        .from("testimonials")
        .update(payload)
        .eq("id", id)
        .select()
        .single();
      if (error) throw error;
      return data as Testimonial;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["testimonials"] });
      qc.invalidateQueries({ queryKey: ["testimonials-counts"] });
    },
  });
}

export function useDeleteTestimonial() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (t: Testimonial) => {
      const { data, error } = await (supabase as any)
        .from("testimonials")
        .delete()
        .eq("id", t.id)
        .select("id");
      if (error) throw error;
      if (!data?.length) throw new Error("Suppression refusée");
      const { data: auth } = await supabase.auth.getUser();
      await logActivity({
        actionType: "testimonial_deleted",
        recipientEmail: auth.user?.email ?? "",
        userId: auth.user?.id,
        details: {
          testimonial_id: t.id,
          client_name: t.client_name,
          company: t.company,
          service_type: t.service_type,
          status: t.status,
          video_url: t.video_url,
          drive_file_id: t.drive_file_id,
        },
      });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["testimonials"] });
      qc.invalidateQueries({ queryKey: ["testimonials-counts"] });
    },
  });
}
