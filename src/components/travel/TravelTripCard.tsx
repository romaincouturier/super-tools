import { useEffect, useState } from "react";
import { AlertTriangle, CalendarCheck, CalendarX, Check, Copy, RefreshCw } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { toastError } from "@/lib/toastError";
import { useCopyToClipboard } from "@/hooks/useCopyToClipboard";
import { todayAsISO } from "@/lib/dateFormatters";
import type { TripSaveResult, TripView } from "@/services/travel";
import type { useTravelMutations } from "@/hooks/useTravel";
import { TravelExpenses } from "./TravelExpenses";
import {
  REVIEW_ALERT_TEXT, TRAVEL_MODES, TRAVEL_MODE_LABELS, TRIP_STATUS_LABELS, homeLeadMinutes, tripDatesLabel,
  type TravelMode,
} from "../../../supabase/functions/_shared/travel-rules";

const TEXT_FIELDS = ["start_date", "end_date", "location", "outbound_departure", "outbound_arrival", "return_departure", "return_arrival", "notes"] as const;
type TextField = (typeof TEXT_FIELDS)[number];
type Draft = Record<TextField, string> & { home_lead_minutes: string; kilometers: string };

const toDraft = (t: TripView): Draft => ({
  start_date: t.start_date, end_date: t.end_date, location: t.location ?? "", notes: t.notes ?? "",
  outbound_departure: t.outbound_departure?.slice(0, 16) ?? "", outbound_arrival: t.outbound_arrival?.slice(0, 16) ?? "",
  return_departure: t.return_departure?.slice(0, 16) ?? "", return_arrival: t.return_arrival?.slice(0, 16) ?? "",
  home_lead_minutes: t.home_lead_minutes === null ? "" : String(t.home_lead_minutes),
  kilometers: t.kilometers === null ? "" : String(t.kilometers),
});

interface Props {
  trip: TripView;
  mutations: ReturnType<typeof useTravelMutations>;
  /** Formation dont l'email logistique n'est pas encore parti : la demande de parking partira avec lui. */
  parkingInLogisticsEmail?: boolean;
}

