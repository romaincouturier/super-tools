// upload_media_from_url : importe des images depuis leur URL dans le stockage
// SuperTools (bucket lms-content pour une leçon, bucket media + table media sinon).
// Téléchargement côté serveur uniquement, avec protection SSRF.

export const MEDIA_IMPORT_MAX_BYTES = 10 * 1024 * 1024;
export const MEDIA_IMPORT_MAX_URLS = 20;
export const MEDIA_IMPORT_MAX_REDIRECTS = 3;
export const MEDIA_IMPORT_TIMEOUT_MS = 20_000;
export const MEDIA_IMPORT_SOURCE_TYPES = ["mission", "event", "training", "crm", "content", "lms", "book", "watch", "social_post"] as const;

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const EXT: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/gif": "gif" };
const TOO_BIG = "Fichier trop volumineux (10 Mo maximum)";

export type ResolveFn = (hostname: string) => Promise<string[]>;

function ipv4Octets(ip: string): number[] | null {
  const m = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(ip);
  if (!m) return null;
  const o = m.slice(1).map(Number);
  return o.every((n) => n <= 255) ? o : null;
}

function blockedV4([a, b, c]: number[]): boolean {
  return a === 0 || a === 10 || a === 127 || a >= 224 ||
    (a === 100 && b >= 64 && b <= 127) ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    (a === 192 && b === 0 && (c === 0 || c === 2)) ||
    (a === 198 && (b === 18 || b === 19)) ||
    (a === 198 && b === 51 && c === 100) ||
    (a === 203 && b === 0 && c === 113);
}

/** Développe une adresse IPv6 en 8 groupes de 16 bits ; null si illisible. */
function ipv6Groups(raw: string): number[] | null {
  let ip = raw.split("%")[0].toLowerCase();
  const tail = ip.slice(ip.lastIndexOf(":") + 1);
  const v4 = ipv4Octets(tail);
  if (v4) ip = `${ip.slice(0, ip.lastIndexOf(":") + 1)}${((v4[0] << 8) | v4[1]).toString(16)}:${((v4[2] << 8) | v4[3]).toString(16)}`;
  const halves = ip.split("::");
  if (halves.length > 2) return null;
  const head = halves[0] ? halves[0].split(":") : [];
  const rest = halves.length === 2 && halves[1] ? halves[1].split(":") : [];
  const fill = halves.length === 2 ? 8 - head.length - rest.length : 0;
  if (fill < 0 || (halves.length === 1 && head.length !== 8)) return null;
  const groups = [...head, ...Array(fill).fill("0"), ...rest];
  if (groups.length !== 8 || groups.some((g) => !/^[0-9a-f]{1,4}$/.test(g))) return null;
  return groups.map((g) => parseInt(g, 16));
}

/** Vrai pour toute adresse locale, privée, interne, réservée ou de métadonnées cloud. Illisible = refusée. */
export function isBlockedIp(ip: string): boolean {
  const v4 = ipv4Octets(ip);
  if (v4) return blockedV4(v4);
  const g = ipv6Groups(ip.replace(/^\[|\]$/g, ""));
  if (!g) return true;
  const embedded = [g[6] >> 8, g[6] & 255, g[7] >> 8, g[7] & 255];
  const zeros = (n: number) => g.slice(0, n).every((x) => x === 0);
  if (zeros(6)) return true; // ::, ::1 et adresses IPv4 compatibles
  if (zeros(5) && g[5] === 0xffff) return blockedV4(embedded); // IPv4 mappée
  if (g[0] === 0x64 && g[1] === 0xff9b) return true; // NAT64
  if ((g[0] & 0xfe00) === 0xfc00) return true; // fc00::/7 (privé, dont fd00:ec2::254)
  if ((g[0] & 0xffc0) === 0xfe80 || (g[0] & 0xffc0) === 0xfec0) return true; // lien local, site local
  if ((g[0] & 0xff00) === 0xff00) return true; // multidiffusion
  if (g[0] === 0x2001 && g[1] === 0x0db8) return true; // documentation
  if (g[0] === 0x2002) return blockedV4([g[1] >> 8, g[1] & 255, g[2] >> 8, g[2] & 255]); // 6to4
  return false;
}

