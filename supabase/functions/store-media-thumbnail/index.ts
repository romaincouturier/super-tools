import { handleFileUpload } from "../_shared/upload-handler.ts";
import { isStaffUser } from "../_shared/cron-auth.ts";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_BYTES = 400 * 1024;

/** Buckets privés : leur contenu ne doit jamais recevoir de vignette dans un bucket public. */
const PRIVATE_BUCKETS = new Set([
  "book-productions",
  "client-pearls",
  "crm-attachments",
  "devis-pdfs",
  "participant-files",
  "training-documents",
]);

function isPublicBucketUrl(url: string): boolean {
  const m = url.match(/\/storage\/v1\/object\/public\/([^/]+)\//);
  return !!m && !PRIVATE_BUCKETS.has(m[1]);
}

/**
 * Mémorise la vignette (JPEG réduit) d'un média : grande photo ou image figée
 * d'une vidéo. Réservé à l'équipe, une seule fois par média, fichiers publics
 * uniquement. Le fichier d'origine n'est jamais touché.
 */
Deno.serve((req) =>
  handleFileUpload(req, {
    name: "store-media-thumbnail",
    bucket: "media",
    resolveContentType: () => "image/jpeg",
    validateParams: (form) => {
      const mediaId = String(form.get("mediaId") || "");
      if (!UUID.test(mediaId)) throw new Error("mediaId invalide");
      const file = form.get("file");
      if (file instanceof File && (file.size > MAX_BYTES || file.type !== "image/jpeg")) {
        throw new Error("Vignette invalide (JPEG de 400 Ko maximum)");
      }
      return { mediaId };
    },
    authorize: async (admin, userId, { mediaId }) => {
      if (!(await isStaffUser(admin, userId))) return false;
      const { data } = await admin
        .from("media")
        .select("file_url, file_type, thumbnail_url")
        .eq("id", mediaId)
        .maybeSingle();
      return (
        !!data &&
        !data.thumbnail_url &&
        (data.file_type === "image" || data.file_type === "video") &&
        isPublicBucketUrl(data.file_url)
      );
    },
    buildPath: ({ mediaId }) => `thumbs/${mediaId}.jpg`,
    persist: async (admin, { mediaId }, publicUrl) => {
      const { error } = await admin
        .from("media")
        .update({ thumbnail_url: publicUrl })
        .eq("id", mediaId)
        .is("thumbnail_url", null);
      if (error) throw new Error(error.message || "Erreur d'enregistrement");
      return { thumbnailUrl: publicUrl };
    },
  })
);
