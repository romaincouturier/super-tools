import { countActiveParticipants } from "../../../supabase/functions/_shared/training-capacity";
import { useState, useEffect } from "react";
import { useToast } from "@/hooks/use-toast";
import { toastError } from "@/lib/toastError";
import { Users, Copy, Check, Clock, Heart, Send, CheckCircle2, AlertTriangle, Megaphone, MailQuestion } from "lucide-react";
import { Spinner } from "@/components/ui/spinner";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { format, parseISO, isToday, isBefore, startOfDay } from "date-fns";
import { fr } from "date-fns/locale";
import ParticipantList from "@/components/formations/ParticipantList";
import AddParticipantDialog from "@/components/formations/AddParticipantDialog";
import BulkAddParticipantsDialog from "@/components/formations/BulkAddParticipantsDialog";
import NeedsSurveySummaryDialog from "@/components/formations/NeedsSurveySummaryDialog";
import BroadcastEmailDialog from "@/components/formations/BroadcastEmailDialog";
import TrainingSurveyDialog from "@/components/formations/TrainingSurveyDialog";
import { useCopyToClipboard } from "@/hooks/useCopyToClipboard";
import { useDemoMode } from "@/contexts/DemoModeContext";
import { maskEmail } from "@/lib/demoMask";
import type { Training, Participant } from "@/hooks/useFormationDetail";
import type { FormationFormula } from "@/types/training";

interface Props {
  training: Training;
  setTraining: (t: Training) => void;
  participants: Participant[];
  isInterSession: boolean;
  availableFormulas: FormationFormula[];
  autoAddParticipantOpen: boolean;
  setAutoAddParticipantOpen: (v: boolean) => void;
  addParticipantData: { firstName?: string; lastName?: string; email?: string; company?: string; companyAddress?: string; companyZip?: string; companyCity?: string; sponsorFirstName?: string; sponsorLastName?: string; sponsorEmail?: string; sponsorPhone?: string; soldPriceHt?: string; formulaId?: string } | null;
  setAddParticipantData: (v: { firstName?: string; lastName?: string; email?: string; company?: string; companyAddress?: string; companyZip?: string; companyCity?: string; sponsorFirstName?: string; sponsorLastName?: string; sponsorEmail?: string; sponsorPhone?: string; soldPriceHt?: string; formulaId?: string } | null) => void;
  showThankYouPreview: boolean;
  setShowThankYouPreview: (v: boolean) => void;
  sendingThankYou: boolean;
  thankYouSentAt: string | null;
  emailsRefreshTrigger: number;
  setEmailsRefreshTrigger: (fn: (v: number) => number) => void;
  schedules: { id: string; day_date: string; start_time: string; end_time: string }[];
  calculateTotalDuration: () => number;
  fetchParticipants: () => Promise<void>;
  bpfNeedsAttention?: boolean;
}

