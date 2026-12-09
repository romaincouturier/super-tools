import { supabase } from "@/integrations/supabase/client";
import type { UpcomingSessionRow } from "@/lib/lmsUpcomingSessions";

export interface LmsUpcomingSessions {
  sessions: UpcomingSessionRow[];
  pageUrl: string | null;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const rpc = (fn: string, args: Record<string, unknown>) => (supabase as any).rpc(fn, args);

/** Lien du programme : facultatif, son échec ne doit jamais masquer les dates. */
async function fetchCatalogPageUrl(catalogId: string): Promise<string | null> {
  try {
    const { data, error } = await rpc("get_lms_catalog_page_url", { _catalog_id: catalogId });
    if (error) {
      console.error("[lmsUpcomingSessions] lien du programme indisponible", error);
      return null;
    }
    return typeof data === "string" && data ? data : null;
  } catch (err) {
    console.error("[lmsUpcomingSessions] lien du programme indisponible", err);
    return null;
  }
}

/** Sessions inter à venir (lecture seule, aucune donnée participant). */
export async function fetchLmsUpcomingSessions(catalogIds: string[], maxItems: number): Promise<LmsUpcomingSessions> {
  const [{ data, error }, pageUrl] = await Promise.all([
    rpc("get_lms_upcoming_sessions", { _catalog_ids: catalogIds, _max_items: maxItems }),
    fetchCatalogPageUrl(catalogIds[0]),
  ]);
  if (error) throw error;
  return { sessions: (data ?? []) as UpcomingSessionRow[], pageUrl };
}
