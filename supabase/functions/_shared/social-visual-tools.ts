// attach_social_visual : rapatrie un export Canva dans la Médiathèque et le
// rattache à une déclinaison sociale. Côté serveur uniquement.

export const CANVA_EXPORT_HOST = "export-download.canva.com";
export const SOCIAL_VISUAL_MAX_BYTES = 25 * 1024 * 1024;
export const SOCIAL_VISUAL_MIMES = ["image/png", "image/jpeg", "application/pdf"];
const MAX_REDIRECTS = 3;
import { canvaSourceRef, isValidCanvaDesignId } from "./canva-link.ts";
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** URL https sur l'hôte exact d'export Canva, sans identifiants ni port. */
export function assertCanvaExportUrl(raw: string): URL {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new Error("source_url invalide");
  }
  if (url.protocol !== "https:" || url.hostname.toLowerCase() !== CANVA_EXPORT_HOST || url.port || url.username || url.password) {
    throw new Error(`source_url refusée : seule une URL https sur ${CANVA_EXPORT_HOST} est acceptée`);
  }
  return url;
}

/** Type réel d'après les premiers octets (le Content-Type annoncé ne suffit pas). */
export function sniffMime(bytes: Uint8Array): string | null {
  if (bytes.length >= 8 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) return "image/png";
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "image/jpeg";
  if (bytes.length >= 5 && String.fromCharCode(...bytes.slice(0, 5)) === "%PDF-") return "application/pdf";
  return null;
}

const EXT: Record<string, string> = { "image/png": "png", "image/jpeg": "jpg", "application/pdf": "pdf" };

export function sanitizeVisualFileName(name: string, mime: string): string {
  const base = name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-zA-Z0-9._-]/g, "_").toLowerCase().slice(0, 120) || "visuel";
  return /\.[a-z0-9]{2,4}$/.test(base) ? base : `${base}.${EXT[mime]}`;
}

async function download(start: URL, fetchFn: typeof fetch): Promise<{ bytes: Uint8Array; mime: string }> {
  let url = start;
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    const res = await fetchFn(url.toString(), { redirect: "manual" });
    if (res.status >= 300 && res.status < 400) {
      const loc = res.headers.get("location");
      if (!loc) throw new Error("Redirection sans destination");
      url = assertCanvaExportUrl(new URL(loc, url).toString());
      continue;
    }
    if (!res.ok || !res.body) throw new Error(`Téléchargement impossible (HTTP ${res.status}) : le lien Canva a peut-être expiré`);
    const declared = Number(res.headers.get("content-length") || 0);
    if (declared > SOCIAL_VISUAL_MAX_BYTES) throw new Error("Fichier trop volumineux (25 Mo maximum)");
    const reader = res.body.getReader();
    const chunks: Uint8Array[] = [];
    let total = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.length;
      if (total > SOCIAL_VISUAL_MAX_BYTES) {
        await reader.cancel();
        throw new Error("Fichier trop volumineux (25 Mo maximum)");
      }
      chunks.push(value);
    }
    if (!total) throw new Error("Fichier vide");
    const bytes = new Uint8Array(total);
    let o = 0;
    for (const c of chunks) { bytes.set(c, o); o += c.length; }
    const mime = sniffMime(bytes);
    if (!mime) throw new Error(`Type refusé : seuls ${SOCIAL_VISUAL_MIMES.join(", ")} sont acceptés`);
    return { bytes, mime };
  }
  throw new Error("Trop de redirections");
}

