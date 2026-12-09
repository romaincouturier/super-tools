/**
 * Fiche de décision d'un appel d'offres.
 *
 * L'ordre d'affichage suit l'ordre dans lequel l'information fait basculer un
 * Go/No Go : échéance, titulaire sortant, pondération des critères,
 * allotissement, montant et durée, puis l'historique avec cet acheteur.
 */
import {
  AlertTriangle,
  Building2,
  CalendarClock,
  ExternalLink,
  FileDown,
  Layers,
  Maximize2,
} from "lucide-react";
import { Link } from "react-router-dom";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { daysLeft, describeMatch, resolveDceLink, TENDER_URGENT_DAYS } from "@/lib/tenders";
import { useDceReviewFlag } from "@/hooks/crm/useDceReviewFlag";
import { useTenderSetDeadline } from "@/hooks/crm/useTenderOpportunities";
import { tenderNoGoReasonConfig, tenderSourceConfig, type TenderWithContext } from "@/types/tenders";
import { useDemoMode } from "@/contexts/DemoModeContext";
import { maskAmount, maskText } from "@/lib/demoMask";

interface TenderCardProps {
  tender: TenderWithContext;
  onGo: () => void;
  onNoGo: () => void;
  onReopen: () => void;
  /** Ouvre la fiche détaillée : texte intégral de l'avis, lots, contact. */
  onOpen: () => void;
  decided?: boolean;
  /** Avis écarté par le filtre automatique : motif affiché, bouton « Repêcher ». */
  filtered?: boolean;
  onRescue?: () => void;
}

function DeadlineBadge({
  tender,
  decided,
}: {
  tender: TenderWithContext;
  decided?: boolean;
}) {
  const deadline = tender.datelimitereponse;
  const left = daysLeft(deadline);
  const setDeadline = useTenderSetDeadline();

  // Date limite non extraite du parsing : l'avis peut être à échéance
  // imminente, il faut le vérifier sur l'avis d'origine.
  if (left === null) {
    return (
      <div className="flex flex-col items-end gap-1.5">
        <Badge
          variant="outline"
          className="gap-1 border-amber-500 bg-amber-50 text-amber-800 dark:bg-amber-950/40 dark:text-amber-200"
        >
          {tender.url_avis ? (
            <a
              href={tender.url_avis}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1"
            >
              <AlertTriangle className="h-3 w-3" />
              Date limite non détectée — à vérifier sur l'avis
            </a>
          ) : (
            <span className="inline-flex items-center gap-1">
              <AlertTriangle className="h-3 w-3" />
              Date limite non détectée — à vérifier sur l'avis
            </span>
          )}
        </Badge>
        {!decided && (
          <Input
            type="date"
            aria-label="Saisir la date limite de réponse"
            className="h-7 w-[140px] text-xs"
            disabled={setDeadline.isPending}
            onChange={(e) => {
              const value = e.target.value;
              if (value) setDeadline.mutate({ id: tender.id, deadline: value });
            }}
          />
        )}
      </div>
    );
  }
  const urgent = left <= TENDER_URGENT_DAYS;
  return (
    <Badge
      variant={urgent ? "destructive" : "outline"}
      className={cn("gap-1", !urgent && "border-muted-foreground/30")}
    >
      <CalendarClock className="h-3 w-3" />
      {left < 0 ? "Dépassée" : `J-${left}`}
      {deadline && ` — ${new Date(deadline).toLocaleDateString("fr-FR")}`}
    </Badge>
  );
}


