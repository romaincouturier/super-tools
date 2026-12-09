import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Check, ChevronsUpDown, ExternalLink, Handshake, Sparkles } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Spinner } from "@/components/ui/spinner";
import { toast } from "@/lib/toast";
import { useDemoMode } from "@/contexts/DemoModeContext";
import { maskText } from "@/lib/demoMask";
import { isMultiClientFormat, suggestCrmLink } from "@/lib/trainingCrmMatch";
import ParticipantCrmLinks from "@/components/formations/ParticipantCrmLinks";
import { useCrmLinkCandidates, useSaveTrainingCrmLink, useTrainingCrmLink, useTrainingLinkProposals } from "@/hooks/useTrainingCrmLink";
import type { CrmLinkCard, CrmLinkQuote } from "@/services/trainingCrmLink";

const NO_QUOTE = "none";
const formatDay = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString("fr-FR") : "");

export default function TrainingCrmLinkCard({ trainingId }: { trainingId: string }) {
  const { isDemoMode } = useDemoMode();
  const maskValue = (value: string) => (isDemoMode ? maskText(value) : value);
  const link = useTrainingCrmLink(trainingId);
  const candidates = useCrmLinkCandidates();
  const save = useSaveTrainingCrmLink();
  const [pickerOpen, setPickerOpen] = useState(false);
  const [proposalsOpen, setProposalsOpen] = useState(false);

  const cardLabel = (card: CrmLinkCard) => maskValue([card.company, card.title].filter(Boolean).join(" — ") || "Carte sans titre");
  const quoteLabel = (quote: CrmLinkQuote) =>
    `${maskValue(quote.formation_name || quote.client_name || "Devis")} · ${quote.status === "signed" ? `signé le ${formatDay(quote.signed_at)}` : `non signé, ${formatDay(quote.created_at)}`}`;

  const suggestion = useMemo(() => {
    if (!link.data || link.data.training.crm_card_id || !candidates.data) return null;
    const found = suggestCrmLink(link.data.training, candidates.data.cards, candidates.data.quotes);
    const card = found ? candidates.data.cards.find((c) => c.id === found.cardId) : undefined;
    return found && card ? { ...found, card } : null;
  }, [link.data, candidates.data]);

  const cardQuotes = useMemo(() => {
    const cardId = link.data?.training.crm_card_id;
    return cardId ? (candidates.data?.quotes ?? []).filter((q) => q.crm_card_id === cardId) : [];
  }, [link.data, candidates.data]);

  const apply = async (cardId: string | null, quoteId: string | null, source: "manual" | "suggestion", targetId = trainingId) => {
    try {
      await save.mutateAsync({ trainingId: targetId, cardId, quoteId, source });
      toast.success(cardId ? "Formation rattachée à la carte CRM" : "Rattachement retiré");
    } catch (e) {
      toast.error("Le rattachement n'a pas pu être enregistré.", { cause: e });
    }
  };

  const training = link.data?.training;
  const card = link.data?.card ?? null;
  const quote = link.data?.quote ?? null;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <Handshake className="h-5 w-5" />
          Origine commerciale
        </CardTitle>
        <CardDescription>
          Carte CRM et devis à l'origine de la formation. L'audit blanc y lit le brief, les mails archivés et le devis signé (indicateur 4).
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {link.isLoading ? (
          <Spinner className="text-muted-foreground" />
        ) : link.error || !training ? (
          <p className="text-sm text-destructive">L'origine commerciale n'a pas pu être chargée. Rechargez la page.</p>
        ) : (
          <>
            {training.crm_card_id ? (
              <div className="rounded-md border p-3 space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="secondary">Carte CRM</Badge>
                  <span className="text-sm font-medium">{card ? cardLabel(card) : "Carte non lisible avec vos droits"}</span>
                  <Button asChild variant="ghost" size="sm" className="h-7 px-2">
                    <Link to={`/crm/card/${training.crm_card_id}`}><ExternalLink className="h-3.5 w-3.5 mr-1" />Ouvrir</Link>
                  </Button>
                </div>
                <div className="space-y-1.5">
                  <p className="text-xs text-muted-foreground">Devis d'origine</p>
                  <Select
                    value={training.devis_signature_id ?? NO_QUOTE}
                    onValueChange={(v) => apply(training.crm_card_id, v === NO_QUOTE ? null : v, "manual")}
                    disabled={save.isPending}
                  >
                    <SelectTrigger aria-label="Devis d'origine"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value={NO_QUOTE}>Aucun devis rattaché</SelectItem>
                      {quote && !cardQuotes.some((q) => q.id === quote.id) && <SelectItem value={quote.id}>{quoteLabel(quote)}</SelectItem>}
                      {cardQuotes.map((q) => <SelectItem key={q.id} value={q.id}>{quoteLabel(q)}</SelectItem>)}
                    </SelectContent>
                  </Select>
                  {cardQuotes.length === 0 && !quote && <p className="text-xs text-muted-foreground">Aucun devis n'est enregistré sur cette carte.</p>}
                </div>
              </div>
            ) : suggestion ? (
              <div className="rounded-md border border-amber-200 bg-amber-50 p-3 space-y-2">
                <p className="flex items-center gap-2 text-sm font-medium text-amber-900"><Sparkles className="h-4 w-4" />Carte proposée</p>
                <p className="text-sm">{cardLabel(suggestion.card)}</p>
                <p className="text-xs text-muted-foreground">Correspondance : {suggestion.reasons.join(", ")}.</p>
                <Button type="button" size="sm" disabled={save.isPending} onClick={() => apply(suggestion.cardId, suggestion.quoteId, "suggestion")}>
                  Valider ce rattachement
                </Button>
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">
                Aucune carte CRM rattachée{candidates.isLoading ? "." : ", et aucune correspondance automatique trouvée."}
              </p>
            )}

            <div className="flex flex-wrap gap-2">
              <Popover open={pickerOpen} onOpenChange={setPickerOpen}>
                <PopoverTrigger asChild>
                  <Button type="button" variant="outline" size="sm" role="combobox" aria-expanded={pickerOpen} disabled={candidates.isLoading}>
                    {training.crm_card_id ? "Changer de carte" : "Choisir une carte CRM"}
                    <ChevronsUpDown className="ml-2 h-3.5 w-3.5 opacity-60" />
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-[420px] max-w-[90vw] p-0" align="start">
                  <Command>
                    <CommandInput placeholder="Rechercher un client ou un titre..." />
                    <CommandList>
                      <CommandEmpty>Aucune carte gagnée ou en cours ne correspond.</CommandEmpty>
                      <CommandGroup>
                        {(candidates.data?.cards ?? []).map((c) => (
                          <CommandItem
                            key={c.id}
                            value={`${c.company ?? ""} ${c.title ?? ""} ${c.email ?? ""} ${c.id}`}
                            onSelect={() => { setPickerOpen(false); void apply(c.id, null, "manual"); }}
                          >
                            <Check className={`mr-2 h-4 w-4 ${training.crm_card_id === c.id ? "opacity-100" : "opacity-0"}`} />
                            <span className="truncate">{cardLabel(c)}</span>
                            <span className="ml-auto pl-2 text-xs text-muted-foreground">{c.sales_status === "WON" ? "Gagnée" : "En cours"}</span>
                          </CommandItem>
                        ))}
                      </CommandGroup>
                    </CommandList>
                  </Command>
                </PopoverContent>
              </Popover>
              {training.crm_card_id && (
                <Button type="button" variant="ghost" size="sm" disabled={save.isPending} onClick={() => apply(null, null, "manual")}>
                  Retirer le rattachement
                </Button>
              )}
              <Button type="button" variant="ghost" size="sm" onClick={() => setProposalsOpen(true)}>
                Rattacher les autres formations
              </Button>
            </div>
          </>
        )}
        {training && isMultiClientFormat(training.format_formation) && (
          <ParticipantCrmLinks trainingId={trainingId} startDate={training.start_date} candidates={candidates.data} candidatesLoading={candidates.isLoading} cardLabel={cardLabel} maskValue={maskValue} />
        )}
      </CardContent>

      <ProposalsDialog open={proposalsOpen} onOpenChange={setProposalsOpen} onValidate={(id, cardId, quoteId) => apply(cardId, quoteId, "suggestion", id)} pending={save.isPending} cardLabel={cardLabel} maskValue={maskValue} />
    </Card>
  );
}

