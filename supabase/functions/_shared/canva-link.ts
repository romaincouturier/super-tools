/**
 * Lien Canva d'une déclinaison sociale : règle unique pour l'écran et le MCP,
 * miroir du trigger social_posts_canva_link. Fonction pure.
 */

export const CANVA_LINK_ERROR = "Lien Canva invalide : collez un lien https://www.canva.com/design/… ou /d/…";

export type CanvaLinkResult =
  | { ok: true; url: string | null; designId: string | null }
  | { ok: false; error: string };

const DESIGN_ID_RE = /^D[A-Za-z0-9_-]+$/;

/** Vide : pas de lien. Sinon https sur canva.com (avec ou sans www), chemin contenant /design/ ou /d/. */
export function parseCanvaLink(raw: string | null | undefined): CanvaLinkResult {
  const value = (raw ?? "").trim();
  if (!value) return { ok: true, url: null, designId: null };
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return { ok: false, error: CANVA_LINK_ERROR };
  }
  const host = url.hostname.toLowerCase();
  if (url.protocol !== "https:" || (host !== "canva.com" && host !== "www.canva.com") || url.port || url.username || url.password || /\s/.test(value)) {
    return { ok: false, error: CANVA_LINK_ERROR };
  }
  const parts = url.pathname.split("/");
  const at = parts.findIndex((p) => p === "design" || p === "d");
  if (at < 0 || !parts[at + 1]) return { ok: false, error: CANVA_LINK_ERROR };
  const designId = parts[at] === "design" && DESIGN_ID_RE.test(parts[at + 1]) ? parts[at + 1] : null;
  return { ok: true, url: value, designId };
}

export function isValidCanvaDesignId(id: string): boolean {
  return DESIGN_ID_RE.test(id) && id.length <= 64;
}

/** Origine mémorisée sur le média : « canva:<id> » ou « canva:<id>:<page> ». */
export function canvaSourceRef(designId: string, page?: number | null): string {
  return page != null ? `canva:${designId}:${page}` : `canva:${designId}`;
}