export function TravelTripCard({ trip, mutations, parkingInLogisticsEmail = false }: Props) {
  const { toast } = useToast();
  const [draft, setDraft] = useState<Draft>(() => toDraft(trip));
  const { copied, copy } = useCopyToClipboard({ defaultToastTitle: "Texte copié" });
  useEffect(() => { setDraft(toDraft(trip)); }, [trip]);

  const saved = toDraft(trip);
  const dirty = (Object.keys(saved) as Array<keyof Draft>).some((k) => saved[k] !== draft[k]);
  const busy = mutations.saveTrip.isPending || mutations.tripAction.isPending || mutations.noTravel.isPending || mutations.setItem.isPending;
  const finished = trip.end_date < todayAsISO();
  const cancelled = trip.status === "cancelled";

  /** Le déplacement est toujours enregistré ; un échec d'agenda est signalé à part, avec relance possible. */
  const run = async (fn: () => Promise<TripSaveResult>, done?: string) => {
    try {
      const result = await fn();
      if (result.calendar && !result.calendar.ok) {
        toast({ title: "Enregistré, mais l'agenda n'a pas été mis à jour", description: result.calendar.error ?? undefined, variant: "destructive" });
      } else if (done) toast({ title: done });
    } catch (err) {
      toastError(toast, err instanceof Error ? err : "Impossible d'enregistrer le déplacement.");
    }
  };
  const save = (fields: Record<string, unknown>, done?: string) => run(() => mutations.saveTrip.mutateAsync({ tripId: trip.id, trip: fields }), done);

  const saveDraft = () => {
    const fields: Record<string, unknown> = {};
    for (const k of TEXT_FIELDS) if (saved[k] !== draft[k]) fields[k] = draft[k] || null;
    if (saved.home_lead_minutes !== draft.home_lead_minutes) fields.home_lead_minutes = draft.home_lead_minutes === "" ? null : Number(draft.home_lead_minutes);
    if (saved.kilometers !== draft.kilometers) fields.kilometers = draft.kilometers === "" ? null : Number(draft.kilometers.replace(",", "."));
    return save(fields, "Déplacement enregistré");
  };

  const field = (key: TextField, label: string, type: string) => (
    <div>
      <Label htmlFor={`${trip.id}-${key}`} className="text-xs">{label}</Label>
      <Input id={`${trip.id}-${key}`} type={type} className="h-8 text-sm" value={draft[key]} disabled={cancelled}
        onChange={(e) => setDraft((d) => ({ ...d, [key]: e.target.value }))} />
    </div>
  );

  const header = (
    <div className="flex flex-wrap items-center gap-2">
      <span className="text-sm font-medium">Déplacement {tripDatesLabel(trip.start_date, trip.end_date)}</span>
      {trip.location && <span className="text-sm text-muted-foreground">{trip.location}</span>}
      {trip.no_travel
        ? <Badge variant="secondary">Pas de déplacement</Badge>
        : <Badge variant={trip.status === "to_modify" ? "destructive" : trip.status === "booked" ? "default" : "outline"}>{TRIP_STATUS_LABELS[trip.status]}</Badge>}
    </div>
  );

  if (trip.no_travel) {
    return (
      <div className="rounded-lg border bg-background p-3 flex flex-wrap items-center justify-between gap-2">
        {header}
        <Button type="button" variant="ghost" size="sm" className="h-7 text-xs" disabled={busy} onClick={() => save({ no_travel: false })}>
          Finalement, je me déplace
        </Button>
      </div>
    );
  }

  return (
    <div className="rounded-lg border bg-background p-3 space-y-3">
      {header}

      {trip.status === "to_modify" && (
        <div className="rounded-md border border-destructive/40 bg-destructive/5 p-2 text-sm space-y-2">
          <p className="flex items-start gap-2">
            <AlertTriangle className="h-4 w-4 mt-0.5 shrink-0 text-destructive" />
            <span>
              Le dossier a changé ({trip.review_reason || "dates ou lieu"}) : {REVIEW_ALERT_TEXT}. Corrigez les dates et les horaires ci-dessous, puis validez : l'agenda ne sera corrigé qu'à ce moment-là.
            </span>
          </p>
          <div className="flex flex-wrap gap-2">
            <Button type="button" size="sm" className="h-7 text-xs" disabled={busy || dirty}
              onClick={() => run(() => mutations.tripAction.mutateAsync({ action: "validate", tripId: trip.id }), "Déplacement validé")}>
              Valider le déplacement modifié
            </Button>
            <Button type="button" size="sm" variant="outline" className="h-7 text-xs" disabled={busy}
              onClick={() => run(() => mutations.tripAction.mutateAsync({ action: "cancel", tripId: trip.id }), "Déplacement annulé")}>
              Annuler le déplacement
            </Button>
          </div>
        </div>
      )}
      {trip.alert && trip.status !== "to_modify" && (
        <p className="text-xs text-amber-700 flex items-start gap-1.5">
          <AlertTriangle className="h-3.5 w-3.5 mt-0.5 shrink-0" />
          <span>À faire : {trip.alert}</span>
        </p>
      )}

      {!cancelled && (
        <>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <Label className="text-xs">Mode de transport</Label>
              <Select value={trip.mode ?? ""} disabled={busy} onValueChange={(v) => save({ mode: v as TravelMode }, "Mode de transport enregistré")}>
                <SelectTrigger className="h-8 text-sm" aria-label="Mode de transport"><SelectValue placeholder="À choisir" /></SelectTrigger>
                <SelectContent>
                  {TRAVEL_MODES.map((m) => <SelectItem key={m} value={m}>{TRAVEL_MODE_LABELS[m]}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            {field("start_date", "Du", "date")}
            {field("end_date", "Au", "date")}
            {field("location", "Lieu", "text")}
          </div>
          <div className="flex flex-wrap gap-x-5 gap-y-1">
            <label className="flex items-center gap-2 text-sm">
              <Checkbox checked={trip.overnight} disabled={busy} onCheckedChange={(v) => save({ overnight: v === true })} /> Nuit sur place
            </label>
            <label className="flex items-center gap-2 text-sm">
              <Checkbox checked={trip.arrive_day_before} disabled={busy} onCheckedChange={(v) => save({ arrive_day_before: v === true })} /> Arrivée la veille
            </label>
          </div>

          {trip.mode && (
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
              {field("outbound_departure", "Aller : départ", "datetime-local")}
              {field("outbound_arrival", "Aller : arrivée", "datetime-local")}
              {field("return_departure", "Retour : départ", "datetime-local")}
              {field("return_arrival", "Retour : arrivée", "datetime-local")}
              {(trip.mode === "train" || trip.mode === "plane") && (
                <div>
                  <Label htmlFor={`${trip.id}-lead`} className="text-xs">Départ du domicile (minutes avant)</Label>
                  <Input id={`${trip.id}-lead`} type="number" min={0} max={720} className="h-8 text-sm" placeholder={String(homeLeadMinutes({ mode: trip.mode, home_lead_minutes: null }))}
                    value={draft.home_lead_minutes} onChange={(e) => setDraft((d) => ({ ...d, home_lead_minutes: e.target.value }))} />
                </div>
              )}
              {trip.mode === "car" && (
                <div>
                  <Label htmlFor={`${trip.id}-km`} className="text-xs">Kilomètres aller-retour</Label>
                  <Input id={`${trip.id}-km`} inputMode="decimal" className="h-8 text-sm" value={draft.kilometers} onChange={(e) => setDraft((d) => ({ ...d, kilometers: e.target.value }))} />
                </div>
              )}
            </div>
          )}
          <div>
            <Label htmlFor={`${trip.id}-notes`} className="text-xs">Notes</Label>
            <Textarea id={`${trip.id}-notes`} rows={2} className="text-sm" value={draft.notes} onChange={(e) => setDraft((d) => ({ ...d, notes: e.target.value }))} />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {dirty && (
              <>
                <Button type="button" size="sm" className="h-7 text-xs" disabled={busy} onClick={saveDraft}>Enregistrer</Button>
                <Button type="button" size="sm" variant="ghost" className="h-7 text-xs" disabled={busy} onClick={() => setDraft(saved)}>Annuler les changements</Button>
              </>
            )}
            {!trip.mode && (
              <Button type="button" size="sm" variant="outline" className="h-7 text-xs" disabled={busy}
                onClick={() => run(() => mutations.noTravel.mutateAsync({ tripId: trip.id }), "Noté : pas de déplacement")}>
                Pas de déplacement
              </Button>
            )}
            {trip.status !== "to_modify" && (
              <Button type="button" size="sm" variant="ghost" className="ml-auto h-7 text-xs text-muted-foreground" disabled={busy}
                onClick={() => run(() => mutations.tripAction.mutateAsync({ action: "cancel", tripId: trip.id }), "Déplacement annulé")}>
                Annuler ce déplacement
              </Button>
            )}
          </div>

          {trip.items.length > 0 && (
            <ul className="grid gap-1 sm:grid-cols-2">
              {trip.items.map((item) => (
                <li key={item.id}>
                  <label className="flex items-center gap-2 text-sm">
                    <Checkbox checked={item.is_done} disabled={busy}
                      onCheckedChange={(v) => run(() => mutations.setItem.mutateAsync({ itemId: item.id, done: v === true }))} />
                    <span className={item.is_done ? "line-through text-muted-foreground" : ""}>{item.label}</span>
                  </label>
                </li>
              ))}
            </ul>
          )}

          {trip.mode && trip.status !== "to_modify" && (
            trip.gcal_sync_error ? (
              <div className="flex flex-wrap items-center gap-2 rounded-md border border-destructive/40 bg-destructive/5 px-2 py-1.5 text-xs">
                <CalendarX className="h-3.5 w-3.5 text-destructive" />
                <span className="flex-1">Agenda non mis à jour : {trip.gcal_sync_error}</span>
                <Button type="button" size="sm" variant="outline" className="h-6 text-xs gap-1" disabled={busy}
                  onClick={() => run(() => mutations.tripAction.mutateAsync({ action: "sync_calendar", tripId: trip.id }), "Agenda mis à jour")}>
                  <RefreshCw className="h-3 w-3" /> Relancer
                </Button>
              </div>
            ) : trip.gcal_outbound_event_id ? (
              <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <CalendarCheck className="h-3.5 w-3.5" />
                {trip.outbound_departure || trip.return_departure ? "Créneaux à jour dans Google Agenda" : "Créneaux « [Option] » posés dans Google Agenda"}
                {trip.gcal_taxi_event_id ? ", rappel « Commander le taxi » programmé" : ""}
              </p>
            ) : null
          )}

          {trip.parking_text && (
            <div className="space-y-1">
              <div className="flex items-center justify-between">
                <h5 className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Demande de parking</h5>
                <Button type="button" size="sm" variant="outline" className="h-6 text-xs gap-1"
                  onClick={() => copy(trip.parking_text ?? "")}>
                  {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />} {copied ? "Copié" : "Copier le texte"}
                </Button>
              </div>
              <p className="whitespace-pre-line rounded-md border bg-muted/40 p-2 text-xs">{trip.parking_text}</p>
              <p className="text-xs text-muted-foreground">
                {parkingInLogisticsEmail
                  ? "Cette demande sera ajoutée à l'email logistique envoyé au client. Aucun autre envoi."
                  : "Texte à copier dans votre message : rien n'est envoyé automatiquement."}
              </p>
            </div>
          )}
        </>
      )}

      {(trip.mode || trip.expenses.length > 0) && <TravelExpenses trip={trip} mutations={mutations} />}
      {finished && trip.mode && !cancelled && (
        <label className="flex items-center gap-2 text-xs text-muted-foreground">
          <Checkbox checked={trip.expenses_closed} disabled={busy} onCheckedChange={(v) => save({ expenses_closed: v === true })} />
          Frais clos pour ce déplacement (plus d'alerte de justificatif manquant)
        </label>
      )}
    </div>
  );
}
