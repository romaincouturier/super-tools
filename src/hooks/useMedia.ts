import { useQuery, useMutation, useQueryClient, QueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { invokeEdge } from "@/lib/invokeEdge";
import { resolveContentType, assertMediaFileSupported } from "@/lib/file-utils";
import { SOCIAL_CONTENTS_KEY } from "@/hooks/useSocialContents";
import { uploadSignedFile, uploadWithProgress, type UploadProgressCallback } from "@/services/uploadProgress";
import { Upload } from "tus-js-client";

async function uploadMediaEdge(name: string, body: FormData, onProgress: UploadProgressCallback) {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) throw new Error("Veuillez vous reconnecter avant l'envoi");
  return uploadWithProgress(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/${name}`, "POST", body, {
    apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
    Authorization: `Bearer ${session.access_token}`,
  }, onProgress) as Promise<{ media?: MediaItem }>;
}

export type MediaSourceType = "mission" | "event" | "training" | "crm" | "content" | "lms" | "watch";

export interface MediaItem {
  id: string;
  file_url: string;
  file_name: string;
  file_type: "image" | "video" | "video_link" | "audio" | "document";
  mime_type: string | null;
  file_size: number | null;
  /** Vignette réduite mémorisée (grandes photos, image figée d'une vidéo). */
  thumbnail_url?: string | null;
  position: number;
  source_type: MediaSourceType;
  source_id: string;
  created_at: string;
  created_by: string | null;
  is_deliverable: boolean;
  transcript: string | null;
  transcription_status?: "pending" | "processing" | "completed" | "failed" | null;
  transcription_error?: string | null;
  transcription_audio_seconds?: number | null;
  tags: string[];
  // Joined label for display in gallery
  source_label: string;
  source_emoji: string | null;
  source_color: string | null;
  source_tags: string[];
}

const MEDIA_LIBRARY_KEY = "media-library";
const ENTITY_MEDIA_KEY = "entity-media";

// ── Fetch a few media by id (thumbnail of a chosen visual) ───────────
/** Médias demandés seulement, sans libellé de source : un id absent du résultat a été supprimé. */
export const useMediaByIds = (ids: string[], options: { enabled?: boolean } = {}) => {
  const sorted = [...new Set(ids)].sort();
  return useQuery({
    queryKey: [MEDIA_LIBRARY_KEY, "by-ids", sorted],
    enabled: (options.enabled ?? true) && sorted.length > 0,
    placeholderData: (previous) => previous,
    queryFn: async (): Promise<MediaItem[]> => {
      const { data, error } = await supabase.from("media").select("*").in("id", sorted);
      if (error) throw error;
      return (data || []).map((row) => ({
        ...(row as unknown as MediaItem),
        tags: (row as { tags?: string[] | null }).tags ?? [],
        source_label: "",
        source_emoji: null,
        source_color: null,
        source_tags: [],
      }));
    },
  });
};

// ── Fetch all media for the central gallery ──────────────────────────
export const useMediaLibrary =(options: { enabled?: boolean } = {}) => {
  return useQuery({
    queryKey: [MEDIA_LIBRARY_KEY],
    enabled: options.enabled ?? true,
    queryFn: async () => {
      // Fetch all media
      const { data: mediaRows, error } = await supabase
        .from("media")
        .select("*")
        .order("created_at", { ascending: false });

      if (error) throw error;

      const rows = mediaRows || [];

      // Collect source ids per type for batch label lookup
      const missionIds = [...new Set(rows.filter((r) => r.source_type === "mission").map((r) => r.source_id))];
      const eventIds = [...new Set(rows.filter((r) => r.source_type === "event").map((r) => r.source_id))];
      const trainingIds = [...new Set(rows.filter((r) => r.source_type === "training").map((r) => r.source_id))];
      const crmIds = [...new Set(rows.filter((r) => r.source_type === "crm").map((r) => r.source_id))];
      const contentIds = [...new Set(rows.filter((r) => r.source_type === "content").map((r) => r.source_id))];
      const lmsIds = [...new Set(rows.filter((r) => r.source_type === "lms").map((r) => r.source_id))];

      const watchIds = [...new Set(rows.filter((r) => r.source_type === "watch").map((r) => r.source_id))];

      // Fetch labels
      const labelMap: Record<string, { label: string; emoji: string | null; color: string | null; tags: string[] }> = {};

      if (missionIds.length > 0) {
        const { data } = await supabase
          .from("missions")
          .select("id, title, emoji, color, tags")
          .in("id", missionIds);
        (data || []).forEach((m) => {
          labelMap[m.id] = { label: m.title, emoji: m.emoji ?? null, color: m.color, tags: m.tags || [] };
        });
      }

      if (eventIds.length > 0) {
        const { data } = await supabase
          .from("events")
          .select("id, title")
          .in("id", eventIds);
        (data || []).forEach((e) => {
          labelMap[e.id] = { label: e.title, emoji: null, color: null, tags: ["événement"] };
        });
      }

      if (trainingIds.length > 0) {
        const { data } = await supabase
          .from("trainings")
          .select("id, training_name")
          .in("id", trainingIds);
        (data || []).forEach((t) => {
          labelMap[t.id] = { label: t.training_name, emoji: null, color: null, tags: ["formation"] };
        });
      }

      if (crmIds.length > 0) {
        const { data } = await supabase
          .from("crm_cards")
          .select("id, title, emoji")
          .in("id", crmIds);
        (data || []).forEach((c) => {
          labelMap[c.id] = { label: c.title, emoji: c.emoji ?? null, color: null, tags: ["opportunité"] };
        });
      }

      if (contentIds.length > 0) {
        const { data } = await supabase
          .from("content_cards")
          .select("id, title, emoji")
          .in("id", contentIds);
        (data || []).forEach((c) => {
          labelMap[c.id] = { label: c.title, emoji: c.emoji ?? null, color: null, tags: ["contenu"] };
        });
      }

      if (lmsIds.length > 0) {
        // LMS media may be scoped to a course (bulk uploads) or a lesson (per-lesson uploads).
        const [{ data: courseRows }, { data: lessonRows }] = await Promise.all([
          supabase.from("lms_courses").select("id, title").in("id", lmsIds),
          supabase.from("lms_lessons").select("id, title").in("id", lmsIds),
        ]);
        (courseRows || []).forEach((c) => {
          labelMap[c.id] = { label: c.title, emoji: null, color: null, tags: ["formation en ligne"] };
        });
        (lessonRows || []).forEach((l) => {
          // Lesson lookup takes precedence when the id resolves to a lesson.
          labelMap[l.id] = { label: l.title, emoji: null, color: null, tags: ["formation en ligne", "leçon"] };
        });
      }

      if (watchIds.length > 0) {
        const { data, error: watchError } = await supabase.from("watch_items").select("id, title, tags").in("id", watchIds);
        if (watchError) throw watchError;
        (data || []).forEach((item) => {
          labelMap[item.id] = { label: item.title, emoji: null, color: null, tags: ["veille", ...(item.tags || [])] };
        });
      }

      return rows.map((row: any): MediaItem => {
        const info = labelMap[row.source_id] || { label: "Inconnu", emoji: null, color: null, tags: [] };
        return {
          id: row.id,
          file_url: row.file_url,
          file_name: row.file_name,
          file_type: row.file_type as MediaItem["file_type"],
          mime_type: row.mime_type,
          file_size: row.file_size,
          position: row.position,
          source_type: row.source_type as MediaSourceType,
          source_id: row.source_id,
          created_at: row.created_at,
          created_by: row.created_by,
          is_deliverable: row.is_deliverable ?? false,
          transcript: row.transcript ?? null,
          tags: row.tags || [],
          source_label: info.label,
          source_emoji: info.emoji,
          source_color: info.color,
          source_tags: info.tags,
        };
      });
    },
  });
};

// ── Fetch media for a specific entity ────────────────────────────────
export const useEntityMedia = (sourceType: MediaSourceType, sourceId: string | undefined) => {
  return useQuery({
    queryKey: [ENTITY_MEDIA_KEY, sourceType, sourceId],
    enabled: !!sourceId,
    refetchInterval: (query) => {
      const rows = (query.state.data as MediaItem[] | undefined) || [];
      return rows.some((m) => m.transcription_status === "pending" || m.transcription_status === "processing")
        ? 10_000
        : false;
    },
    queryFn: async () => {
      const { data, error } = await supabase
        .from("media")
        .select("*")
        .eq("source_type", sourceType)
        .eq("source_id", sourceId)
        .order("position", { ascending: true })
        .order("created_at", { ascending: true });

      if (error) throw error;

      return (data || []) as unknown as MediaItem[];
    },
  });
};

/** Invalidate both media caches. If source info is provided, also targets the entity-specific cache. */
function invalidateMediaCaches(qc: QueryClient, sourceType?: MediaSourceType, sourceId?: string) {
  qc.invalidateQueries({ queryKey: [MEDIA_LIBRARY_KEY] });
  if (sourceType && sourceId) {
    qc.invalidateQueries({ queryKey: [ENTITY_MEDIA_KEY, sourceType, sourceId] });
  } else {
    qc.invalidateQueries({ queryKey: [ENTITY_MEDIA_KEY] });
  }
}

// ── Add media ────────────────────────────────────────────────────────
export const useAddMedia = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: {
      file_url: string;
      file_name: string;
      file_type: "image" | "video" | "video_link" | "audio" | "document";
      mime_type: string | null;
      file_size: number | null;
      position: number;
      source_type: MediaSourceType;
      source_id: string;
    }) => {
      const { data: session } = await supabase.auth.getSession();
      const userId = session.session?.user?.id;
      const { data, error } = await supabase
        .from("media")
        .insert({ ...input, created_by: userId })
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: (_, variables) => {
      invalidateMediaCaches(queryClient, variables.source_type, variables.source_id);
    },
  });
};

const SIGNED_UPLOAD_THRESHOLD = 5 * 1024 * 1024; // 5MB

export const useUploadEventMedia = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ file, eventId, onProgress }: { file: File; eventId: string; onProgress?: UploadProgressCallback }) => {
      assertMediaFileSupported(file);
      // Large files bypass the edge-function FormData path (which has a strict
      // body limit) and are uploaded directly to storage via a signed URL.
      if (file.size > SIGNED_UPLOAD_THRESHOLD) {
        const mimeType = resolveContentType(file);
        const normalizedFile = new File([file], file.name, { type: mimeType, lastModified: file.lastModified });

        const { data: signed, error: signedError } = await supabase.functions.invoke(
          "create-event-media-upload-url",
          { body: { eventId, fileName: file.name || "media" } },
        );
        if (signedError) throw signedError;
        const signedResult = signed as { path?: string; token?: string; publicUrl?: string; bucket?: string } | null;
        const path = signedResult?.path;
        const token = signedResult?.token;
        const publicUrl = signedResult?.publicUrl;
        const bucket = signedResult?.bucket || "media";
        if (!path || !token || !publicUrl) throw new Error("Réponse d'upload invalide");

        if (onProgress) {
          await uploadSignedFile(bucket, path, token, normalizedFile, mimeType, false, onProgress);
        } else {
          const { error: uploadError } = await supabase.storage.from(bucket).uploadToSignedUrl(path, token, normalizedFile, { contentType: mimeType, upsert: false });
          if (uploadError) throw uploadError;
        }

        const { data: regData, error: regError } = await supabase.functions.invoke(
          "register-event-media",
          {
            body: {
              eventId,
              path,
              publicUrl,
              fileName: file.name || "media",
              mimeType,
              fileSize: file.size,
            },
          },
        );
        if (regError) throw regError;
        const media = (regData as { media?: unknown } | null)?.media;
        if (!media) throw new Error("Média introuvable après enregistrement");
        return media as MediaItem;
      }

      const formData = new FormData();
      formData.append("eventId", eventId);
      formData.append("file", file, file.name || "media");

      if (onProgress) {
        const data = await uploadMediaEdge("upload-event-media", formData, onProgress);
        if (!data.media) throw new Error("Média introuvable après upload");
        return data.media;
      }

      const { data, error } = await supabase.functions.invoke("upload-event-media", {
        body: formData,
      });

      if (error) throw error;
      const media = (data as { media?: unknown } | null)?.media;
      if (!media) throw new Error("Média introuvable après upload");
      return media as MediaItem;
    },
    onSuccess: (_, variables) => {
      invalidateMediaCaches(queryClient, "event", variables.eventId);
    },
  });
};

export const useUploadMissionMedia = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ file, missionId, onProgress }: { file: File; missionId: string; onProgress?: UploadProgressCallback }) => {
      assertMediaFileSupported(file);
      if (file.size > SIGNED_UPLOAD_THRESHOLD) {
        const fileUrl = await uploadMediaFile(file, "mission", missionId, onProgress);
        const { data: { session } } = await supabase.auth.getSession();
        if (!session) throw new Error("Veuillez vous reconnecter avant l'enregistrement");
        const mimeType = resolveContentType(file);
        const { data, error } = await supabase.from("media").insert({
          file_url: fileUrl, file_name: file.name, file_size: file.size,
          mime_type: mimeType, file_type: mimeType.startsWith("video/") ? "video" : mimeType.startsWith("audio/") ? "audio" : "image",
          source_type: "mission", source_id: missionId, position: 0, created_by: session.user.id,
        }).select().single();
        if (error) throw error;
        if (!data) throw new Error("Média introuvable après enregistrement");
        return { ...data, source_label: "", source_emoji: null, source_color: null, source_tags: [] } as unknown as MediaItem;
      }
      const formData = new FormData();
      formData.append("missionId", missionId);
      formData.append("file", file, file.name || "media");

      if (onProgress) {
        const data = await uploadMediaEdge("upload-mission-media", formData, onProgress);
        if (!data.media) throw new Error("Média introuvable après upload");
        return data.media;
      }

      const { data, error } = await supabase.functions.invoke("upload-mission-media", {
        body: formData,
      });

      if (error) throw error;
      const media = (data as { media?: unknown } | null)?.media;
      if (!media) throw new Error("Média introuvable après upload");
      return media as MediaItem;
    },
    onSuccess: (_, variables) => {
      invalidateMediaCaches(queryClient, "mission", variables.missionId);
    },
  });
};

// ── Delete media ─────────────────────────────────────────────────────
export const useDeleteMedia = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, sourceType, sourceId }: { id: string; sourceType: MediaSourceType; sourceId: string }) => {
      const { error } = await supabase
        .from("media")
        .delete()
        .eq("id", id);
      if (error) throw error;
      return { sourceType, sourceId };
    },
    onSuccess: ({ sourceType, sourceId }) => {
      invalidateMediaCaches(queryClient, sourceType, sourceId);
      // Les visuels des contenus sociaux repassent à null (ON DELETE SET NULL).
      queryClient.invalidateQueries({ queryKey: SOCIAL_CONTENTS_KEY });
    },
  });
};

// ── Update media tags ────────────────────────────────────────────────
export const useUpdateMediaTags = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, tags }: { id: string; tags: string[] }) => {
      const { error } = await supabase
        .from("media")
        .update({ tags })
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      invalidateMediaCaches(queryClient);
    },
  });
};

// ── Toggle deliverable ───────────────────────────────────────────────
export const useToggleMediaDeliverable = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, sourceType, sourceId, is_deliverable }: { id: string; sourceType: MediaSourceType; sourceId: string; is_deliverable: boolean }) => {
      const { error } = await supabase
        .from("media")
        .update({ is_deliverable })
        .eq("id", id);
      if (error) throw error;
      return { sourceType, sourceId };
    },
    onSuccess: ({ sourceType, sourceId }) => {
      invalidateMediaCaches(queryClient, sourceType, sourceId);
    },
  });
};

// ── Reorder media ────────────────────────────────────────────────────
export const useReorderMedia = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      items,
    }: {
      sourceType: MediaSourceType;
      sourceId: string;
      items: { id: string; position: number }[];
    }) => {
      await Promise.all(
        items.map(({ id, position }) =>
          supabase.from("media").update({ position }).eq("id", id)
        )
      );
    },
    onSuccess: (_, { sourceType, sourceId }) => {
      invalidateMediaCaches(queryClient, sourceType, sourceId);
    },
  });
};

// ── Rename media ─────────────────────────────────────────────────────
export const useRenameMedia = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, file_name }: { id: string; file_name: string }) => {
      const { error } = await supabase
        .from("media")
        .update({ file_name })
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      invalidateMediaCaches(queryClient);
    },
  });
};

// ── Request server-side transcription ────────────────────────────────
/** Met l'audio en file d'attente ; le serveur soumet et suit la tâche. */
export const useRequestMediaTranscription = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, sourceType, sourceId }: { id: string; sourceType: MediaSourceType; sourceId: string }) => {
      const { error } = await supabase
        .from("media")
        .update({
          transcription_status: "pending",
          assemblyai_transcript_id: null,
          transcription_error: null,
          transcription_updated_at: null,
        } as never)
        .eq("id", id);
      if (error) throw error;
      // Lance tout de suite plutôt que d'attendre la tâche planifiée.
      await invokeEdge("process-mission-audio-transcriptions", { mediaId: id });
      return { sourceType, sourceId };
    },
    onSuccess: ({ sourceType, sourceId }) => {
      invalidateMediaCaches(queryClient, sourceType, sourceId);
    },
  });
};

// ── Update transcript ────────────────────────────────────────────────
export const useUpdateMediaTranscript = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, transcript, sourceType, sourceId }: { id: string; transcript: string; sourceType: MediaSourceType; sourceId: string }) => {
      const { error } = await supabase
        .from("media")
        .update({ transcript })
        .eq("id", id);
      if (error) throw error;
      return { sourceType, sourceId };
    },
    onSuccess: ({ sourceType, sourceId }) => {
      invalidateMediaCaches(queryClient, sourceType, sourceId);
    },
  });
};


export const uploadMediaFile = async (file: File, sourceType: MediaSourceType, sourceId: string, onProgress?: UploadProgressCallback) => {
  assertMediaFileSupported(file);
  const resolvedContentType = resolveContentType(file);

  // Some browsers (notably iOS Safari) attach unsupported non-standard MIME types
  // to the File object (e.g. audio/x-m4a). Rebuild the file with normalized type
  // so storage validation checks the supported MIME.
  const normalizedFile =
    file.type && file.type !== resolvedContentType
      ? new File([file], file.name, {
          type: resolvedContentType,
          lastModified: file.lastModified,
        })
      : file;

  // Get a signed upload URL — uploads stream directly to storage and avoid
  // the edge function payload/memory limits that break files > a few MB.
  const { data: signed, error: signedError } = await supabase.functions.invoke(
    "create-media-upload-url",
    { body: { sourceType, sourceId, fileName: file.name || "media" } },
  );
  if (signedError) throw signedError;
  const { path, token, publicUrl, bucket } = (signed ?? {}) as {
    path?: string; token?: string; publicUrl?: string; bucket?: string;
  };
  if (!path || !token || !publicUrl || !bucket) {
    throw new Error("URL signée d'upload introuvable");
  }

  // Large files: resumable chunked upload on the same signed token, because a
  // single request of tens of MB drops on Safari/mobile networks ("Load failed").
  if (normalizedFile.size > 6 * 1024 * 1024) {
    await new Promise<void>((resolve, reject) => {
      const upload = new Upload(normalizedFile, {
        endpoint: `${import.meta.env.VITE_SUPABASE_URL}/storage/v1/upload/resumable/sign`,
        retryDelays: [0, 1000, 3000, 5000, 10000, 20000],
        chunkSize: 6 * 1024 * 1024,
        headers: {
          apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
          "x-signature": token,
        },
        metadata: { bucketName: bucket, objectName: path, contentType: resolvedContentType, cacheControl: "3600" },
        onError: (err) => reject(new Error(err.message || "Upload réseau échoué")),
        onProgress: (loaded, total) => { if (total > 0) onProgress?.(Math.round(loaded / total * 100)); },
        onSuccess: () => resolve(),
      });
      upload.start();
    });
    return publicUrl;
  }

  let lastError: unknown = null;
  for (let attempt = 0; attempt < 3; attempt++) {
    if (onProgress) {
      try {
        await uploadSignedFile(bucket, path, token, normalizedFile, resolvedContentType, true, onProgress);
        return publicUrl;
      } catch (error) {
        lastError = error;
        await new Promise((r) => setTimeout(r, 1000 * (attempt + 1)));
        continue;
      }
    }
    const { error: uploadError } = await supabase.storage
      .from(bucket)
      .uploadToSignedUrl(path, token, normalizedFile, { contentType: resolvedContentType, upsert: true });
    if (!uploadError) return publicUrl;
    lastError = uploadError;
    await new Promise((r) => setTimeout(r, 1000 * (attempt + 1)));
  }
  throw lastError;
};

/**
 * Register a file (already uploaded to any bucket) into the central media library.
 * Skips silently if the file_url is already registered.
 */
export const registerMediaEntry = async (entry: {
  file_url: string;
  file_name: string;
  file_type: "image" | "video" | "video_link" | "audio";
  mime_type: string | null;
  file_size: number | null;
  source_type: MediaSourceType;
  source_id: string;
}) => {
  try {
    const { data: session } = await supabase.auth.getSession();
    const userId = session.session?.user?.id || null;
    await supabase.from("media").insert({
      ...entry,
      position: 0,
      created_by: userId,
    });
  } catch {
    // Best-effort: don't break the upload flow if registration fails
    console.warn("Failed to register media entry:", entry.file_url);
  }
};

export const deleteMediaFile = async (fileUrl: string) => {
  const url = new URL(fileUrl);

  // Handle files in any of the known buckets
  const buckets = ["media", "mission-media", "event-media", "training-media", "content-images", "training-supports", "watch"];
  for (const bucket of buckets) {
    const marker = `/${bucket}/`;
    const idx = url.pathname.indexOf(marker);
    if (idx !== -1) {
      const filePath = decodeURIComponent(url.pathname.slice(idx + marker.length));
      await supabase.storage.from(bucket).remove([filePath]);
      return;
    }
  }
};
