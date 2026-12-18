import { useEffect, useState } from "react";
import { AlertTriangle, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { toastError } from "@/lib/toastError";
import { useDemoMode } from "@/contexts/DemoModeContext";
import { demoBlur } from "@/lib/demoMask";
import { useParticipantPositioning, useRecordPrerequisiteDecision } from "@/hooks/useParticipantPositioning";
import {
  declaresPrerequisitesMet,
  hasRealPrerequisites,
  suggestPrerequisiteDecisionReason,
  PREREQUISITE_DECISION_LABELS,
  TRAINER_DECISION_CHOICES,
  type PrerequisiteDecision,
} from "../../../supabase/functions/_shared/prerequisite-status";

interface Props {
  questionnaire: {
    id: string;
    etat: string | null;
    date_validation_formateur: string | null;
    necessite_validation_formateur: boolean | null;
    prerequis_validation: string | null;
    fonction: string | null;
    experience_details: string | null;
  };
  participantId: string;
  trainingId: string;
  /** Validation simple du dossier, quand aucune décision n'est attendue. */
  validating: boolean;
  onValidate: () => void;
  /** Le dossier vient d'être validé en même temps que la décision. */
  onSurveyValidated: () => void;
}

const formatDay = (iso: string | null) => (iso ? new Date(`${iso.slice(0, 10)}T12:00:00`).toLocaleDateString("fr-FR") : "");
const decisionLabel = (decision: PrerequisiteDecision) =>
  TRAINER_DECISION_CHOICES.find((c) => c.value === decision)?.label ?? PREREQUISITE_DECISION_LABELS[decision];

/**
 * Pied de la modale « Recueil des besoins » : validation formateur et, quand les prérequis
 * ne sont pas déclarés remplis, décision tracée sur l'inscription (indicateur 8).
 */
export default function NeedsSurveyValidationFooter({ questionnaire, participantId, trainingId, validating, onValidate, onSurveyValidated }: Props) {
  const { toast } = useToast();
  const { isDemoMode } = useDemoMode();
  const { data: positioning, isLoading, isError } = useParticipantPositioning(participantId, trainingId, true);
  const record = useRecordPrerequisiteDecision(participantId, trainingId);
  const [decision, setDecision] = useState<PrerequisiteDecision | "">("");
  const [reason, setReason] = useState("");

  useEffect(() => {
    setDecision("");
    setReason(suggestPrerequisiteDecisionReason({ fonction: questionnaire.fonction, experienceDetails: questionnaire.experience_details }));
  }, [questionnaire.id, questionnaire.fonction, questionnaire.experience_details]);

  const validated = questionnaire.etat === "valide_formateur";
  const decisionExpected =
    !!positioning &&
    hasRealPrerequisites(positioning.prerequisites, positioning.noPrerequisites) &&
    !declaresPrerequisitesMet(questionnaire.prerequis_validation);
  const decisionMissing = decisionExpected && !positioning?.decision;

  const submit = async () => {
    if (!decision) { toast({ title: "Choisissez une décision sur les prérequis", variant: "destructive" }); return; }
    if (!reason.trim()) { toast({ title: "Le motif de la décision est obligatoire", variant: "destructive" }); return; }
    try {
      const result = await record.mutateAsync({ decision, reason, validateSurvey: !validated });
      if (result.survey_validated) onSurveyValidated();
      toast({ title: validated ? "Décision tracée" : "Dossier validé et décision tracée" });
    } catch (error: unknown) {
      toastError(toast, validated ? "La décision n'a pas pu être enregistrée" : "Validation impossible : rien n'a été enregistré", { cause: error });
    }
  };

  const validatedText = validated && (
    <p className="text-sm text-muted-foreground">
      Dossier validé par le formateur
      {questionnaire.date_validation_formateur ? ` le ${new Date(questionnaire.date_validation_formateur).toLocaleDateString("fr-FR")}` : ""}.
    </p>
  );

  return (
    <div className="border-t pt-3 space-y-3">
      {positioning?.decision && (
        <div className="rounded-lg border p-3 text-sm space-y-1" aria-label="Décision sur les prérequis">
          <p className="flex items-center gap-2 font-medium">
            <CheckCircle2 className="h-4 w-4 text-green-700" />
            Décision sur les prérequis : {decisionLabel(positioning.decision)}
          </p>
          {positioning.decisionReason && <p style={isDemoMode ? demoBlur(true) : undefined}>Motif : {positioning.decisionReason}</p>}
          <p className="text-muted-foreground">Décidé par {positioning.decisionBy} le {formatDay(positioning.decisionDate)}</p>
        </div>
      )}

      {decisionMissing && (
        <section className="rounded-lg border border-amber-200 bg-amber-50/60 p-3 space-y-3" aria-label="Décision sur les prérequis">
          <div>
            <h3 className="flex items-center gap-2 text-sm font-semibold">
              <AlertTriangle className="h-4 w-4 text-amber-700" />
              Décision sur les prérequis
            </h3>
            <p className="text-xs text-muted-foreground mt-1">
              Les prérequis ne sont pas déclarés remplis : votre décision est enregistrée sur l'inscription, avec la date du jour et votre nom.
            </p>
          </div>
          <RadioGroup value={decision} onValueChange={(v) => setDecision(v as PrerequisiteDecision)} className="flex flex-wrap gap-4" aria-label="Décision">
            {TRAINER_DECISION_CHOICES.map((choice) => (
              <div key={choice.value} className="flex items-center gap-2">
                <RadioGroupItem value={choice.value} id={`prereq-choice-${choice.value}`} />
                <Label htmlFor={`prereq-choice-${choice.value}`} className="font-normal cursor-pointer">{choice.label}</Label>
              </div>
            ))}
          </RadioGroup>
          <div className="space-y-1.5">
            <Label htmlFor="prereq-decision-reason">Motif (obligatoire)</Label>
            <Textarea
              id="prereq-decision-reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              maxLength={1000}
              rows={3}
              placeholder="Ex : expérience équivalente confirmée par téléphone"
              style={isDemoMode ? demoBlur(true) : undefined}
            />
            <p className="text-xs text-muted-foreground">Proposition tirée de la fonction et de l'expérience déclarées : à relire et adapter.</p>
          </div>
        </section>
      )}

      <div className="flex items-center justify-between gap-3">
        {decisionMissing ? (
          <>
            {validatedText || <p className="text-sm text-muted-foreground">Prérequis non validés : ce dossier attend votre arbitrage.</p>}
            <Button size="sm" onClick={submit} disabled={record.isPending || !decision || !reason.trim()}>
              {record.isPending ? <Spinner className="h-4 w-4" /> : validated ? "Tracer la décision" : "Valider le dossier"}
            </Button>
          </>
        ) : validated ? (
          validatedText
        ) : (
          <>
            <p className="text-sm text-muted-foreground">
              {isError
                ? "Les prérequis de la formation n'ont pas pu être lus : fermez puis rouvrez la fenêtre avant de valider."
                : questionnaire.necessite_validation_formateur
                  ? "Prérequis non validés : ce dossier attend votre arbitrage."
                  : "Dossier complet, non encore validé."}
            </p>
            <Button size="sm" onClick={onValidate} disabled={validating || isLoading || isError}>
              {validating ? <Spinner className="h-4 w-4" /> : "Valider le dossier"}
            </Button>
          </>
        )}
      </div>
    </div>
  );
}
