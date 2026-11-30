// attach_social_visual : rapatrie un export Canva dans la Médiathèque et le
// rattache à une déclinaison sociale. Côté serveur uniquement.

export const CANVA_EXPORT_HOST = "export-download.canva.com";
export const SOCIAL_VISUAL_MAX_BYTES = 25 * 1024 * 1024;
export const SOCIAL_VISUAL_MIMES = ["image/png", "image/jpeg", "application/pdf"];
const MAX_REDIRECTS = 3;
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

export async function attachSocialVisual(
  supabase: Db,
  input: { post_id: string; source_url: string; file_name?: string },
  userId: string | null,
  audit: (msg: string) => Promise<void> | void,
  fetchFn: typeof fetch = fetch,
): Promise<string> {
  const postId = (input.post_id || "").trim();
  if (!UUID_RE.test(postId)) throw new Error("post_id doit être un UUID de social_posts");
  const url = assertCanvaExportUrl((input.source_url || "").trim());

  const { data: post, error: postErr } = await supabase
    .from("social_posts").select("id, publication_status").eq("id", postId).maybeSingle();
  if (postErr) throw new Error(postErr.message);
  if (!post) throw new Error(`Déclinaison introuvable : aucune ligne social_posts avec l'id ${postId}`);
  if (post.publication_status === "published") {
    throw new Error("Déclinaison déjà publiée : son visuel n'est pas modifié par cet outil");
  }

  const { bytes, mime } = await download(url, fetchFn);
  const hash = await sha256Hex(bytes);

  let reused = false;
  let media: { id: string; file_url: string; mime_type: string | null; file_size: number | null };
  const { data: existing } = await supabase
    .from("media").select("id, file_url, mime_type, file_size").eq("content_hash", hash)
    .order("created_at", { ascending: true }).limit(1).maybeSingle();
  if (existing) {
    media = existing;
    reused = true;
  } else {
    const name = sanitizeVisualFileName(input.file_name?.trim() || url.pathname.split("/").pop() || "visuel", mime);
    const path = `social_post/${postId}/${Date.now()}_${name}`;
    const { error: upErr } = await supabase.storage.from("media").upload(path, bytes, { contentType: mime, upsert: false });
    if (upErr) throw new Error(`Upload impossible : ${upErr.message}`);
    const { data: pub } = supabase.storage.from("media").getPublicUrl(path);
    const { data: created, error } = await supabase.from("media").insert({
      file_url: pub.publicUrl,
      file_name: input.file_name?.trim() || name,
      file_type: mime === "application/pdf" ? "document" : "image",
      mime_type: mime,
      file_size: bytes.length,
      content_hash: hash,
      source_type: "social_post",
      source_id: postId,
      position: 0,
      created_by: userId,
    }).select("id, file_url, mime_type, file_size").single();
    if (error) {
      await supabase.storage.from("media").remove([path]);
      throw new Error(error.message);
    }
    media = created;
  }

  // Même chemin que l'enregistrement d'un contenu non publié : UPDATE de media_id,
  // le trigger social_posts_propagate_text recopie sur les déclinaisons synchronisées.
  const { data: updated, error: updErr } = await supabase
    .from("social_posts").update({ media_id: media.id })
    .eq("id", postId).neq("publication_status", "published").select("id");
  if (updErr) throw new Error(updErr.message);
  if (!updated?.length) throw new Error("Déclinaison publiée entre-temps : visuel non rattaché");

  await audit(`attach_social_visual sur social_post ${postId}: media ${media.id} (${mime}, ${bytes.length} octets, réutilisé=${reused})`);

  return JSON.stringify({
    media_id: media.id,
    file_url: media.file_url,
    mime_type: media.mime_type ?? mime,
    file_size: media.file_size ?? bytes.length,
    reused,
  });
}
