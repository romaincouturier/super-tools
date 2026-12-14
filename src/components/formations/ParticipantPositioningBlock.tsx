import { useEffect, useState } from "react";
import { AlertTriangle, CheckCircle2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import { toast } from "@/lib/toast";
import { todayAsISO } from "@/lib/dateFormatters";
import { useDemoMode } from "@/contexts/DemoModeContext";
import { demoBlur } from "@/lib/demoMask";
import { useParticipantPositioning, useSavePrerequisiteDecision } from "@/hooks/useParticipantPositioning";
import {
  computePrerequisiteStatus,
  hasRealPrerequisites,
  prerequisiteAnswer,
  requiresPrerequisiteDecision,
  PREREQUISITE_ANSWER_LABELS,
  PREREQUISITE_DECISION_LABELS,
  PREREQUISITE_STATUS_LABELS,
  type PrerequisiteDecision,
  type PrerequisiteStatus,
} from "../../../supabase/functions/_shared/prerequisite-status";

const STATUS_STYLES: Record<PrerequisiteStatus, string> = {
  valides: "bg-green-100 text-green-800 border-green-200",
  sans_prerequis: "bg-muted text-foreground border-border",
  partiellement: "bg-amber-100 text-amber-900 border-amber-200",
  non_valides: "bg-red-100 text-red-800 border-red-200",
  a_confirmer: "bg-amber-100 text-amber-900 border-amber-200",
};

const EXPERIENCE_LABELS: Record<string, string> = {
  aucune: "Aucune expérience",
  courte: "Expérience courte (moins de 6 mois)",
  longue: "Expérience longue (plus de 6 mois)",
  certification: "Expérience avec certification",
};
const PROGRAMME_LABELS: Record<string, string> = { complete: "Oui, en entier", partielle: "Partiellement", non: "Non" };

const formatDay = (iso: string | null) => (iso ? new Date(`${iso.slice(0, 10)}T12:00:00`).toLocaleDateString("fr-FR") : "");

interface Props {
  participantId: string;
  participantEmail: string;
  trainingId: string;
}

const Answer = ({ label, value, blur }: { label: string; value: string | null | undefined; blur: boolean }) =>
  value ? (
    <div className="text-sm">
      <span className="text-muted-foreground">{label} : </span>
      <span className="font-medium whitespace-pre-wrap" style={blur ? demoBlur(true) : undefined}>{value}</span>
    </div>
  ) : null;

export default function ParticipantPositioningBlock({ participantId, participantEmail, trainingId }: Props) {
  const { isDemoMode } = useDemoMode();
  const { data, isLoading, error } = useParticipantPositioning(participantId, trainingId, true);
  const save = useSavePrerequisiteDecision(participantId, trainingId, participantEmail);
  const [editing, setEditing] = useState(false);
  const [decision, setDecision] = useState<PrerequisiteDecision | "">("");
  const [reason, setReason] = useState("");
  const [date, setDate] = useState(todayAsISO());
  const [by, setBy] = useState("");

  useEffect(() => {
    if (!data) return;
    setDecision(data.decision ?? "");
    setReason(data.decisionReason ?? "");
    setDate(data.decisionDate ?? todayAsISO());
    setBy(data.decisionBy ?? data.currentStaffName);
  }, [data]);

  if (isLoading) return <div className="flex justify-center py-8"><Spinner size="md" className="text-muted-foreground" /></div>;
  if (error || !data) return <p className="text-sm text-destructive py-4">Le positionnement n'a pas pu être chargé. Fermez puis rouvrez la fiche.</p>;

  const { survey } = data;
  const realPrerequisites = hasRealPrerequisites(data.prerequisites, data.noPrerequisites);
  const status = computePrerequisiteStatus({
    prerequisites: data.prerequisites,
    noPrerequisites: data.noPrerequisites,
    answers: survey?.modalites_preferences,
  });
  const decisionRequired = requiresPrerequisiteDecision(status);
  const showForm = editing || (decisionRequired && !data.decision);

  const submit = async () => {
    if (!decision) { toast.warning("Choisissez une décision."); return; }
    if (!reason.trim()) { toast.warning("Le motif est obligatoire."); return; }
    try {
      await save.mutateAsync({ decision, reason, date, by, questionnaireId: survey?.id ?? null });
      setEditing(false);
      toast.success("Décision enregistrée");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "La décision n'a pas pu être enregistrée.");
    }
  };

  return (
    <section className="space-y-4" aria-label="Positionnement et prérequis">
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="text-sm font-semibold">Positionnement et prérequis</h3>
        <Badge variant="outline" className={STATUS_STYLES[status]}>{PREREQUISITE_STATUS_LABELS[status]}</Badge>
      </div>

      {status === "sans_prerequis" && (
        <div className="rounded-lg border bg-muted/30 p-3 text-sm space-y-1">
          <p>Cette session est sans prérequis : la vérification n'est pas applicable.</p>
          {data.prerequisites.map((info, i) => <p key={i} className="text-muted-foreground">Information au public : {info}</p>)}
        </div>
      )}

      {realPrerequisites && (
        <div className="rounded-lg border p-3 space-y-2">
          <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Réponse à chaque prérequis</p>
          {data.prerequisites.map((prerequisite, i) => {
            const answer = prerequisiteAnswer(survey?.modalites_preferences, prerequisite);
            return (
              <div key={i} className="flex items-start justify-between gap-3 text-sm">
                <span>{prerequisite}</span>
                <Badge variant="outline" className={answer === "oui" ? STATUS_STYLES.valides : answer === "non" ? STATUS_STYLES.non_valides : STATUS_STYLES.a_confirmer}>
                  {answer ? PREREQUISITE_ANSWER_LABELS[answer] : "Sans réponse"}
                </Badge>
              </div>
            );
          })}
          {status === "a_confirmer" && (
            <p className="text-xs text-muted-foreground">
              {survey ? "Le questionnaire ne contient pas de réponse pour chaque prérequis." : "Aucun questionnaire de besoins complété."} Les prérequis sont à confirmer avec la personne.
            </p>
          )}
          <Answer label="Précisions sur les prérequis" value={survey?.prerequis_details} blur={isDemoMode} />
        </div>
      )}

      {(decisionRequired || data.decision) && (
        <div className="rounded-lg border p-3 space-y-3">
          <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Décision</p>
          {data.decision && !editing ? (
            <div className="space-y-1 text-sm">
              <p className="flex items-center gap-2 font-medium">
                <CheckCircle2 className="h-4 w-4 text-green-700" />
                {PREREQUISITE_DECISION_LABELS[data.decision]}
              </p>
              <p style={isDemoMode ? demoBlur(true) : undefined}>Motif : {data.decisionReason}</p>
              <p className="text-muted-foreground">Décidé par {data.decisionBy} le {formatDay(data.decisionDate)}</p>
              {data.decisionQuestionnaireId && (
                <p className="text-muted-foreground">
                  Preuve : réponses à chaque prérequis du questionnaire{survey?.id === data.decisionQuestionnaireId && survey.date_soumission ? ` complété le ${formatDay(survey.date_soumission)}` : ""}, affichées ci-dessus.
                </p>
              )}
              <Button type="button" variant="outline" size="sm" onClick={() => setEditing(true)}>Modifier la décision</Button>
            </div>
          ) : null}
          {showForm && (
            <div className="space-y-3">
              {!data.decision && (
                <p className="flex items-start gap-2 text-sm text-amber-900">
                  <AlertTriangle className="h-4 w-4 mt-0.5 shrink-0" />
                  Prérequis non rempli : décision à prendre (admis, repositionné ou refusé), avec un motif.
                </p>
              )}
              <div className="space-y-1.5">
                <Label htmlFor="prereq-decision">Décision</Label>
                <Select value={decision} onValueChange={(v) => setDecision(v as PrerequisiteDecision)}>
                  <SelectTrigger id="prereq-decision"><SelectValue placeholder="Choisir une décision" /></SelectTrigger>
                  <SelectContent>
                    {(Object.keys(PREREQUISITE_DECISION_LABELS) as PrerequisiteDecision[]).map((key) => (
                      <SelectItem key={key} value={key}>{PREREQUISITE_DECISION_LABELS[key]}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="prereq-reason">Motif (obligatoire)</Label>
                <Input id="prereq-reason" value={reason} onChange={(e) => setReason(e.target.value)} maxLength={300} placeholder="Ex : expérience équivalente confirmée par téléphone" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="prereq-date">Date</Label>
                  <Input id="prereq-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="prereq-by">Décidé par</Label>
                  <Input id="prereq-by" value={by} onChange={(e) => setBy(e.target.value)} />
                </div>
              </div>
              <div className="flex gap-2">
                <Button type="button" size="sm" onClick={submit} disabled={save.isPending}>
                  {save.isPending ? "Enregistrement..." : "Enregistrer la décision"}
                </Button>
                {editing && <Button type="button" size="sm" variant="ghost" onClick={() => setEditing(false)}>Annuler</Button>}
              </div>
            </div>
          )}
        </div>
      )}

      <div className="rounded-lg border p-3 space-y-2">
        <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Réponses au questionnaire de besoins</p>
        {survey ? (
          <>
            {survey.date_soumission && <p className="text-xs text-muted-foreground">Complété le {formatDay(survey.date_soumission)}</p>}
            <Answer label="Expérience" value={survey.experience_sujet ? EXPERIENCE_LABELS[survey.experience_sujet] ?? survey.experience_sujet : null} blur={isDemoMode} />
            <Answer label="Détail de l'expérience" value={survey.experience_details} blur={isDemoMode} />
            <Answer label="Niveau actuel" value={typeof survey.niveau_actuel === "number" ? `${survey.niveau_actuel}/10` : null} blur={isDemoMode} />
            <Answer label="Lecture du programme" value={survey.lecture_programme ? PROGRAMME_LABELS[survey.lecture_programme] ?? survey.lecture_programme : null} blur={isDemoMode} />
            <Answer label="Motivation" value={typeof survey.niveau_motivation === "number" ? `${survey.niveau_motivation}/5` : null} blur={isDemoMode} />
            <Answer label="Compétences actuelles" value={survey.competences_actuelles} blur={isDemoMode} />
            <Answer label="Compétences visées" value={survey.competences_visees} blur={isDemoMode} />
            <Answer
              label="Besoins d'aménagement"
              value={survey.besoins_accessibilite?.trim() ? survey.besoins_accessibilite : survey.necessite_amenagement ? "Aménagement demandé, sans précision" : "Aucun besoin signalé"}
              blur={isDemoMode}
            />
          </>
        ) : (
          <p className="text-sm text-muted-foreground">Aucun questionnaire de besoins complété pour cette personne.</p>
        )}
      </div>
    </section>
  );
}
