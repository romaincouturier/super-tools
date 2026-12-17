import { useEffect, useRef, useState } from "react";
import { Plane, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Spinner } from "@/components/ui/spinner";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { toastError } from "@/lib/toastError";
import { useDossierTravel, useTravelMutations } from "@/hooks/useTravel";
import type { TripSaveResult } from "@/services/travel";
import { TravelTripCard } from "./TravelTripCard";
import { TRAVEL_MODES, TRAVEL_MODE_LABELS, tripDatesLabel, type TravelEntityType, type TravelMode } from "../../../supabase/functions/_shared/travel-rules";

const euro = (n: number) => n.toLocaleString("fr-FR", { style: "currency", currency: "EUR" });

interface Props {
  entityType: TravelEntityType;
  entityId: string;
  /** Formation dont l'email logistique part encore au client : la demande de parking y sera jointe. */
  parkingInLogisticsEmail?: boolean;
}

/**
 * Déplacements d'un dossier (formation, mission, événement) : même section sur les trois écrans.
 * En distanciel rien n'est proposé ; en hybride l'ajout reste possible à la main.
 */
export function TravelTripsSection({ entityType, entityId, parkingInLogisticsEmail = false }: Props) {
  const { toast } = useToast();
  const { data, isLoading, error } = useDossierTravel(entityType, entityId);
  const mutations = useTravelMutations(entityType, entityId);
  const [adding, setAdding] = useState(false);
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const ref = useRef<HTMLElement>(null);
  const busy = mutations.saveTrip.isPending || mutations.noTravel.isPending;

  useEffect(() => {
    if (data && window.location.hash === "#deplacements") ref.current?.scrollIntoView({ block: "start" });
  }, [!!data]); // eslint-disable-line react-hooks/exhaustive-deps

  const run = async (fn: () => Promise<TripSaveResult>, done: string) => {
    try {
      const result = await fn();
      if (!result.calendar.ok) toast({ title: "Enregistré, mais l'agenda n'a pas été mis à jour", description: result.calendar.error ?? undefined, variant: "destructive" });
      else toast({ title: done });
      return true;
    } catch (err) {
      toastError(toast, err instanceof Error ? err : "Impossible d'enregistrer le déplacement.");
      return false;
    }
  };

  const addTrip = async () => {
    if (!start) { toastError(toast, "Indiquez la date du déplacement."); return; }
    if (await run(() => mutations.saveTrip.mutateAsync({ trip: { start_date: start, end_date: end || start } }), "Déplacement ajouté")) {
      setAdding(false);
      setStart("");
      setEnd("");
    }
  };

  return (
    <section ref={ref} id="deplacements" className="space-y-3 scroll-mt-20">
      <div className="flex items-center justify-between gap-2">
        <h4 className="text-sm font-medium flex items-center gap-2"><Plane className="h-4 w-4" /> Déplacements</h4>
        <Button type="button" variant="ghost" size="sm" className="h-7 text-xs gap-1" onClick={() => setAdding((v) => !v)}>
          <Plus className="h-3.5 w-3.5" /> Ajouter un déplacement
        </Button>
      </div>

      {isLoading && <div className="flex justify-center py-3"><Spinner /></div>}
      {error && <p className="text-sm text-destructive">Les déplacements n'ont pas pu être chargés. Rechargez la page.</p>}

      {adding && (
        <div className="flex flex-wrap items-end gap-2 rounded-lg border bg-background p-3">
          <div>
            <Label htmlFor="new-trip-start" className="text-xs">Du</Label>
            <Input id="new-trip-start" type="date" className="h-8 text-sm" value={start} onChange={(e) => setStart(e.target.value)} />
          </div>
          <div>
            <Label htmlFor="new-trip-end" className="text-xs">Au</Label>
            <Input id="new-trip-end" type="date" className="h-8 text-sm" value={end} onChange={(e) => setEnd(e.target.value)} />
          </div>
          <Button type="button" size="sm" className="h-8 text-xs" disabled={busy} onClick={addTrip}>Créer le déplacement</Button>
        </div>
      )}

      {data && (
        <>
          {data.proposals.map((block) => (
            <div key={block.start} className="flex flex-wrap items-center gap-2 rounded-lg border border-dashed bg-background p-3">
              <span className="text-sm flex-1 min-w-48">
                Présentiel {tripDatesLabel(block.start, block.end)} : comment y allez-vous ?
              </span>
              <Select disabled={busy} onValueChange={(v) => run(() => mutations.saveTrip.mutateAsync({ trip: { start_date: block.start, end_date: block.end, mode: v as TravelMode } }), "Déplacement créé")}>
                <SelectTrigger className="h-8 w-52 text-sm" aria-label={`Mode de transport ${tripDatesLabel(block.start, block.end)}`}><SelectValue placeholder="Choisir le mode" /></SelectTrigger>
                <SelectContent>
                  {TRAVEL_MODES.map((m) => <SelectItem key={m} value={m}>{TRAVEL_MODE_LABELS[m]}</SelectItem>)}
                </SelectContent>
              </Select>
              <Button type="button" variant="outline" size="sm" className="h-8 text-xs" disabled={busy}
                onClick={() => run(() => mutations.noTravel.mutateAsync({ start: block.start, end: block.end }), "Noté : pas de déplacement")}>
                Pas de déplacement
              </Button>
            </div>
          ))}

          {data.trips.map((trip) => (
            <TravelTripCard key={trip.id} trip={trip} mutations={mutations} parkingInLogisticsEmail={parkingInLogisticsEmail} />
          ))}

          {data.trips.length === 0 && data.proposals.length === 0 && !adding && (
            <p className="text-xs text-muted-foreground">
              {data.dossier.presentiel
                ? "Aucun déplacement pour ce dossier."
                : "Aucun déplacement proposé pour ce dossier (à distance, hybride ou animé par un autre formateur). Vous pouvez en ajouter un à la main."}
            </p>
          )}

          {data.totals.total > 0 && (
            <p className="text-sm">
              Frais du dossier : <strong>{euro(data.totals.total)}</strong>, dont <strong>{euro(data.totals.rebillable)}</strong> à refacturer
              {data.totals.rebilled > 0 ? ` (${euro(data.totals.rebilled)} déjà refacturés)` : ""}.
            </p>
          )}
        </>
      )}
    </section>
  );
}

export default TravelTripsSection;