const FormationDetailParticipants = ({
  training,
  setTraining,
  participants,
  isInterSession,
  availableFormulas,
  autoAddParticipantOpen,
  setAutoAddParticipantOpen,
  addParticipantData,
  setAddParticipantData,
  showThankYouPreview: _showThankYouPreview,
  setShowThankYouPreview,
  sendingThankYou,
  thankYouSentAt,
  emailsRefreshTrigger: _emailsRefreshTrigger,
  setEmailsRefreshTrigger,
  schedules: _schedules,
  calculateTotalDuration,
  fetchParticipants,
  bpfNeedsAttention,
}: Props) => {
  const { toast } = useToast();
  const { isDemoMode } = useDemoMode();
  const [hasSupportRecord, setHasSupportRecord] = useState(false);
  const [requestingEmails, setRequestingEmails] = useState(false);
  const [emailsRequestedAt, setEmailsRequestedAt] = useState<string | null>(null);
  const { copied: copiedParticipantEmails, copy } = useCopyToClipboard();

  useEffect(() => {
    let cancelled = false;
    (supabase as any).from("training_supports").select("id").eq("training_id", training.id).maybeSingle()
      .then(({ data }: { data: any }) => { if (!cancelled) setHasSupportRecord(!!data); });
    return () => { cancelled = true; };
  }, [training.id]);

  const handleRequestParticipantsEmails = async () => {
    if (!training.sponsor_email) return;
    setRequestingEmails(true);
    try {
      const { error } = await supabase.functions.invoke("send-participants-emails-request", {
        body: { trainingId: training.id },
      });
      if (error) throw error;
      setEmailsRequestedAt(new Date().toISOString());
    } catch (e) {
      toastError(toast, e);
    } finally {
      setRequestingEmails(false);
    }
  };

  const effectiveEndDate = training.end_date || training.start_date;
  const endDate = effectiveEndDate ? parseISO(effectiveEndDate) : null;
  const isLastDayOrAfter = !endDate || isToday(endDate) || isBefore(endDate, startOfDay(new Date()));
  const hasSupportsUrl = !!training.supports_url?.trim();
  const hasLmsCourse = !!training.supports_lms_course_id;
  const hasSupport = hasSupportsUrl || hasSupportRecord || hasLmsCourse;
  const canSend = isLastDayOrAfter && hasSupport && participants.length > 0;
  // Les personnes repositionnées vers une autre session restent listées mais ne comptent plus.
  const activeCount = countActiveParticipants(participants);

  return (
    <Card>
      <CardHeader className="px-3 md:px-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-2">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Users className="h-5 w-5" />Participants
              {!training.is_free && bpfNeedsAttention && (
                <span
                  className="ml-1 inline-block h-2 w-2 rounded-full bg-destructive ring-2 ring-background"
                  title="BPF incomplet : renseignez le type de stagiaire (et la source de financement pour les inter)"
                  aria-label="BPF incomplet"
                />
              )}
            </CardTitle>
            <CardDescription className="flex items-center gap-1.5">
              {activeCount} participant{activeCount !== 1 ? "s" : ""} inscrit{activeCount !== 1 ? "s" : ""}
              {participants.length > 0 && (
                <button type="button" className="p-0.5 rounded hover:bg-muted transition-colors" title="Copier tous les emails" onClick={() => {
                  const seen = new Set<string>();
                  const entries: string[] = [];
                  for (const p of participants) {
                    const email = (p.email || "").trim();
                    if (!email) continue;
                    const key = email.toLowerCase();
                    if (seen.has(key)) continue;
                    seen.add(key);
                    const name = [p.first_name, p.last_name].filter(Boolean).join(" ").trim();
                    entries.push(name ? `"${name.replace(/"/g, "")}" <${email}>` : email);
                  }
                  if (entries.length === 0) {
                    copy("Aucun email participant renseigné", { title: "Aucun email à copier" });
                    return;
                  }
                  const emailList = entries.join(", ");
                  copy(emailList, { title: "Emails copiés", description: `${entries.length} adresse${entries.length > 1 ? "s" : ""} copiée${entries.length > 1 ? "s" : ""} pour Gmail.` });
                }}>
                  {copiedParticipantEmails ? <Check className="h-3.5 w-3.5 text-primary" /> : <Copy className="h-3.5 w-3.5 text-muted-foreground hover:text-foreground" />}
                </button>
              )}
            </CardDescription>
          </div>
          <div className="flex items-center gap-3 md:gap-4">
            <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <span>Tu</span>
              <Switch
                checked={training.participants_formal_address}
                onCheckedChange={async (checked) => {
                  const { error } = await supabase.from("trainings").update({ participants_formal_address: checked }).eq("id", training.id);
                  if (!error) setTraining({ ...training, participants_formal_address: checked });
                }}
                className="scale-75"
              />
              <span>Vous</span>
            </div>
            <div className="flex gap-2">
              {!isInterSession && participants.length === 0 && training.sponsor_email && ( /* demo-safe: garde d'affichage, valeur masquee ci-dessous */
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleRequestParticipantsEmails}
                  disabled={requestingEmails}
                  title={`Demander au commanditaire (${isDemoMode ? maskEmail(training.sponsor_email) : training.sponsor_email}) la liste des emails des participants`}
                >
                  {requestingEmails ? <Spinner className="mr-2" /> : <MailQuestion className="h-4 w-4 mr-2" />}
                  {emailsRequestedAt ? "Renvoyer la demande" : "Demander les emails"}
                </Button>
              )}
              <BulkAddParticipantsDialog
                trainingId={training.id}
                trainingStartDate={training.start_date}
                trainingEndDate={training.end_date}
                onParticipantsAdded={fetchParticipants}
                onScheduledEmailsRefresh={() => setEmailsRefreshTrigger(prev => prev + 1)}
                isInterEntreprise={isInterSession}
                isFreeTraining={!!training.is_free}
                formatFormation={training.format_formation}
                availableFormulas={availableFormulas}
                trainingFormulaId={(training as unknown as { formula_id?: string | null }).formula_id ?? undefined}
              />
              <AddParticipantDialog
                trainingId={training.id}
                trainingStartDate={training.start_date}
                trainingEndDate={training.end_date}
                clientName={training.client_name} /* demo-safe: prop transmise au dialogue */
                formatFormation={training.format_formation}
                isInterEntreprise={isInterSession}
                isFreeTraining={!!training.is_free}
                availableFormulas={availableFormulas}
                trainingFormulaId={(training as unknown as { formula_id?: string | null }).formula_id ?? undefined}
                onParticipantAdded={fetchParticipants}
                onScheduledEmailsRefresh={() => setEmailsRefreshTrigger(prev => prev + 1)}
                initialFirstName={addParticipantData?.firstName}
                initialLastName={addParticipantData?.lastName}
                initialEmail={addParticipantData?.email /* demo-safe: pre-remplissage de champ de formulaire */}
                initialCompany={addParticipantData?.company /* demo-safe: pre-remplissage de champ de formulaire */}
                initialCompanyAddress={addParticipantData?.companyAddress}
                initialCompanyZip={addParticipantData?.companyZip}
                initialCompanyCity={addParticipantData?.companyCity}
                initialSponsorFirstName={addParticipantData?.sponsorFirstName}
                initialSponsorLastName={addParticipantData?.sponsorLastName}
                initialSponsorEmail={addParticipantData?.sponsorEmail}
                initialSponsorPhone={addParticipantData?.sponsorPhone}
                initialSoldPriceHt={addParticipantData?.soldPriceHt}
                initialFormulaId={addParticipantData?.formulaId}
                externalOpen={autoAddParticipantOpen}
                onExternalOpenChange={(open) => { setAutoAddParticipantOpen(open); if (!open) setAddParticipantData(null); }}
              />
            </div>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-4 px-3 md:px-6">
        <ParticipantList
          participants={participants}
          trainingId={training.id}
          trainingName={training.training_name}
          trainingStartDate={training.start_date}
          trainingEndDate={training.end_date}
          trainingLocation={training.location}
          formatFormation={training.format_formation}
          isInterEntreprise={isInterSession}
          availableFormulas={availableFormulas}
          attendanceSheetsUrls={training.attendance_sheets_urls || []}
          clientName={training.client_name} /* demo-safe: prop transmise au dialogue */
          trainingDuree={`${calculateTotalDuration()}h`}
          onParticipantUpdated={fetchParticipants}
          bpfTrainingHasSource={!!training.source_financement_bpf}
          isFreeTraining={!!training.is_free}
        />

        <NeedsSurveySummaryDialog
          trainingId={training.id}
          trainingName={training.training_name}
          completedCount={participants.filter(p => p.needs_survey_status === "complete").length}
        />

        {/* Broadcast Email + Thank You Email Section */}
        <div className="pt-4 border-t space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium flex items-center gap-2">
              <Megaphone className="h-4 w-4" />Communication groupée
            </span>
            <div className="flex gap-2">
              <BroadcastEmailDialog
                trainingId={training.id}
                trainingName={training.training_name}
                participantCount={participants.length}
              />
              <TrainingSurveyDialog
                trainingId={training.id}
                trainingName={training.training_name}
                participantCount={participants.length}
              />
            </div>
          </div>
        </div>

        {/* Thank You Email Section */}
        <div className="pt-4 border-t space-y-2">
          <div className="flex items-center justify-between">
            <div className="flex flex-col gap-1">
              <span className="text-sm font-medium flex items-center gap-2">
                <Heart className="h-4 w-4" />Mail de remerciement
              </span>
              {thankYouSentAt && (
                <span className="text-xs text-muted-foreground flex items-center gap-1">
                  <CheckCircle2 className="h-3 w-3 text-primary" />
                  Envoyé le {format(parseISO(thankYouSentAt), "d MMMM yyyy 'à' HH:mm", { locale: fr })}
                </span>
              )}
            </div>
            <Button type="button" variant="outline" size="sm" onClick={() => setShowThankYouPreview(true)} disabled={sendingThankYou || !canSend}>
              {sendingThankYou ? <Spinner className="mr-2" /> : <Send className="h-4 w-4 mr-2" />}
              Envoyer
            </Button>
          </div>
          {!hasSupport && (
            <p className="text-xs text-destructive flex items-center gap-1">
              <AlertTriangle className="h-3 w-3" />Un support de formation doit être renseigné avant l'envoi
            </p>
          )}
          {!isLastDayOrAfter && endDate && (
            <p className="text-xs text-muted-foreground flex items-center gap-1">
              <Clock className="h-3 w-3" />Disponible à partir du {format(endDate, "d MMMM yyyy", { locale: fr })} (dernier jour de formation)
            </p>
          )}
          <p className="text-xs text-muted-foreground">
            L'envoi programme automatiquement les emails post-formation (avis Google, témoignage vidéo, évaluation à froid, relances)
          </p>
        </div>
      </CardContent>
    </Card>
  );
};

export default FormationDetailParticipants;
