import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ChevronsUpDown, ExternalLink, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Spinner } from "@/components/ui/spinner";
import { toast } from "@/lib/toast";
import { isCompanyParticipant, suggestParticipantCrmLink } from "@/lib/trainingCrmMatch";
import { useParticipantCrmLinks, useSaveParticipantCrmLink } from "@/hooks/useTrainingCrmLink";
import type { CrmLinkCandidates, CrmLinkCard, ParticipantCrmLink } from "@/services/trainingCrmLink";

interface Props {
  trainingId: string;
  startDate: string | null;
  candidates: CrmLinkCandidates | undefined;
  candidatesLoading: boolean;
  cardLabel: (card: CrmLinkCard) => string;
  maskValue: (value: string) => string;
}

export default function ParticipantCrmLinks({ trainingId, startDate, candidates, candidatesLoading, cardLabel, maskValue }: Props) {
  const participants = useParticipantCrmLinks(trainingId, true);
  const save = useSaveParticipantCrmLink(trainingId);
  const [showAll, setShowAll] = useState(false);
  const [pickerFor, setPickerFor] = useState<string | null>(null);

  const cardsById = useMemo(() => new Map((candidates?.cards ?? []).map((c) => [c.id, c])), [candidates]);
  const all = participants.data ?? [];
  const company = all.filter((p) => isCompanyParticipant(p) || p.crm_card_id);
  const rows = showAll ? all : company;
  const linkedCount = company.filter((p) => p.crm_card_id).length;

  const apply = async (participantId: string, cardId: string | null, quoteId: string | null, source: "manual" | "suggestion") => {
    try {
      await save.mutateAsync({ participantId, cardId, quoteId, source });
      toast.success(cardId ? "Participant rattaché à la carte CRM" : "Rattachement retiré");
    } catch (e) {
      toast.error("Le rattachement n'a pas pu être enregistré.", { cause: e });
    }
  };

  const participantName = (p: ParticipantCrmLink) => maskValue([p.first_name, p.last_name].filter(Boolean).join(" ") || p.email || "Participant");

  return (
    <div className="space-y-3 border-t pt-4">
      <div className="space-y-1">
        <p className="text-sm font-medium">Rattachement par participant</p>
        <p className="text-xs text-muted-foreground">
          Dans une session à plusieurs clients, chaque inscription facturée à une entreprise ou financée par un tiers a sa propre carte CRM.
          Les achats en ligne de particuliers sont couverts par le questionnaire de besoins.
        </p>
      </div>
      {participants.isLoading ? (
        <Spinner className="text-muted-foreground" />
      ) : participants.error ? (
        <p className="text-sm text-destructive">Les participants n'ont pas pu être chargés. Rechargez la page.</p>
      ) : (
        <>
          <p className="text-sm text-muted-foreground">
            {company.length === 0
              ? "Aucune inscription facturée à une entreprise dans cette session."
              : `${linkedCount} inscription${linkedCount > 1 ? "s" : ""} d'entreprise rattachée${linkedCount > 1 ? "s" : ""} sur ${company.length}.`}
          </p>
          {rows.length > 0 && (
            <ul className="space-y-2">
              {rows.map((p) => {
                const card = p.crm_card_id ? cardsById.get(p.crm_card_id) : undefined;
                const found = !p.crm_card_id && candidates ? suggestParticipantCrmLink(p, startDate, candidates.cards, candidates.quotes) : null;
                const suggested = found ? cardsById.get(found.cardId) : undefined;
                return (
                  <li key={p.id} className="rounded-md border p-3 space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-medium">{participantName(p)}</span>
                      {p.company && <span className="text-sm text-muted-foreground">{maskValue(p.company)}</span>}
                      {p.financeur_name && <Badge variant="outline">Financeur : {maskValue(p.financeur_name)}</Badge>}
                      {!isCompanyParticipant(p) && <Badge variant="outline">Achat en ligne</Badge>}
                    </div>
                    {p.crm_card_id ? (
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant="secondary">Carte CRM</Badge>
                        <span className="text-sm">{card ? cardLabel(card) : "Carte rattachée"}</span>
                        <Button asChild variant="ghost" size="sm" className="h-7 px-2">
                          <Link to={`/crm/card/${p.crm_card_id}`}><ExternalLink className="h-3.5 w-3.5 mr-1" />Ouvrir</Link>
                        </Button>
                        <Button type="button" variant="ghost" size="sm" className="h-7 px-2" disabled={save.isPending} onClick={() => apply(p.id, null, null, "manual")}>
                          Retirer
                        </Button>
                      </div>
                    ) : (
                      <div className="flex flex-wrap items-center gap-2">
                        {found && suggested && (
                          <>
                            <span className="flex items-center gap-1 text-sm text-amber-900"><Sparkles className="h-3.5 w-3.5" />{cardLabel(suggested)}</span>
                            <span className="text-xs text-muted-foreground">({found.reasons.join(", ")})</span>
                            <Button type="button" size="sm" className="h-7" disabled={save.isPending} onClick={() => apply(p.id, found.cardId, found.quoteId, "suggestion")}>
                              Valider
                            </Button>
                          </>
                        )}
                        <Popover open={pickerFor === p.id} onOpenChange={(open) => setPickerFor(open ? p.id : null)}>
                          <PopoverTrigger asChild>
                            <Button type="button" variant="outline" size="sm" className="h-7" role="combobox" aria-expanded={pickerFor === p.id} aria-label={`Choisir une carte CRM pour ${participantName(p)}`} disabled={candidatesLoading}>
                              Choisir une carte
                              <ChevronsUpDown className="ml-2 h-3.5 w-3.5 opacity-60" />
                            </Button>
                          </PopoverTrigger>
                          <PopoverContent className="w-[420px] max-w-[90vw] p-0" align="start">
                            <Command>
                              <CommandInput placeholder="Rechercher un client ou un titre..." />
                              <CommandList>
                                <CommandEmpty>Aucune carte gagnée ou en cours ne correspond.</CommandEmpty>
                                <CommandGroup>
                                  {(candidates?.cards ?? []).map((c) => (
                                    <CommandItem
                                      key={c.id}
                                      value={`${c.company ?? ""} ${c.title ?? ""} ${c.email ?? ""} ${c.id}`}
                                      onSelect={() => { setPickerFor(null); void apply(p.id, c.id, null, "manual"); }}
                                    >
                                      <span className="truncate">{cardLabel(c)}</span>
                                      <span className="ml-auto pl-2 text-xs text-muted-foreground">{c.sales_status === "WON" ? "Gagnée" : "En cours"}</span>
                                    </CommandItem>
                                  ))}
                                </CommandGroup>
                              </CommandList>
                            </Command>
                          </PopoverContent>
                        </Popover>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
          {all.length > company.length && (
            <Button type="button" variant="ghost" size="sm" onClick={() => setShowAll((v) => !v)}>
              {showAll ? "Masquer les achats en ligne" : `Afficher aussi les ${all.length - company.length} achats en ligne`}
            </Button>
          )}
        </>
      )}
    </div>
  );
}