async function sha256Hex(bytes: Uint8Array): Promise<string> {
  const d = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(d)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

// deno-lint-ignore no-explicit-any
type Db = any;

/** Chemin Storage d'une URL publique du bucket media, null si l'URL vient d'ailleurs. */
export function mediaStoragePath(fileUrl: string): string | null {
  const marker = "/storage/v1/object/public/media/";
  const i = fileUrl.indexOf(marker);
  return i < 0 ? null : decodeURIComponent(fileUrl.slice(i + marker.length).split("?")[0]);
}

type MediaRow = { id: string; file_url: string; mime_type: string | null; file_size: number | null };

/**
 * Dédoublonnage : avec un design Canva, le média de la déclinaison portant la même
 * source_ref est remplacé (Canva régénère des octets différents à chaque export) ;
 * sans design, un contenu identique (sha256) est réutilisé.
 */
export type DedupDecision = { action: "replace"; media: MediaRow } | { action: "reuse"; media: MediaRow } | { action: "create" };

export async function decideDedup(supabase: Db, postId: string, currentMediaId: string | null, sourceRef: string | null, hash: string): Promise<DedupDecision> {
  if (sourceRef) {
    const { data, error } = await supabase
      .from("media").select("id, file_url, mime_type, file_size, source_type, source_id").eq("source_ref", sourceRef)
      .order("created_at", { ascending: true });
    if (error) throw new Error(error.message);
    const own = (data ?? []).find((m: { id: string; source_type: string; source_id: string }) =>
      m.id === currentMediaId || (m.source_type === "social_post" && m.source_id === postId));
    return own ? { action: "replace", media: own } : { action: "create" };
  }
  const { data: existing } = await supabase
    .from("media").select("id, file_url, mime_type, file_size").eq("content_hash", hash)
    .order("created_at", { ascending: true }).limit(1).maybeSingle();
  return existing ? { action: "reuse", media: existing } : { action: "create" };
}

export async function attachSocialVisual(
  supabase: Db,
  input: { post_id: string; source_url: string; file_name?: string; canva_design_id?: string; page?: number },
  userId: string | null,
  audit: (msg: string) => Promise<void> | void,
  fetchFn: typeof fetch = fetch,
): Promise<string> {
  const postId = (input.post_id || "").trim();
  if (!UUID_RE.test(postId)) throw new Error("post_id doit être un UUID de social_posts");
  const url = assertCanvaExportUrl((input.source_url || "").trim());
  const designId = input.canva_design_id?.trim() || null;
  if (designId && !isValidCanvaDesignId(designId)) throw new Error("canva_design_id invalide : identifiant Canva commençant par D");
  const page = input.page ?? null;
  if (page != null && (!Number.isInteger(page) || page < 1)) throw new Error("page doit être un entier supérieur ou égal à 1");
  if (page != null && !designId) throw new Error("page exige canva_design_id");
  const sourceRef = designId ? canvaSourceRef(designId, page) : null;

  const { data: post, error: postErr } = await supabase
    .from("social_posts").select("id, publication_status, media_id, canva_design_id").eq("id", postId).maybeSingle();
  if (postErr) throw new Error(postErr.message);
  if (!post) throw new Error(`Déclinaison introuvable : aucune ligne social_posts avec l'id ${postId}`);
  if (post.publication_status === "published") {
    throw new Error("Déclinaison déjà publiée : son visuel n'est pas modifié par cet outil");
  }

  const { bytes, mime } = await download(url, fetchFn);
  const hash = await sha256Hex(bytes);

  const decision = await decideDedup(supabase, postId, post.media_id ?? null, sourceRef, hash);
  const reused = decision.action === "reuse";
  const replaced = decision.action === "replace";
  let media: MediaRow;
  if (decision.action === "reuse") {
    media = decision.media;
  } else {
    const oldPath = decision.action === "replace" ? mediaStoragePath(decision.media.file_url) : null;
    const name = sanitizeVisualFileName(input.file_name?.trim() || url.pathname.split("/").pop() || "visuel", mime);
    const path = `social_post/${postId}/${Date.now()}_${name}`;
    const { error: upErr } = await supabase.storage.from("media").upload(path, bytes, { contentType: mime, upsert: false });
    if (upErr) throw new Error(`Upload impossible : ${upErr.message}`);
    const { data: pub } = supabase.storage.from("media").getPublicUrl(path);
    const fields = {
      file_url: pub.publicUrl,
      file_type: mime === "application/pdf" ? "document" : "image",
      mime_type: mime,
      file_size: bytes.length,
      content_hash: hash,
    };
    const query = decision.action === "replace"
      ? supabase.from("media").update(fields).eq("id", decision.media.id)
      : supabase.from("media").insert({
        ...fields,
        file_name: input.file_name?.trim() || name,
        source_type: "social_post",
        source_id: postId,
        source_ref: sourceRef,
        position: 0,
        created_by: userId,
      });
    const { data: saved, error } = await query.select("id, file_url, mime_type, file_size").single();
    if (error) {
      await supabase.storage.from("media").remove([path]);
      throw new Error(error.message);
    }
    media = saved;
    if (oldPath && oldPath !== path) await supabase.storage.from("media").remove([oldPath]);
  }

  // Même chemin que l'enregistrement d'un contenu non publié : UPDATE de media_id,
  // le trigger social_posts_propagate_text recopie sur les déclinaisons synchronisées.
  const patch: Record<string, string> = { media_id: media.id };
  if (designId && !post.canva_design_id) patch.canva_design_id = designId;
  const { data: updated, error: updErr } = await supabase
    .from("social_posts").update(patch)
    .eq("id", postId).neq("publication_status", "published").select("id");
  if (updErr) throw new Error(updErr.message);
  if (!updated?.length) throw new Error("Déclinaison publiée entre-temps : visuel non rattaché");

  await audit(`attach_social_visual sur social_post ${postId}: media ${media.id} (${mime}, ${bytes.length} octets, réutilisé=${reused}, remplacé=${replaced}${sourceRef ? `, ${sourceRef}` : ""})`);

  return JSON.stringify({
    media_id: media.id,
    file_url: media.file_url,
    mime_type: media.mime_type ?? mime,
    file_size: media.file_size ?? bytes.length,
    reused,
    replaced,
  });
}

/**
 * Déclinaisons non publiées à importer depuis Canva : lien présent sans fichier,
 * ou fichier issu d'un autre design que celui du lien actuel.
 */
export interface ImportCandidate {
  id: string;
  media_id: string | null;
  canva_url: string | null;
  canva_design_id: string | null;
  media_source_ref: string | null;
}

export function needsCanvaImport(p: ImportCandidate): "missing_file" | "link_changed" | null {
  if (!p.canva_url) return null;
  if (!p.media_id) return "missing_file";
  if (p.canva_design_id && p.media_source_ref?.startsWith("canva:")) {
    const ref = p.media_source_ref.split(":")[1];
    if (ref !== p.canva_design_id) return "link_changed";
  }
  return null;
}

export async function listSocialPostsToImport(supabase: Db, limit = 100): Promise<string> {
  const { data, error } = await supabase
    .from("social_posts")
    .select("id, scheduled_at, canva_url, canva_design_id, media_id, channel:social_channels(name), grp:social_content_groups(title), media:media(source_ref)")
    .not("canva_url", "is", null)
    .neq("publication_status", "published")
    .order("scheduled_at", { ascending: true, nullsFirst: false })
    .limit(500);
  if (error) throw new Error(error.message);
  // deno-lint-ignore no-explicit-any
  const rows = (data ?? []).map((r: any) => ({ ...r, media_source_ref: r.media?.source_ref ?? null }))
    // deno-lint-ignore no-explicit-any
    .map((r: any) => ({ r, reason: needsCanvaImport(r) }))
    // deno-lint-ignore no-explicit-any
    .filter((x: any) => x.reason)
    .slice(0, limit)
    // deno-lint-ignore no-explicit-any
    .map(({ r, reason }: any) => ({
      post_id: r.id,
      title: r.grp?.title ?? null,
      channel: r.channel?.name ?? null,
      scheduled_at: r.scheduled_at,
      canva_url: r.canva_url,
      canva_design_id: r.canva_design_id,
      reason,
    }));
  return JSON.stringify({ count: rows.length, posts: rows });
}
