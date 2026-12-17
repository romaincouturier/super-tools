import { Pencil, Loader2, Check, Copy, ArrowRightLeft } from "lucide-react";
import { useCopyToClipboard } from "@/hooks/useCopyToClipboard";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import type { FormationFormula } from "@/types/training";
import { useEditParticipant } from "@/hooks/useEditParticipant";
import type { Participant } from "@/hooks/useEditParticipant";
import { ParticipantFormFields, SponsorFormFields, ParticipantFiles } from "./edit-participant";
import { formatDateRange } from "@/lib/dateFormatters";
import RepositionParticipantDialog from "./RepositionParticipantDialog";
import DuplicateParticipantDialog from "./DuplicateParticipantDialog";
import DuplicateToTrainingDialog from "./DuplicateToTrainingDialog";


export type { Participant };

interface EditParticipantDialogProps {
  participant: Participant;
  trainingId: string;
  formatFormation?: string | null;
  isInterEntreprise?: boolean;
  isFreeTraining?: boolean;
  availableFormulas?: FormationFormula[];
  trainingDuree?: string;
  trainingDates?: [string | null, string | null];
  trainingLocation?: string | null;
  onParticipantUpdated: () => void;
}

const EditParticipantDialog = ({
  participant,
  trainingId,
  formatFormation,
  isInterEntreprise: isInterEntrepriseProp,
  isFreeTraining = false,
  availableFormulas = [],
  trainingDuree,
  trainingDates,
  trainingLocation,
  onParticipantUpdated,
}: EditParticipantDialogProps) => {
  const isInterEntreprise =
    isInterEntrepriseProp ??
    (formatFormation === "inter-entreprises" || formatFormation === "e_learning");

  const hook = useEditParticipant({
    participant,
    trainingId,
    formatFormation,
    isInterEntreprise,
    isFreeTraining,
    availableFormulas,
    onParticipantUpdated,
  });

  // selectedFormula et formulaAllowsCoaching sont calculés en interne dans le hook
  // à partir de la sélection courante (réactif aux changements de l'utilisateur).
  const { selectedFormula, formulaAllowsCoaching } = hook;

  return (
    <Dialog
      open={hook.open}
      onOpenChange={(isOpen) => {
        if (!isOpen) {
          hook.handleClose();
        } else {
          hook.setOpen(true);
        }
      }}
    >
      <Tooltip>
        <TooltipTrigger asChild>
          <DialogTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8 text-muted-foreground hover:text-primary"
            >
              <Pencil className="h-4 w-4" />
            </Button>
          </DialogTrigger>
        </TooltipTrigger>
        <TooltipContent>
          <p>Modifier le participant</p>
        </TooltipContent>
      </Tooltip>
      <DialogContent className="max-h-[90vh] overflow-y-auto overflow-x-hidden w-full max-w-4xl">
        <DialogHeader>
          <DialogTitle>Modifier le participant</DialogTitle>
          <DialogDescription className="flex items-center gap-2">
            {hook.autoSaving ? (
              <>
                <Loader2 className="h-3 w-3 animate-spin" />
                Enregistrement...
              </>
            ) : hook.lastSaved ? (
              <>
                <Check className="h-3 w-3 text-green-600" />
                Sauvegardé
              </>
            ) : (
              "Modifiez les informations du participant."
            )}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-4">
          <ParticipantFormFields
            firstName={hook.firstName}
            setFirstName={hook.setFirstName}
            lastName={hook.lastName}
            setLastName={hook.setLastName}
            email={hook.email /* demo-safe: valeur du champ de saisie, masquer corromprait l'enregistrement */}
            setEmail={hook.setEmail}
            company={hook.company /* demo-safe: valeur du champ de saisie, masquer corromprait l'enregistrement */}
            setCompany={hook.setCompany}
            companyAddress={hook.companyAddress}
            setCompanyAddress={hook.setCompanyAddress}
            companyZip={hook.companyZip}
            setCompanyZip={hook.setCompanyZip}
            companyCity={hook.companyCity}
            setCompanyCity={hook.setCompanyCity}
            isInterEntreprise={isInterEntreprise}
            isFreeTraining={isFreeTraining}
            soldPriceHt={hook.soldPriceHt}
            setSoldPriceHt={hook.setSoldPriceHt}
            formula={hook.formula}
            setFormula={hook.setFormula}
            availableFormulas={availableFormulas}
            formatFormation={formatFormation}
            couponCode={hook.couponCode}
            formulaAllowsCoaching={formulaAllowsCoaching}
            coachingSessionsTotal={hook.coachingSessionsTotal}
            setCoachingSessionsTotal={hook.setCoachingSessionsTotal}
            selectedFormula={selectedFormula}
            coachingSessionsCompleted={
              participant.coaching_sessions_completed || 0
            }
            coachingDeadline={participant.coaching_deadline}
            typeStagiaireBpf={hook.typeStagiaireBpf}
            setTypeStagiaireBpf={hook.setTypeStagiaireBpf}
            sourceFinancementBpf={hook.sourceFinancementBpf}
            setSourceFinancementBpf={hook.setSourceFinancementBpf}
          />

          {isInterEntreprise && (
            <>
              <SponsorFormFields
                sponsorFirstName={hook.sponsorFirstName}
                setSponsorFirstName={hook.setSponsorFirstName}
                sponsorLastName={hook.sponsorLastName}
                setSponsorLastName={hook.setSponsorLastName}
                sponsorEmail={hook.sponsorEmail}
                setSponsorEmail={hook.setSponsorEmail}
                sponsorPhone={hook.sponsorPhone}
                setSponsorPhone={hook.setSponsorPhone}
                financeurSameAsSponsor={hook.financeurSameAsSponsor}
                setFinanceurSameAsSponsor={hook.setFinanceurSameAsSponsor}
                financeurName={hook.financeurName}
                setFinanceurName={hook.setFinanceurName}
                financeurUrl={hook.financeurUrl}
                setFinanceurUrl={hook.setFinanceurUrl}
                financeurPopoverOpen={hook.financeurPopoverOpen}
                setFinanceurPopoverOpen={hook.setFinanceurPopoverOpen}
                existingFinanceurs={hook.existingFinanceurs}
                paymentMode={hook.paymentMode}
                setPaymentMode={hook.setPaymentMode}
                paymentSubrogation={hook.paymentSubrogation}
                setPaymentSubrogation={hook.setPaymentSubrogation}
                conventionOutdated={hook.conventionOutdated}
                notes={hook.notes}
                setNotes={hook.setNotes}
                signedConventionUrl={hook.signedConventionUrl}
                uploadingConvention={hook.uploadingConvention}
                conventionSignature={hook.conventionSignature}
                participantId={participant.id}
                handleConventionUpload={hook.handleConventionUpload}
                handleConventionDelete={hook.handleConventionDelete}
              />

              <ParticipantFiles
                participantId={participant.id}
                participantFiles={hook.participantFiles}
                uploadingFile={hook.uploadingFile}
                handleFileUpload={hook.handleFileUpload}
                handleDeleteFile={hook.handleDeleteFile}
              />
            </>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-4 border-t">
          <div className="flex items-center gap-2">
            {isInterEntreprise && trainingDuree && trainingDates ? (
              <CopyParticipantInfoButton
                firstName={hook.firstName}
                lastName={hook.lastName}
                duree={
                  (trainingDuree === "0h" || trainingDuree === "0.0h") && selectedFormula?.duree_heures
                    ? `${selectedFormula.duree_heures}h`
                    : trainingDuree
                }
                dates={formatDateRange(trainingDates[0], trainingDates[1])}
                lieu={trainingLocation || ""}
              />
            ) : null}
            {isInterEntreprise && (
              participant.repositioned_to_training_id ? (
                <Button type="button" variant="outline" size="sm" disabled>
                  <ArrowRightLeft className="h-3.5 w-3.5 mr-1.5" />
                  Déjà repositionné
                </Button>
              ) : (
                <RepositionParticipantDialog
                  participant={participant}
                  trainingId={trainingId}
                  onRepositioned={() => { hook.handleClose(); onParticipantUpdated(); }}
                />
              )
            )}
            <DuplicateParticipantDialog
              participant={participant}
              trainingId={trainingId}
              trainingStartDate={trainingDates?.[0]}
              trainingEndDate={trainingDates?.[1]}
              formatFormation={formatFormation}
              isInterEntreprise={isInterEntreprise}
              availableFormulas={availableFormulas}
              onDuplicated={() => { hook.handleClose(); onParticipantUpdated(); }}
            />
            <DuplicateToTrainingDialog
              participant={participant}
              trainingId={trainingId}
              onDuplicated={() => { hook.handleClose(); onParticipantUpdated(); }}
            />

          </div>
          <Button type="button" variant="outline" onClick={hook.handleClose}>
            Fermer
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};

function CopyParticipantInfoButton({
  firstName,
  lastName,
  duree,
  dates,
  lieu,
}: {
  firstName: string;
  lastName: string;
  duree: string;
  dates: string;
  lieu: string;
}) {
  const { copied, copy } = useCopyToClipboard();

  const handleCopy = () => {
    const participantName = [firstName, lastName].filter(Boolean).join(" ") || "—";
    const text = `Durée : ${duree}\nParticipants : ${participantName}\nDates : ${dates}\nLieu : ${lieu || "—"}`;
    copy(text);
  };

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button type="button" variant="outline" size="sm" onClick={handleCopy}>
          {copied ? <Check className="h-4 w-4 mr-1 text-green-600" /> : <Copy className="h-4 w-4 mr-1" />}
          {copied ? "Copié" : "Copier infos"}
        </Button>
      </TooltipTrigger>
      <TooltipContent>
        <p>Copier durée, participant, dates et lieu</p>
      </TooltipContent>
    </Tooltip>
  );
}

export default EditParticipantDialog;