export function TenderCard({ tender, onGo, onNoGo, onReopen, onOpen, decided, filtered, onRescue }: TenderCardProps) {
  const { isDemoMode } = useDemoMode();
  const d = tender.decision ?? {};
  const prix = d.criteres?.find((c) => /prix/i.test(c.libelle));
  // Un marché majoritairement noté sur le prix n'est pas pour SuperTilt :
  // c'est le deuxième signal de décision, après le titulaire sortant.
  const prixDominant = prix?.poids != null && prix.poids >= 50;
  const dce = resolveDceLink(tender);
  const { opened: dceOpened, markOpened: markDceOpened } = useDceReviewFlag(tender.id);
  const wonWithBuyer = tender.buyer_history.filter((h) => h.sales_status === "WON").length;

  return (
    <Card className={cn(decided && "opacity-70")}>
      <CardContent className="p-4 space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <button
              type="button"
              onClick={onOpen}
              className="font-medium leading-snug text-left hover:underline"
            >
              {tender.objet || "(sans objet)"}
            </button>
            <p className="text-sm text-muted-foreground flex items-center gap-1.5 mt-1">
              <Building2 className="h-3.5 w-3.5 shrink-0" />
              {(isDemoMode ? maskText(tender.acheteur) : tender.acheteur) || "Acheteur non précisé"}
              {d.ville ? ` — ${d.ville}` : ""}
            </p>
          </div>
          <div className="flex flex-col items-end gap-1.5 shrink-0">
            <DeadlineBadge tender={tender} decided={decided || filtered} />
            <Badge variant="secondary" className="text-[10px]">
              {tenderSourceConfig[tender.source] ?? tender.source}
            </Badge>
          </div>
        </div>

        {d.titulaire && (
          <div className="flex items-start gap-1.5 text-sm rounded-md bg-amber-50 dark:bg-amber-950/30 px-3 py-2">
            <AlertTriangle className="h-3.5 w-3.5 mt-0.5 shrink-0 text-amber-600" />
            <span>
              Titulaire sortant : <strong>{isDemoMode ? maskText(d.titulaire) : d.titulaire}</strong>
            </span>
          </div>
        )}

        <div className="flex flex-wrap gap-1.5 text-xs">
          {d.criteres?.map((c, i) => (
            <Badge
              key={`${c.libelle}-${i}`}
              variant="outline"
              className={cn(prixDominant && /prix/i.test(c.libelle) && "border-destructive text-destructive")}
            >
              {c.libelle}
              {c.poids !== null ? ` ${c.poids} %` : ""}
              {prixDominant && /prix/i.test(c.libelle) ? " — critère dominant" : ""}
            </Badge>
          ))}
          {d.montant != null && <Badge variant="outline">{isDemoMode ? maskAmount(d.montant) : `${d.montant.toLocaleString("fr-FR")} €`}</Badge>}
          {d.duree_mois != null && <Badge variant="outline">{d.duree_mois} mois</Badge>}
          {d.reconductible === true && <Badge variant="outline">Reconductible</Badge>}
          {!!d.lots?.length && (
            <Badge variant="outline" className="gap-1">
              <Layers className="h-3 w-3" />
              {d.lots.length} lot{d.lots.length > 1 ? "s" : ""}
            </Badge>
          )}
        </div>

        {!!d.lots?.length && (
          <ul className="text-xs text-muted-foreground list-disc pl-4 space-y-0.5">
            {d.lots.slice(0, 6).map((lot, i) => (
              <li key={i} className="line-clamp-1">
                {lot}
              </li>
            ))}
          </ul>
        )}

        {tender.buyer_awards?.length > 0 && (
          <div className="text-xs text-muted-foreground space-y-0.5">
            <p className="font-medium text-foreground">Attributions passées de cet acheteur</p>
            {tender.buyer_awards.map((a) => (
              <p key={a.id} className="line-clamp-1">
                {isDemoMode ? maskText(a.titulaire) : a.titulaire}
                {a.montant != null ? (isDemoMode ? ` — ${maskAmount(a.montant)}` : ` — ${a.montant.toLocaleString("fr-FR")} €`) : ""}
                {a.dateparution
                  ? ` (${new Date(a.dateparution).toLocaleDateString("fr-FR")})`
                  : ""}
              </p>
            ))}
          </div>
        )}

        {tender.buyer_history.length > 0 && (
          <p className="text-xs text-muted-foreground">
            Déjà {tender.buyer_history.length} opportunité
            {tender.buyer_history.length > 1 ? "s" : ""} avec cet acheteur
            {wonWithBuyer > 0 && `, dont ${wonWithBuyer} gagnée${wonWithBuyer > 1 ? "s" : ""}`}.
          </p>
        )}


        {!!tender.matched_on.length && (
          <p className="text-[11px] text-muted-foreground">
            Retenu sur : {tender.matched_on.map(describeMatch).join(", ")}
          </p>
        )}


        {filtered && (
          <p className="text-xs text-muted-foreground">
            Écarté par le filtre : {tender.filter_reason || "motif non enregistré"}
          </p>
        )}

        {tender.parse_error && (
          <p className="text-[11px] text-destructive">Avis partiellement illisible : {tender.parse_error}</p>
        )}

        <div className="flex flex-wrap items-center gap-2 pt-1">
          <Button variant="outline" size="sm" onClick={onOpen}>
            <Maximize2 className="h-3.5 w-3.5 mr-1.5" />
            Détails
          </Button>
          {tender.url_avis && (
            <Button variant="outline" size="sm" asChild>
              <a href={tender.url_avis} target="_blank" rel="noopener noreferrer">
                <ExternalLink className="h-3.5 w-3.5 mr-1.5" />
                L'avis
              </a>
            </Button>
          )}
          {dce && (
            <Button
              variant="outline"
              size="sm"
              asChild
              // Ouvert : l'analyse est en cours ailleurs, la couleur le rappelle.
              className={cn(
                dceOpened && "border-primary bg-primary/10 text-primary hover:bg-primary/20",
              )}
            >
              <a
                href={dce.url}
                target="_blank"
                rel="noopener noreferrer"
                onClick={markDceOpened}
              >
                <FileDown className="h-3.5 w-3.5 mr-1.5" />
                {dceOpened ? "DCE en cours d'analyse" : dce.label}
              </a>
            </Button>
          )}


          <div className="ml-auto flex items-center gap-2">
            {filtered ? (
              <Button size="sm" onClick={onRescue}>
                Repêcher
              </Button>
            ) : decided ? (
              <>
                {tender.status === "expired" && !tender.no_go_reason && (
                  <span className="text-xs text-muted-foreground">Échéance dépassée</span>
                )}
                {tender.no_go_reason && (
                  <span className="text-xs text-muted-foreground">
                    {tenderNoGoReasonConfig[
                      tender.no_go_reason as keyof typeof tenderNoGoReasonConfig
                    ] ?? tender.no_go_reason}
                  </span>
                )}
                {tender.status === "go" && tender.crm_card_id && (
                  <Button variant="outline" size="sm" asChild>
                    <Link to={`/crm/card/${tender.crm_card_id}`}>Voir la carte</Link>
                  </Button>
                )}
                <Button variant="ghost" size="sm" onClick={onReopen}>
                  Remettre en revue
                </Button>
              </>
            ) : (
              <>
                <Button variant="ghost" size="sm" onClick={onNoGo}>
                  No Go
                </Button>
                <Button size="sm" onClick={onGo}>
                  Go
                </Button>
              </>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
