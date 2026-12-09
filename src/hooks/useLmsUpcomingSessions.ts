import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { fetchLmsUpcomingSessions } from "@/services/lmsUpcomingSessions";

/** Sessions inter à venir (lecture seule, aucune donnée participant). */
export function useLmsUpcomingSessions(catalogIds: string[], maxItems: number) {
  return useQuery({
    queryKey: ["lms-upcoming-sessions", catalogIds.join(","), maxItems],
    enabled: catalogIds.length > 0,
    staleTime: 5 * 60_000,
    queryFn: () => fetchLmsUpcomingSessions(catalogIds, maxItems),
  });
}

export function useFormationCatalogOptions() {
  return useQuery({
    queryKey: ["lms-upcoming-sessions-catalog"],
    queryFn: async () => {
      const { data, error } = await supabase.from("formation_configs").select("id, formation_name").order("formation_name");
      if (error) throw error;
      return data ?? [];
    },
  });
}