function ProposalsDialog({ open, onOpenChange, onValidate, pending, cardLabel, maskValue }: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onValidate: (trainingId: string, cardId: string, quoteId: string | null) => void;
  pending: boolean;
  cardLabel: (card: CrmLinkCard) => string;
  maskValue: (value: string) => string;
}) {
  const proposals = useTrainingLinkProposals(open);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-full max-w-3xl max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Rattachements proposés</DialogTitle>
          <DialogDescription>
            Formations sans carte CRM pour lesquelles une carte gagnée correspond (client, commanditaire ou devis). Rien n'est enregistré sans votre validation.
          </DialogDescription>
        </DialogHeader>
        {proposals.isLoading ? (
          <div className="flex justify-center py-8"><Spinner size="md" className="text-muted-foreground" /></div>
        ) : proposals.error ? (
          <p className="text-sm text-destructive">Les propositions n'ont pas pu être calculées. Fermez puis rouvrez cette fenêtre.</p>
        ) : !proposals.data?.length ? (
          <p className="text-sm text-muted-foreground py-4">Aucune proposition : les formations restantes n'ont pas de carte gagnée correspondante. Rattachez-les à la main depuis leur fiche.</p>
        ) : (
          <ul className="space-y-2">
            {proposals.data.map(({ training, suggestion, card }) => (
              <li key={training.id} className="flex flex-wrap items-center justify-between gap-3 rounded-md border p-3">
                <div className="min-w-0 space-y-0.5">
                  <Link to={`/formations/${training.id}`} className="text-sm font-medium text-primary underline">
                    {training.training_name}{training.start_date ? ` — ${formatDay(training.start_date)}` : ""}
                  </Link>
                  <p className="text-xs text-muted-foreground">Client : {maskValue(training.client_name || "non renseigné")}</p>
                  <p className="text-sm">Carte proposée : {cardLabel(card)}</p>
                  <p className="text-xs text-muted-foreground">Correspondance : {suggestion.reasons.join(", ")}.</p>
                </div>
                <Button type="button" size="sm" disabled={pending} onClick={() => onValidate(training.id, suggestion.cardId, suggestion.quoteId)}>
                  Valider
                </Button>
              </li>
            ))}
          </ul>
        )}
      </DialogContent>
    </Dialog>
  );
}