async function dohResolve(hostname: string): Promise<string[]> {
  const out: string[] = [];
  for (const type of ["A", "AAAA"]) {
    const res = await fetch(`https://cloudflare-dns.com/dns-query?name=${encodeURIComponent(hostname)}&type=${type}`, {
      headers: { accept: "application/dns-json" },
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) continue;
    const body = await res.json() as { Answer?: { type: number; data: string }[] };
    for (const a of body.Answer ?? []) if (a.type === 1 || a.type === 28) out.push(a.data);
  }
  return out;
}

/** Résolution réelle : DNS du runtime, repli DNS-over-HTTPS si le runtime ne l'autorise pas. */
export const defaultResolve: ResolveFn = async (hostname) => {
  // deno-lint-ignore no-explicit-any
  const deno = (globalThis as any).Deno;
  const out: string[] = [];
  if (deno?.resolveDns) {
    for (const type of ["A", "AAAA"]) {
      try { out.push(...(await deno.resolveDns(hostname, type) as string[])); } catch { /* type absent ou DNS indisponible */ }
    }
  }
  return out.length ? out : await dohResolve(hostname);
};

/** URL https publique : schéma, port, identifiants, puis adresse réellement résolue. */
export async function assertPublicHttpsUrl(raw: string, resolve: ResolveFn): Promise<URL> {
  let url: URL;
  try {
    url = new URL(String(raw).trim());
  } catch {
    throw new Error("URL invalide");
  }
  if (url.protocol !== "https:") throw new Error("URL refusée : https uniquement");
  if (url.username || url.password) throw new Error("URL refusée : identifiants dans l'URL");
  if (url.port && url.port !== "443") throw new Error("URL refusée : port non standard");
  const host = url.hostname.toLowerCase().replace(/\.$/, "");
  const literal = host.startsWith("[") ? host.slice(1, -1) : ipv4Octets(host) ? host : null;
  if (literal) {
    if (isBlockedIp(literal)) throw new Error("URL refusée : adresse locale, privée ou interne");
    return url;
  }
  if (!host.includes(".") || /(^|\.)(localhost|local|internal|localdomain|home\.arpa)$/.test(host)) {
    throw new Error("URL refusée : nom d'hôte local ou interne");
  }
  let addresses: string[];
  try {
    addresses = await resolve(host);
  } catch {
    addresses = [];
  }
  if (!addresses.length) throw new Error("URL refusée : nom d'hôte introuvable");
  if (addresses.some(isBlockedIp)) throw new Error("URL refusée : adresse locale, privée ou interne");
  return url;
}

/** Type réel d'après les premiers octets ; le Content-Type annoncé et l'extension sont ignorés. */
export function sniffImageMime(b: Uint8Array): string | null {
  if (b.length >= 8 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return "image/png";
  if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  const ascii = (from: number, to: number) => String.fromCharCode(...b.slice(from, to));
  if (b.length >= 6 && (ascii(0, 6) === "GIF87a" || ascii(0, 6) === "GIF89a")) return "image/gif";
  if (b.length >= 12 && ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP") return "image/webp";
  return null;
}

function looksLikeSvg(b: Uint8Array): boolean {
  const head = new TextDecoder().decode(b.slice(0, 512)).replace(/^\uFEFF/, "").trimStart().toLowerCase();
  return head.startsWith("<svg") || ((head.startsWith("<?xml") || head.startsWith("<!doctype svg")) && head.includes("<svg"));
}

export function importFileName(requested: string | undefined, finalUrl: URL, mime: string): string {
  let raw = (requested || "").trim();
  if (!raw) {
    try { raw = decodeURIComponent(finalUrl.pathname.split("/").filter(Boolean).pop() || ""); } catch { raw = ""; }
  }
  const base = raw.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\.[a-zA-Z0-9]{2,5}$/, "")
    .replace(/[^a-zA-Z0-9._-]/g, "_").replace(/_+/g, "_").toLowerCase().slice(0, 100).replace(/^[._]+|[._]+$/g, "") || "image";
  return `${base}.${EXT[mime]}`;
}

interface Deps { fetchFn?: typeof fetch; resolve?: ResolveFn; timeoutMs?: number }

export async function downloadImage(raw: string, deps: Deps = {}): Promise<{ bytes: Uint8Array; mime: string; finalUrl: URL }> {
  const fetchFn = deps.fetchFn ?? fetch;
  const resolve = deps.resolve ?? defaultResolve;
  const signal = AbortSignal.timeout(deps.timeoutMs ?? MEDIA_IMPORT_TIMEOUT_MS);
  let target = raw;
  try {
    for (let hop = 0; hop <= MEDIA_IMPORT_MAX_REDIRECTS; hop++) {
      // Chaque saut est recontrôlé avant d'être suivi.
      const url = await assertPublicHttpsUrl(target, resolve);
      const res = await fetchFn(url.toString(), { redirect: "manual", signal, headers: { accept: "image/*" } });
      if (res.status >= 300 && res.status < 400) {
        const loc = res.headers.get("location");
        await res.body?.cancel();
        if (!loc) throw new Error("Redirection sans destination");
        target = new URL(loc, url).toString();
        continue;
      }
      if (!res.ok || !res.body) throw new Error(`Téléchargement impossible (HTTP ${res.status})`);
      if (Number(res.headers.get("content-length") || 0) > MEDIA_IMPORT_MAX_BYTES) {
        await res.body.cancel();
        throw new Error(TOO_BIG);
      }
      const reader = res.body.getReader();
      const chunks: Uint8Array[] = [];
      let total = 0;
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        total += value.length;
        if (total > MEDIA_IMPORT_MAX_BYTES) {
          await reader.cancel();
          throw new Error(TOO_BIG);
        }
        chunks.push(value);
      }
      if (!total) throw new Error("Fichier vide");
      const bytes = new Uint8Array(total);
      let o = 0;
      for (const c of chunks) { bytes.set(c, o); o += c.length; }
      const mime = sniffImageMime(bytes);
      if (!mime) {
        throw new Error(looksLikeSvg(bytes)
          ? "Type refusé : les SVG ne sont pas acceptés (jpg, png, webp ou gif uniquement)"
          : "Type refusé : seules les images jpg, png, webp et gif sont acceptées");
      }
      return { bytes, mime, finalUrl: url };
    }
    throw new Error(`Trop de redirections (${MEDIA_IMPORT_MAX_REDIRECTS} maximum)`);
  } catch (e) {
    if (signal.aborted) throw new Error("Délai de téléchargement dépassé");
    throw e;
  }
}

async function sha256Hex(bytes: Uint8Array): Promise<string> {
  const d = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(d)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

// deno-lint-ignore no-explicit-any
type Db = any;

export interface ImportMediaInput {
  urls?: unknown;
  file_name?: unknown;
  lesson_id?: unknown;
  source_type?: unknown;
  source_id?: unknown;
  tags?: unknown;
}

export type ImportMediaItem =
  | { url: string; ok: true; public_url: string; media_id: string | null; file_name: string; mime_type: string; size: number }
  | { url: string; ok: false; error: string };

export interface ImportMediaResult {
  destination: string;
  imported: number;
  failed: number;
  results: ImportMediaItem[];
}

export async function importMediaFromUrls(
  supabase: Db,
  input: ImportMediaInput,
  userId: string | null,
  audit: (msg: string) => Promise<void> | void,
  deps: Deps = {},
): Promise<ImportMediaResult> {
  const urls = Array.isArray(input.urls) ? input.urls.map((u) => String(u ?? "").trim()) : [];
  if (!urls.length || urls.length > MEDIA_IMPORT_MAX_URLS || urls.some((u) => !u)) {
    throw new Error(`urls : tableau de 1 à ${MEDIA_IMPORT_MAX_URLS} URL https`);
  }
  const fileName = typeof input.file_name === "string" ? input.file_name.trim() : "";
  if (fileName && urls.length > 1) throw new Error("file_name n'est accepté qu'avec une seule URL");

  const lessonId = typeof input.lesson_id === "string" ? input.lesson_id.trim() : "";
  const sourceType = typeof input.source_type === "string" ? input.source_type.trim() : "";
  const sourceId = typeof input.source_id === "string" ? input.source_id.trim() : "";
  if (lessonId && (sourceType || sourceId)) throw new Error("Fournir lesson_id OU source_type + source_id, pas les deux");
  if (!lessonId && !(sourceType && sourceId)) throw new Error("Destination manquante : lesson_id, ou source_type + source_id");
  if (lessonId && !UUID_RE.test(lessonId)) throw new Error("lesson_id doit être un UUID");
  if (!lessonId) {
    if (!(MEDIA_IMPORT_SOURCE_TYPES as readonly string[]).includes(sourceType)) {
      throw new Error(`source_type invalide. Valeurs : ${MEDIA_IMPORT_SOURCE_TYPES.join(", ")}`);
    }
    if (!UUID_RE.test(sourceId)) throw new Error("source_id doit être un UUID");
  }
  if (input.tags != null && (!Array.isArray(input.tags) || input.tags.length > 20 || input.tags.some((t) => typeof t !== "string"))) {
    throw new Error("tags : tableau de 20 textes maximum");
  }
  const tags = [...new Set(((input.tags as string[] | undefined) ?? []).map((t) => t.trim().slice(0, 60)).filter(Boolean))];
  if (lessonId && tags.length) throw new Error("tags n'est accepté qu'avec source_type + source_id (une image de leçon n'a pas de fiche média)");

  const [{ data: isStaff }, { data: isService }] = await Promise.all([
    supabase.rpc("is_staff_user"),
    supabase.rpc("is_service_role"),
  ]);
  if (!isStaff && !isService) throw new Error("Permission denied: staff access required");

  if (lessonId) {
    const { data: lesson, error } = await supabase.from("lms_lessons").select("id").eq("id", lessonId).maybeSingle();
    if (error) throw new Error(error.message);
    if (!lesson) throw new Error(`Leçon ${lessonId} introuvable`);
  }

  const destination = lessonId ? `lesson:${lessonId}` : `${sourceType}:${sourceId}`;
  let position = 0;
  if (!lessonId) {
    const { data: last } = await supabase.from("media").select("position")
      .eq("source_type", sourceType).eq("source_id", sourceId)
      .order("position", { ascending: false }).limit(1).maybeSingle();
    position = last ? Number(last.position) + 1 : 0;
  }

  const results: ImportMediaItem[] = [];
  for (const url of urls) {
    try {
      const { bytes, mime, finalUrl } = await downloadImage(url, deps);
      const name = importFileName(fileName, finalUrl, mime);
      const bucket = lessonId ? "lms-content" : "media";
      const path = lessonId
        ? `images/${lessonId}/${crypto.randomUUID()}.${EXT[mime]}`
        : `${sourceType}/${sourceId}/${Date.now()}_${crypto.randomUUID().slice(0, 8)}_${name}`;
      const { error: upErr } = await supabase.storage.from(bucket).upload(path, bytes, { contentType: mime, upsert: false });
      if (upErr) throw new Error(`Stockage impossible : ${upErr.message}`);
      const publicUrl: string = supabase.storage.from(bucket).getPublicUrl(path).data.publicUrl;
      let mediaId: string | null = null;
      if (!lessonId) {
        const { data: saved, error } = await supabase.from("media").insert({
          file_url: publicUrl,
          file_name: name,
          file_type: "image",
          mime_type: mime,
          file_size: bytes.length,
          content_hash: await sha256Hex(bytes),
          source_type: sourceType,
          source_id: sourceId,
          position: position++,
          tags,
          created_by: userId,
        }).select("id").single();
        if (error) {
          await supabase.storage.from(bucket).remove([path]);
          throw new Error(error.message);
        }
        mediaId = saved.id;
      }
      await audit(`upload_media_from_url ${destination} : ${url.slice(0, 300)} -> ${publicUrl}${mediaId ? ` (media ${mediaId})` : ""}`);
      results.push({ url, ok: true, public_url: publicUrl, media_id: mediaId, file_name: name, mime_type: mime, size: bytes.length });
    } catch (e) {
      const error = e instanceof Error ? e.message : "Import impossible";
      await audit(`upload_media_from_url ${destination} : ${url.slice(0, 300)} REFUSÉ (${error})`);
      results.push({ url, ok: false, error });
    }
  }
  const imported = results.filter((r) => r.ok).length;
  return { destination, imported, failed: results.length - imported, results };
}
