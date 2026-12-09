import { supabase } from "@/integrations/supabase/client";
import { isPrivateStorageUrl, parseStorageUrl } from "@/lib/storageUrl";
import { reportHandledError } from "@/lib/sentry";

const THUMB_MAX_SIDE = 480;
const inFlight = new Set<string>();

/** Dimensions d'une vignette qui tient dans `max` px sans déformer ni agrandir. */
export function thumbnailSize(width: number, height: number, max = THUMB_MAX_SIDE) {
  if (!width || !height) return null;
  const ratio = Math.min(1, max / Math.max(width, height));
  return { width: Math.max(1, Math.round(width * ratio)), height: Math.max(1, Math.round(height * ratio)) };
}

/**
 * Une vignette n'est mémorisée que pour un fichier d'un bucket public : elle est
 * rangée dans un bucket public et ne doit pas exposer un fichier privé.
 */
export function canStoreMediaThumbnail(item: { id?: string; file_url: string; thumbnail_url?: string | null }) {
  return !!item.id && !item.thumbnail_url && !!parseStorageUrl(item.file_url) && !isPrivateStorageUrl(item.file_url);
}

/**
 * Mémorise la vignette d'un média à partir de l'image ou de la vidéo déjà
 * affichée, pour que les appareils qui ne savent pas la calculer (iPad, très
 * grandes photos) la reçoivent toute prête. L'écriture passe par la fonction
 * `store-media-thumbnail` (règle [026]). Silencieux en cas d'échec.
 */
export async function storeMediaThumbnail(
  mediaId: string,
  source: HTMLImageElement | HTMLVideoElement,
): Promise<string | null> {
  if (inFlight.has(mediaId)) return null;
  inFlight.add(mediaId);
  try {
    const isVideo = source instanceof HTMLVideoElement;
    const size = thumbnailSize(
      isVideo ? source.videoWidth : source.naturalWidth,
      isVideo ? source.videoHeight : source.naturalHeight,
    );
    if (!size) return null;
    const canvas = document.createElement("canvas");
    canvas.width = size.width;
    canvas.height = size.height;
    canvas.getContext("2d")?.drawImage(source, 0, 0, size.width, size.height);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.75));
    if (!blob || blob.size < 1024) return null;

    const form = new FormData();
    form.append("mediaId", mediaId);
    form.append("file", new File([blob], `${mediaId}.jpg`, { type: "image/jpeg" }));
    const { data, error } = await supabase.functions.invoke("store-media-thumbnail", { body: form });
    return error ? null : (data?.thumbnailUrl ?? null);
  } catch (error) {
    // Canvas refusé (CORS) ou réseau : la tuile reste affichée, on réessaiera plus tard.
    reportHandledError(`storeMediaThumbnail: ${error instanceof Error ? error.message : String(error)}`);
    return null;
  } finally {
    inFlight.delete(mediaId);
  }
}
