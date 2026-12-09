import { useState, useEffect } from "react";
import DOMPurify from "dompurify";
import { supabase } from "@/integrations/supabase/client";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Mail, FileText, ClipboardCheck, ExternalLink, ChevronDown, ChevronUp, UserCheck, Send, MessageSquareQuote } from "lucide-react";
import TrainingFeedbacksPanel from "./TrainingFeedbacksPanel";
import ParticipantPositioningBlock from "./ParticipantPositioningBlock";
import { Spinner } from "@/components/ui/spinner";
import { Button } from "@/components/ui/button";
import { toast } from "@/lib/toast";
import { useDemoMode } from "@/contexts/DemoModeContext";
import { maskEmail, demoBlur } from "@/lib/demoMask";

interface ParticipantTraceabilityDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  participantId: string;
  participantEmail: string;
  participantName: string;
  trainingId: string;
  trainingName: string;
  participantAddedAt?: string | null;
}

interface SentEmail {
  id: string;
  subject: string;
  html_content: string;
  email_type: string | null;
  sent_at: string;
  cc_emails: string[] | null;
  resend_email_id: string | null;
}

interface NeedsSurvey {
  id: string;
  etat: string;
  created_at: string;
  date_soumission: string | null;
  competences_actuelles: string | null;
  competences_visees: string | null;
  experience_sujet: string | null;
  experience_details: string | null;
  contraintes_orga: string | null;
  commentaires_libres: string | null;
  prerequis_details: string | null;
  prerequis_validation: string | null;
}

interface EvaluationData {
  id: string;
  etat: string;
  date_soumission: string | null;
  appreciation_generale: number | null;
  recommandation: string | null;
  message_recommandation: string | null;
  objectifs_evaluation: Record<string, unknown> | null;
  objectif_prioritaire: string | null;
  delai_application: string | null;
  freins_application: string | null;
  rythme: string | null;
  equilibre_theorie_pratique: string | null;
  amelioration_suggeree: string | null;
  conditions_info_satisfaisantes: string | null;
  formation_adaptee_public: string | null;
  qualification_intervenant_adequate: string | null;
  appreciations_prises_en_compte: string | null;
  remarques_libres: string | null;
  certificate_url: string | null;
}

const emailTypeLabels: Record<string, string> = {
  welcome: "Convocation",
  needs_survey: "Recueil des besoins",
  needs_survey_reminder: "Relance recueil",
  evaluation: "Évaluation",
  evaluation_reminder: "Relance évaluation",
  certificate: "Attestation",
  convention: "Convention",
  convention_reminder: "Relance convention",
  attendance_signature: "Émargement",
  thank_you: "Remerciement",
  training_documents: "Documents formation",
  elearning_access: "Accès e-learning",
  booking_reminder: "Rappel réservation",
  accessibility_needs: "Besoins accessibilité",
  prerequis_warning: "Alerte prérequis",
};

