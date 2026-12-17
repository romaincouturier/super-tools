import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as travel from "@/services/travel";
import type { TravelEntityType } from "../../supabase/functions/_shared/travel-rules";

const QK = "travel";

export function useDossierTravel(entityType: TravelEntityType, entityId: string | null | undefined) {
  return useQuery({
    queryKey: [QK, entityType, entityId],
    queryFn: () => travel.fetchDossierTravel(entityType, entityId!),
    enabled: !!entityId,
  });
}

/** Toutes les écritures d'un dossier : chacune recharge les déplacements et la checklist générale. */
export function useTravelMutations(entityType: TravelEntityType, entityId: string) {
  const qc = useQueryClient();
  const refresh = () => {
    qc.invalidateQueries({ queryKey: [QK, entityType, entityId] });
    qc.invalidateQueries({ queryKey: ["logistics-checklist", entityType, entityId] });
  };
  const options = { onSuccess: refresh, onError: refresh };
  return {
    saveTrip: useMutation({ mutationFn: (args: { tripId?: string; trip: Record<string, unknown> }) => travel.saveTrip({ ...args, entityType, entityId }), ...options }),
    noTravel: useMutation({ mutationFn: (args: { tripId?: string; start?: string; end?: string }) => travel.markNoTravel({ ...args, entityType, entityId }), ...options }),
    tripAction: useMutation({ mutationFn: (args: { action: "cancel" | "validate" | "sync_calendar"; tripId: string }) => travel.tripAction(args.action, args.tripId), ...options }),
    setItem: useMutation({ mutationFn: (args: { itemId: string; done: boolean }) => travel.setTripItem(args.itemId, args.done), ...options }),
    saveExpense: useMutation({ mutationFn: travel.saveExpense, ...options }),
    deleteExpense: useMutation({ mutationFn: travel.deleteExpense, ...options }),
  };
}
