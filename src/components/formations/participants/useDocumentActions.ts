import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { useDemoMode } from "@/contexts/DemoModeContext";
import { maskEmail, maskName } from "@/lib/demoMask";
import { edgeErrorWithBody, useEdgeFunction } from "@/hooks/useEdgeFunction";
import { downloadFile } from "@/lib/file-utils";
import type { Participant } from "./types";
import type { CertificateInfo as CertInfo } from "@/lib/evaluationUtils";

export interface ConventionPreview {
  subrogation: boolean;
  totalPriceHt: number;
  participantsCount: number;
  clientName: string | null;
}

export interface ConventionConfirmation {
  participant: Participant;
  preview: ConventionPreview;
}

interface UseDocumentActionsParams {
  trainingId: string;
  trainingName: string;
  trainingStartDate: string | null;
  trainingEndDate: string | null;
  clientName: string;
  trainingDuree: string;
  certificatesByParticipant: Map<string, CertInfo>;
  onParticipantUpdated: () => void;
}

export function useDocumentActions({
  trainingId,
  trainingName,
  trainingStartDate,
  trainingEndDate,
  clientName,
  trainingDuree,
  certificatesByParticipant,
  onParticipantUpdated,
}: UseDocumentActionsParams) {
  const { toast } = useToast();
  const { isDemoMode } = useDemoMode();
  // Destinataire affiché dans les toasts : masqué en mode démo, jamais la valeur envoyée.
  const shownEmail = (email: string | null | undefined) => (isDemoMode ? maskEmail(email) : email ?? "");
  const shownWho = (p: { first_name?: string | null; email: string }) =>
    p.first_name ? (isDemoMode ? maskName(p.first_name) : p.first_name) : shownEmail(p.email);
  const [generatingConventionId, setGeneratingConventionId] = useState<string | null>(null);
  const [conventionConfirmation, setConventionConfirmation] = useState<ConventionConfirmation | null>(null);
  const [downloadingConventionId, setDownloadingConventionId] = useState<string | null>(null);
  const [conventionRemindingId, setConventionRemindingId] = useState<string | null>(null);
  const [sendingCertId, setSendingCertId] = useState<string | null>(null);
  const [generatingCertId, setGeneratingCertId] = useState<string | null>(null);
  const { invoke: invokeSendCertificate } = useEdgeFunction(
    "send-certificate-email",
    { errorMessage: "Erreur" },
  );
  const { invoke: invokeConventionReminder } = useEdgeFunction(
    "send-convention-reminder",
    { errorMessage: "Erreur" },
  );

  const handleDownloadConvention = async (participant: Participant) => {
    if (!participant.convention_file_url) return;
    setDownloadingConventionId(participant.id);
    try {
      let url = participant.convention_file_url;
      if (url.includes("X-Amz-Signature")) {
        const { data, error } = await supabase.functions.invoke("refresh-training-convention-url", {
          body: { participantId: participant.id },
        });
        if (error) throw error;
        if (data?.error) throw new Error(data.error as string);
        url = (data?.pdf_url as string) || url;
        if (data?.refreshed) onParticipantUpdated();
      }
      await downloadFile(url, `Convention_${(participant.company || "").replace(/\s+/g, "_")}_${(participant.first_name || "").replace(/\s+/g, "_")}.pdf`);
    } catch (error: unknown) {
      console.error("Error downloading convention:", error);
      toast({
        title: "Erreur de téléchargement",
        description: error instanceof Error ? error.message : "Impossible de télécharger la convention. Essayez de la ré-générer.",
        variant: "destructive",
      });
    } finally {
      setDownloadingConventionId(null);
    }
  };

  const handleSendCertificate = async (
    participant: Participant,
    recipientEmail: string,
    recipientName: string,
  ) => {
    const cert = certificatesByParticipant.get(participant.id);
    if (!cert) return;

    setSendingCertId(participant.id);
    try {
      const result = await invokeSendCertificate({
        evaluationId: cert.evaluationId,
        recipientEmail,
        recipientName,
      });
      if (result !== null) {
        toast({ title: "Certificat envoyé", description: `Le certificat a été envoyé à ${shownEmail(recipientEmail)}.` });
      }
    } finally {
      setSendingCertId(null);
    }
  };

  const handleGenerateCertificate = async (participant: Participant) => {
    setGeneratingCertId(participant.id);
    try {
      const session = await supabase.auth.getSession();
      const accessToken = session.data.session?.access_token;

      const response = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/generate-certificates`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${accessToken}`,
            "apikey": import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
          },
          body: JSON.stringify({
            formationName: trainingName,
            entreprise: clientName || "",
            duree: trainingDuree,
            dateDebut: trainingStartDate || "",
            dateFin: trainingEndDate || trainingStartDate || "",
            emailDestinataire: session.data.session?.user?.email || "",
            participants: [{
              prenom: participant.first_name || "",
              nom: participant.last_name || "",
              email: participant.email,
              participantId: participant.id,
            }],
            userId: session.data.session?.user?.id,
            trainingId,
            // Action manuelle explicite : on régénère toujours le PDF au lieu de
            // renvoyer une attestation déjà stockée (durée ou libellés corrigés).
            forceRegenerate: true,

          }),
        },
      );

      if (!response.ok) throw new Error(`Erreur serveur: ${response.status}`);

      const reader = response.body?.getReader();
      if (reader) {
        const decoder = new TextDecoder();
        let buffer = "";
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
        }
        const lines = buffer.split("\n").filter(l => l.trim());
        for (const line of lines) {
          try {
            const event = JSON.parse(line);
            if (event.type === "complete" && event.data.successCount === 0) {
              throw new Error("La génération du certificat a échoué.");
            }
          } catch (parseErr: unknown) {
            // ignore parse errors from non-JSON lines
          }
        }
      }

      toast({
        title: "Attestation générée",
        description: `L'attestation a été générée et envoyée à ${shownEmail(participant.email)}.`,
      });
      onParticipantUpdated();
    } catch (error: unknown) {
      console.error("Error generating certificate:", error);
      toast({
        title: "Erreur",
        description: error instanceof Error ? error.message : "Erreur inconnue",
        variant: "destructive",
      });
    } finally {
      setGeneratingCertId(null);
    }
  };

  const handleGenerateConvention = async (participant: Participant) => {
    // For inter-entreprises (participant has its own company), require an address
    const hasCompany = !!(participant.company && participant.company.trim());
    const hasAddress = !!(
      (participant.company_address && participant.company_address.trim()) ||
      (participant.company_zip && participant.company_zip.trim()) ||
      (participant.company_city && participant.company_city.trim())
    );
    if (hasCompany && !hasAddress) {
      toast({
        title: "Adresse manquante",
        description: `Merci de renseigner l'adresse de la société de ${shownWho(participant)} avant de générer la convention.`,
        variant: "destructive",
      });
      return;
    }
    // Rien n'est généré ni envoyé ici : le serveur renvoie le récapitulatif à confirmer
    // (montant, subrogation lue en base) ou refuse si les réglages du groupe diffèrent.
    setGeneratingConventionId(participant.id);
    try {
      const { data, error } = await supabase.functions.invoke("generate-convention-formation", {
        body: { trainingId, participantId: participant.id, preview: true },
      });
      if (error) throw await edgeErrorWithBody(error);
      if (data?.error) throw new Error(data.error);
      setConventionConfirmation({
        participant,
        preview: {
          subrogation: data?.subrogation === true,
          totalPriceHt: Number(data?.totalPriceHt ?? 0),
          participantsCount: Number(data?.participantsCount ?? 1),
          clientName: (data?.clientName as string | null) ?? null,
        },
      });
    } catch (error: unknown) {
      console.error("Error preparing convention:", error);
      toast({
        title: "Convention non générée",
        description: error instanceof Error ? error.message : "Erreur inconnue",
        variant: "destructive",
      });
    } finally {
      setGeneratingConventionId(null);
    }
  };

  const cancelConventionConfirmation = () => setConventionConfirmation(null);

  const confirmGenerateConvention = async () => {
    if (!conventionConfirmation) return;
    const { participant } = conventionConfirmation;
    setConventionConfirmation(null);
    setGeneratingConventionId(participant.id);
    try {
      const { data, error } = await supabase.functions.invoke("generate-convention-formation", {
        body: { trainingId, participantId: participant.id },
      });
      if (error) throw await edgeErrorWithBody(error);
      if (data?.error) throw new Error(data.error);

      if (data?.pdfUrl) {
        if (participant.sponsor_email) {
          try {
            const sponsorName = [participant.sponsor_first_name, participant.sponsor_last_name]
              .filter(Boolean).join(" ") || null;
            const { data: sendData, error: sendError } = await supabase.functions.invoke("send-convention-email", {
              body: {
                trainingId, conventionUrl: data.pdfUrl,
                recipientEmail: participant.sponsor_email, recipientName: sponsorName,
                recipientFirstName: participant.sponsor_first_name || null,
                formalAddress: true, conventionFileName: data.fileName || null,
                enableOnlineSignature: true,
              },
            });
            if (sendError) throw sendError;
            if (sendData?.error) throw new Error(sendData.error);
            const count = (data?.participantsCount as number | undefined) ?? 1;
            toast({
              title: "Convention générée et envoyée",
              description: count > 1
                ? `Convention regroupant ${count} participants de ${data?.clientName || participant.company || "la même entreprise"} envoyée à ${participant.sponsor_email}.`
                : `La convention pour ${shownWho(participant)} a été envoyée à ${participant.sponsor_email}.`,
            });

          } catch (sendErr: unknown) {
            console.error("Error sending convention:", sendErr);
            toast({
              title: "Convention générée",
              description: `Convention générée mais erreur à l'envoi : ${sendErr instanceof Error ? sendErr.message : "Erreur inconnue"}`,
              variant: "destructive",
            });
          }
        } else {
          toast({
            title: "Convention générée",
            description: `La convention pour ${shownWho(participant)} a été générée. Aucun commanditaire défini pour l'envoi.`,
          });
        }
      }
      onParticipantUpdated();
    } catch (error: unknown) {
      console.error("Error generating convention:", error);
      toast({
        title: "Erreur",
        description: error instanceof Error ? error.message : "Erreur inconnue",
        variant: "destructive",
      });
    } finally {
      setGeneratingConventionId(null);
    }
  };

  const handleSendConventionReminder = async (participant: Participant) => {
    setConventionRemindingId(participant.id);
    try {
      const result = await invokeConventionReminder({ trainingId, participantId: participant.id });
      if (result !== null) {
        toast({
          title: "Relance envoyée",
          description: `Une relance convention a été envoyée pour ${shownWho(participant)}.`,
        });
      }
    } finally {
      setConventionRemindingId(null);
    }
  };

  return {
    generatingConventionId,
    conventionConfirmation,
    confirmGenerateConvention,
    cancelConventionConfirmation,
    downloadingConventionId,
    conventionRemindingId,
    sendingCertId,
    generatingCertId,
    handleDownloadConvention,
    handleSendCertificate,
    handleGenerateCertificate,
    handleGenerateConvention,
    handleSendConventionReminder,
  };
}