const ParticipantTraceabilityDrawer = ({
  open,
  onOpenChange,
  participantId,
  participantEmail,
  participantName,
  trainingId,
  trainingName,
  participantAddedAt,
}: ParticipantTraceabilityDrawerProps) => {
  const { isDemoMode } = useDemoMode();
  const [emails, setEmails] = useState<SentEmail[]>([]);
  const [needsSurvey, setNeedsSurvey] = useState<NeedsSurvey | null>(null);
  const [evaluation, setEvaluation] = useState<EvaluationData | null>(null);
  const [loading, setLoading] = useState(true);
  const [expandedEmailId, setExpandedEmailId] = useState<string | null>(null);
  const [resendingId, setResendingId] = useState<string | null>(null);

  const handleResend = async (emailId: string) => {
    setResendingId(emailId);
    try {
      const { data, error } = await supabase.functions.invoke("resend-logged-email", {
        body: { logId: emailId, recipientOverride: participantEmail },
      });
      if (error || !data?.success) {
        throw new Error(error?.message || data?.error || "Erreur lors du renvoi");
      }
      toast.success(`Email renvoyé à ${isDemoMode ? maskEmail(participantEmail) : participantEmail}`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Échec du renvoi");
    } finally {
      setResendingId(null);
    }
  };

  useEffect(() => {
    if (!open) return;
    setLoading(true);
    setExpandedEmailId(null);

    const fetchAll = async () => {
      // Fetch sent emails for this participant (by participant_id OR email+training)
      const emailsPromise = supabase
        .from("sent_emails_log")
        .select("id, subject, html_content, email_type, sent_at, cc_emails, resend_email_id")
        .or(`participant_id.eq.${participantId},and(recipient_email.ilike.%${participantEmail}%,training_id.eq.${trainingId})`)
        .order("sent_at", { ascending: false });

      // Fetch needs survey
      const surveyPromise = supabase
        .from("questionnaire_besoins")
        .select("id, etat, created_at, date_soumission, competences_actuelles, competences_visees, experience_sujet, experience_details, contraintes_orga, commentaires_libres, prerequis_details, prerequis_validation")
        .eq("participant_id", participantId)
        .eq("training_id", trainingId)
        .maybeSingle();

      // Fetch evaluation
      const evalPromise = supabase
        .from("training_evaluations")
        .select(`
          id, etat, date_soumission, appreciation_generale, recommandation,
          message_recommandation, objectifs_evaluation, objectif_prioritaire,
          delai_application, freins_application, rythme, equilibre_theorie_pratique,
          amelioration_suggeree, conditions_info_satisfaisantes, formation_adaptee_public,
          qualification_intervenant_adequate, appreciations_prises_en_compte,
          remarques_libres, certificate_url
        `)
        .eq("participant_id", participantId)
        .eq("training_id", trainingId)
        .maybeSingle();

      const [emailsRes, surveyRes, evalRes] = await Promise.all([
        emailsPromise,
        surveyPromise,
        evalPromise,
      ]);

      setEmails(emailsRes.data || []);
      setNeedsSurvey((surveyRes.data || null) as any);
      setEvaluation((evalRes.data || null) as any);
      setLoading(false);
    };

    fetchAll();
  }, [open, participantId, participantEmail, trainingId]);

  const formatDate = (dateStr: string) =>
    new Date(dateStr).toLocaleDateString("fr-FR", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });

  const surveyStatusLabel = (etat: string) => {
    const map: Record<string, { label: string; variant: "default" | "secondary" | "outline" | "destructive" }> = {
      non_envoye: { label: "Non envoyé", variant: "secondary" },
      envoye: { label: "Envoyé", variant: "outline" },
      en_cours: { label: "En cours", variant: "outline" },
      complete: { label: "Complété", variant: "default" },
      valide_formateur: { label: "Validé", variant: "default" },
    };
    return map[etat] || { label: etat, variant: "secondary" as const };
  };

  const evalStatusLabel = (etat: string) => {
    const map: Record<string, { label: string; variant: "default" | "secondary" | "outline" }> = {
      non_envoye: { label: "Non envoyée", variant: "secondary" },
      envoye: { label: "Envoyée", variant: "outline" },
      soumis: { label: "Soumise", variant: "default" },
    };
    return map[etat] || { label: etat, variant: "secondary" as const };
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-full sm:max-w-xl overflow-hidden flex flex-col">
        <SheetHeader>
          <SheetTitle className="text-left">
            Traçabilité — {participantName}
          </SheetTitle>
          <p className="text-sm text-muted-foreground text-left">{trainingName}</p>
        </SheetHeader>

        {loading ? (
          <div className="flex items-center justify-center py-12">
            <Spinner size="md" className="text-muted-foreground" />
          </div>
        ) : (
          <Tabs defaultValue="positionnement" className="flex-1 overflow-hidden flex flex-col">
            <TabsList className="w-full grid grid-cols-5">
              <TabsTrigger value="positionnement" className="gap-1.5">
                <UserCheck className="h-3.5 w-3.5" />
                Prérequis
              </TabsTrigger>
              <TabsTrigger value="emails" className="gap-1.5">
                <Mail className="h-3.5 w-3.5" />
                Emails ({emails.length})
              </TabsTrigger>
              <TabsTrigger value="besoins" className="gap-1.5">
                <FileText className="h-3.5 w-3.5" />
                Besoins
              </TabsTrigger>
              <TabsTrigger value="evaluation" className="gap-1.5">
                <ClipboardCheck className="h-3.5 w-3.5" />
                Évaluation
              </TabsTrigger>
              <TabsTrigger value="retours" className="gap-1.5">
                <MessageSquareQuote className="h-3.5 w-3.5" />
                Retours
              </TabsTrigger>
            </TabsList>

            <TabsContent value="positionnement" className="flex-1 overflow-hidden mt-4">
              <ScrollArea className="h-full">
                <div className="pr-4 pb-4">
                  <ParticipantPositioningBlock participantId={participantId} participantEmail={participantEmail} trainingId={trainingId} />
                </div>
              </ScrollArea>
            </TabsContent>

            {/* EMAILS TAB */}
            <TabsContent value="emails" className="flex-1 overflow-hidden mt-4">
              <ScrollArea className="h-full">
                <div className="space-y-2 pr-4">
                  {participantAddedAt && (
                    <div className="border rounded-lg px-4 py-3 flex items-center gap-3 bg-muted/30">
                      <UserCheck className="h-4 w-4 text-muted-foreground shrink-0" />
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium">Inscription confirmée</p>
                        <span className="text-xs text-muted-foreground">{formatDate(participantAddedAt)}</span>
                      </div>
                    </div>
                  )}
                  {emails.length === 0 ? (
                    <p className="text-center text-muted-foreground py-6 text-xs">
                      Aucun email enregistré pour ce participant.
                    </p>
                  ) : (
                    emails.map((email) => {
                      const isExpanded = expandedEmailId === email.id;
                      return (
                        <div key={email.id} className="border rounded-lg overflow-hidden">
                          <button
                            className="w-full px-4 py-3 flex items-center gap-3 text-left hover:bg-muted/50 transition-colors"
                            onClick={() => setExpandedEmailId(isExpanded ? null : email.id)}
                          >
                            <Mail className="h-4 w-4 text-muted-foreground shrink-0" />
                            <div className="flex-1 min-w-0">
                              <p className="text-sm font-medium truncate">{email.subject}</p>
                              <div className="flex items-center gap-2 mt-0.5">
                                <span className="text-xs text-muted-foreground">{formatDate(email.sent_at)}</span>
                                {email.email_type && (
                                  <Badge variant="outline" className="text-[10px] px-1.5 py-0">
                                    {emailTypeLabels[email.email_type] || email.email_type}
                                  </Badge>
                                )}
                                {email.cc_emails && email.cc_emails.length > 0 && (
                                  <span className="text-[10px] text-muted-foreground">
                                    CC: {(isDemoMode ? email.cc_emails.map(maskEmail) : email.cc_emails).join(", ")}
                                  </span>
                                )}
                              </div>
                            </div>
                            {isExpanded ? (
                              <ChevronUp className="h-4 w-4 text-muted-foreground shrink-0" />
                            ) : (
                              <ChevronDown className="h-4 w-4 text-muted-foreground shrink-0" />
                            )}
                          </button>
                          {isExpanded && (
                            <div className="border-t px-4 py-3 space-y-3">
                              <div className="flex justify-end">
                                <Button
                                  size="sm"
                                  variant="outline"
                                  className="gap-1.5"
                                  disabled={resendingId === email.id}
                                  onClick={(e) => { e.stopPropagation(); handleResend(email.id); }}
                                >
                                  {resendingId === email.id ? (
                                    <Spinner size="sm" />
                                  ) : (
                                    <Send className="h-3.5 w-3.5" />
                                  )}
                                  Renvoyer
                                </Button>
                              </div>
                              <div
                                className="prose prose-sm max-w-none text-sm [&_img]:max-w-full [&_table]:text-xs"
                                style={demoBlur(isDemoMode)}
                                dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(email.html_content || "", { ADD_ATTR: ["target"] }) }}
                              />
                            </div>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              </ScrollArea>
            </TabsContent>

            {/* BESOINS TAB */}
            <TabsContent value="besoins" className="flex-1 overflow-hidden mt-4">
              <ScrollArea className="h-full">
                {!needsSurvey ? (
                  <p className="text-center text-muted-foreground py-8">Aucun recueil des besoins trouvé.</p>
                ) : (
                  <div className="space-y-4 pr-4">
                    <div className="flex items-center gap-2">
                      <Badge variant={surveyStatusLabel(needsSurvey.etat).variant}>
                        {surveyStatusLabel(needsSurvey.etat).label}
                      </Badge>
                      {needsSurvey.date_soumission && (
                        <span className="text-xs text-muted-foreground">
                          Soumis le {formatDate(needsSurvey.date_soumission)}
                        </span>
                      )}
                    </div>

                    {(needsSurvey.etat === "complete" || needsSurvey.etat === "valide_formateur") && (
                      <div className="space-y-3">
                        {needsSurvey.competences_visees && (
                          <FieldBlock label="Compétences visées" value={needsSurvey.competences_visees} />
                        )}
                        {needsSurvey.competences_actuelles && (
                          <FieldBlock label="Compétences actuelles" value={needsSurvey.competences_actuelles} />
                        )}
                        {needsSurvey.experience_sujet && (
                          <FieldBlock label="Expérience sur le sujet" value={needsSurvey.experience_sujet} />
                        )}
                        {needsSurvey.experience_details && (
                          <FieldBlock label="Détails de l'expérience" value={needsSurvey.experience_details} />
                        )}
                        {needsSurvey.contraintes_orga && (
                          <FieldBlock label="Contraintes d'organisation" value={needsSurvey.contraintes_orga} />
                        )}
                        {needsSurvey.commentaires_libres && (
                          <FieldBlock label="Commentaires" value={needsSurvey.commentaires_libres} />
                        )}
                        {(needsSurvey.prerequis_details || needsSurvey.prerequis_validation) && (
                          <FieldBlock
                            label="Prérequis"
                            value={[needsSurvey.prerequis_validation, needsSurvey.prerequis_details].filter(Boolean).join(" — ")}
                          />
                        )}
                      </div>
                    )}
                  </div>
                )}
              </ScrollArea>
            </TabsContent>

            {/* EVALUATION TAB */}
            <TabsContent value="evaluation" className="flex-1 overflow-hidden mt-4">
              <ScrollArea className="h-full">
                {!evaluation ? (
                  <p className="text-center text-muted-foreground py-8">Aucune évaluation trouvée.</p>
                ) : (
                  <div className="space-y-4 pr-4">
                    <div className="flex items-center gap-2">
                      <Badge variant={evalStatusLabel(evaluation.etat).variant}>
                        {evalStatusLabel(evaluation.etat).label}
                      </Badge>
                      {evaluation.date_soumission && (
                        <span className="text-xs text-muted-foreground">
                          Soumise le {formatDate(evaluation.date_soumission)}
                        </span>
                      )}
                      {evaluation.appreciation_generale && (
                        <Badge variant="default" className="gap-1">
                          ⭐ {evaluation.appreciation_generale}/5
                        </Badge>
                      )}
                    </div>

                    {evaluation.certificate_url && (
                      <Button variant="outline" size="sm" className="gap-2" asChild>
                        <a href={evaluation.certificate_url} target="_blank" rel="noopener noreferrer">
                          <ExternalLink className="h-3.5 w-3.5" />
                          Voir l'attestation
                        </a>
                      </Button>
                    )}

                    {evaluation.etat === "soumis" && (
                      <div className="space-y-3">
                        {evaluation.recommandation && (
                          <FieldBlock label="Recommandation" value={evaluation.recommandation} />
                        )}
                        {evaluation.message_recommandation && (
                          <FieldBlock label="Message recommandation" value={evaluation.message_recommandation} />
                        )}
                        {evaluation.objectif_prioritaire && (
                          <FieldBlock label="Objectif prioritaire" value={evaluation.objectif_prioritaire} />
                        )}
                        {evaluation.delai_application && (
                          <FieldBlock label="Délai d'application" value={evaluation.delai_application} />
                        )}
                        {evaluation.freins_application && (
                          <FieldBlock label="Freins à l'application" value={evaluation.freins_application} />
                        )}
                        {evaluation.rythme && (
                          <FieldBlock label="Rythme" value={evaluation.rythme} />
                        )}
                        {evaluation.equilibre_theorie_pratique && (
                          <FieldBlock label="Équilibre théorie/pratique" value={evaluation.equilibre_theorie_pratique} />
                        )}
                        {evaluation.amelioration_suggeree && (
                          <FieldBlock label="Amélioration suggérée" value={evaluation.amelioration_suggeree} />
                        )}
                        {evaluation.conditions_info_satisfaisantes && (
                          <FieldBlock label="Conditions d'information" value={evaluation.conditions_info_satisfaisantes} />
                        )}
                        {evaluation.formation_adaptee_public && (
                          <FieldBlock label="Formation adaptée au public" value={evaluation.formation_adaptee_public} />
                        )}
                        {evaluation.qualification_intervenant_adequate && (
                          <FieldBlock label="Qualification intervenant" value={evaluation.qualification_intervenant_adequate} />
                        )}
                        {evaluation.appreciations_prises_en_compte && (
                          <FieldBlock label="Appréciations prises en compte" value={evaluation.appreciations_prises_en_compte} />
                        )}
                        {evaluation.remarques_libres && (
                          <FieldBlock label="Remarques libres" value={evaluation.remarques_libres} />
                        )}
                        {evaluation.objectifs_evaluation && (
                          <div>
                            <p className="text-xs font-medium text-muted-foreground mb-1">Évaluation des objectifs</p>
                            <pre className="text-sm bg-muted/50 rounded p-3 whitespace-pre-wrap" style={demoBlur(isDemoMode)}>
                              {typeof evaluation.objectifs_evaluation === "string"
                                ? evaluation.objectifs_evaluation
                                : JSON.stringify(evaluation.objectifs_evaluation, null, 2)}
                            </pre>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </ScrollArea>
            </TabsContent>

            <TabsContent value="retours" className="flex-1 overflow-hidden mt-4">
              <ScrollArea className="h-full">
                <div className="pr-4">
                  <TrainingFeedbacksPanel trainingId={trainingId} participant={{ id: participantId, name: participantName }} />
                </div>
              </ScrollArea>
            </TabsContent>
          </Tabs>
        )}
      </SheetContent>
    </Sheet>
  );
};

const FieldBlock = ({ label, value }: { label: string; value: string }) => {
  const { isDemoMode } = useDemoMode();
  return (
    <div>
      <p className="text-xs font-medium text-muted-foreground mb-0.5">{label}</p>
      <p className="text-sm whitespace-pre-wrap" style={demoBlur(isDemoMode)}>{value}</p>
    </div>
  );
};

export default ParticipantTraceabilityDrawer;
