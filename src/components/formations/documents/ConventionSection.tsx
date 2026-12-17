import { useEffect, useState } from "react";
import { Upload, Send, CheckCircle, FileDown, Scroll, PenLine, BellRing, RotateCw, Download, Shield, ChevronDown, ChevronUp } from "lucide-react";
import { Spinner } from "@/components/ui/spinner";

import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { useToast } from "@/hooks/use-toast";
import { toastError } from "@/lib/toastError";
import { downloadFile } from "@/lib/file-utils";
import { openStorageUrl } from "@/lib/storageUrl";
import { useEdgeFunction } from "@/hooks/useEdgeFunction";
import { formatSentDateTime } from "@/lib/dateFormatters";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem,
  DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

import type { ConventionSignatureStatus } from "./types";
import ConventionAuditPanel from "./ConventionAuditPanel";
import SignedConventionFiles from "./SignedConventionFiles";
import { useDemoMode } from "@/contexts/DemoModeContext";
import { maskEmail } from "@/lib/demoMask";
import { edgeErrorWithBody } from "@/hooks/useEdgeFunction";
import { isConventionSubrogationOutdated } from "@/lib/paymentSubrogation";
import { setTrainingPaymentSubrogation } from "@/services/trainings";
import PaymentSubrogationField from "../PaymentSubrogationField";

interface ConventionSectionProps {
  trainingId: string;
  isInterEntreprise: boolean;
  formatFormation?: string | null;
  conventionFileUrl: string | null;
  setConventionFileUrl: (url: string | null) => void;
  paymentSubrogation: boolean;
  conventionSubrogation: boolean | null;
  sponsorEmail: string | null;
  sponsorName: string | null;
  sponsorFirstName: string | null;
  sponsorFormalAddress: boolean;
  adminContactEmail?: string | null;
  adminContactFirstName?: string | null;
  adminContactLastName?: string | null;
  conventionSentAt: string | null;
  setConventionSentAt: (date: string | null) => void;
  conventionSignatureStatus: ConventionSignatureStatus | null;
  conventionSignatureUrl: string | null;
  setConventionSignatureUrl: (url: string | null) => void;
  signedConventionUrls: string[];
  setSignedConventionUrls: (urls: string[]) => void;
  onUpdate?: () => void;
}

const ConventionSection = ({
  trainingId, isInterEntreprise, formatFormation,
  conventionFileUrl, setConventionFileUrl,
  paymentSubrogation: initialPaymentSubrogation, conventionSubrogation: initialConventionSubrogation,
  sponsorEmail, sponsorName, sponsorFirstName, sponsorFormalAddress,
  adminContactEmail, adminContactFirstName, adminContactLastName,
  conventionSentAt, setConventionSentAt,
  conventionSignatureStatus, conventionSignatureUrl, setConventionSignatureUrl,
  signedConventionUrls, setSignedConventionUrls, onUpdate,
}: ConventionSectionProps) => {
  const [generatingConvention, setGeneratingConvention] = useState(false);
  const [sendingConvention, setSendingConvention] = useState(false);
  const [lastGeneratedConventionFileName, setLastGeneratedConventionFileName] = useState<string | null>(null);
  const [enableOnlineSignature, setEnableOnlineSignature] = useState(true);
  const [showAuditPanel, setShowAuditPanel] = useState(false);
  const [paymentSubrogation, setPaymentSubrogation] = useState(initialPaymentSubrogation);
  const [conventionSubrogation, setConventionSubrogation] = useState(initialConventionSubrogation);
  const [savingSubrogation, setSavingSubrogation] = useState(false);
  useEffect(() => { setPaymentSubrogation(initialPaymentSubrogation); }, [initialPaymentSubrogation]);
  useEffect(() => { setConventionSubrogation(initialConventionSubrogation); }, [initialConventionSubrogation]);
  const isSessionConvention = !isInterEntreprise && formatFormation !== "e_learning" && formatFormation !== "inter";
  const { toast } = useToast();
  const { isDemoMode } = useDemoMode();
  const { loading: sendingConventionReminder, invoke: invokeReminder } = useEdgeFunction(
    "send-convention-reminder",
    { errorMessage: "Impossible d'envoyer la relance." },
  );

  const formatSentDate = formatSentDateTime;

  // La convention part au responsable administratif s'il est défini, sinon au commanditaire
  // (même règle que l'edge function send-convention-email).
  const recipientEmail = adminContactEmail || sponsorEmail;
  const recipientFirstName = adminContactEmail ? (adminContactFirstName || null) : sponsorFirstName;
  const recipientName = adminContactEmail
    ? ([adminContactFirstName, adminContactLastName].filter(Boolean).join(" ") || null)
    : sponsorName;

  const handleSendConventionReminder = async () => {
    const result = await invokeReminder({ trainingId });
    if (result !== null) {
      toast({ title: "Relance envoyée", description: `Une relance convention a été envoyée à ${isDemoMode ? maskEmail(recipientEmail) : recipientEmail}.` });
    }
  };

  const handleSubrogationChange = async (checked: boolean) => {
    const previous = paymentSubrogation;
    setPaymentSubrogation(checked);
    setSavingSubrogation(true);
    try {
      await setTrainingPaymentSubrogation(trainingId, checked);
      onUpdate?.();
    } catch (error: unknown) {
      setPaymentSubrogation(previous);
      toastError(toast, error instanceof Error ? error : "Impossible d'enregistrer la subrogation de paiement.");
    } finally {
      setSavingSubrogation(false);
    }
  };

  const handleGenerateConvention = async () => {
    if (isInterEntreprise || formatFormation === "e_learning" || formatFormation === "inter") {
      toastError(toast, "Pour les formations inter-entreprises et e-learning, la convention se génère par participant.", { title: "Non disponible" });
      return;
    }
    setGeneratingConvention(true);
    try {
      // La subrogation n'est pas transmise : le serveur lit celle enregistrée sur la session.
      const { data, error } = await supabase.functions.invoke("generate-convention-formation", { body: { trainingId } });
      if (error) throw await edgeErrorWithBody(error);
      if (data?.error) throw new Error(data.error as string);
      if (data?.pdfUrl) {
        setConventionFileUrl(data.pdfUrl as string);
        setLastGeneratedConventionFileName((data.fileName as string) || null);
        setConventionSubrogation(data.subrogation === true);
        toast({ title: "Convention générée", description: "La convention de formation a été générée avec succès." });
        onUpdate?.();
      }
    } catch (error: unknown) {
      console.error("Convention generation error:", error);
      toastError(toast, error instanceof Error ? error : "Impossible de générer la convention.");
    } finally {
      setGeneratingConvention(false);
    }
  };

  const handleDownloadConvention = async () => {
    if (!conventionFileUrl) return;
    if (isInterEntreprise) {
      toastError(toast, "Cette ancienne convention globale ne s’applique plus à cette session inter-entreprises. Utilisez la convention de l’entreprise depuis la liste des participants.", { title: "Convention par entreprise" });
      return;
    }
    const fileName = lastGeneratedConventionFileName || `convention_${trainingId}.pdf`;
    try {
      let url = conventionFileUrl;
      if (url.includes("X-Amz-Signature")) {
        const { data, error } = await supabase.functions.invoke("refresh-training-convention-url", { body: { trainingId } });
        if (error) throw error;
        if (data?.error) throw new Error(data.error as string);
        url = (data?.pdf_url as string) || url;
        if (data?.refreshed && url !== conventionFileUrl) setConventionFileUrl(url);
      }
      await downloadFile(url, fileName);
    } catch (error: unknown) {
      console.error("Refresh convention URL error:", error);
      toastError(toast, error instanceof Error ? error : "Impossible de rafraîchir le lien de téléchargement.");
    }
  };

  const handleSendConvention = async () => {
    if (isInterEntreprise) return;
    if (!conventionFileUrl || !recipientEmail) {
      toastError(toast, !conventionFileUrl ? "Aucune convention générée." : "Aucun email de commanditaire défini.", { title: "Impossible" });
      return;
    }
    setSendingConvention(true);
    try {
      const { data, error } = await supabase.functions.invoke("send-convention-email", {
        body: { trainingId, conventionUrl: conventionFileUrl, recipientEmail, recipientName, recipientFirstName, formalAddress: sponsorFormalAddress, conventionFileName: lastGeneratedConventionFileName, enableOnlineSignature },
      });
      if (error) throw error;
      if (data?.error) throw new Error(data.error as string);
      setConventionSentAt(new Date().toISOString());
      if (data?.signatureUrl) setConventionSignatureUrl(data.signatureUrl as string);
      // Auto-complete the "Envoyer la convention" checklist item so it stops
      // appearing in the daily overdue-tasks alert.
      try {
        await supabase
          .from("logistics_checklist_items")
          .update({ is_done: true, done_at: new Date().toISOString() })
          .eq("entity_type", "training")
          .eq("entity_id", trainingId)
          .eq("is_done", false)
          .ilike("label", "%convention%");
      } catch (e) {
        console.warn("Could not auto-complete convention checklist item:", e);
      }
      toast({
        title: "Convention envoyée",
        description: enableOnlineSignature
          ? `Convention envoyée à ${recipientEmail} avec lien de signature en ligne.`
          : `La convention a été envoyée à ${recipientEmail}.`,
      });
    } catch (error: unknown) {
      console.error("Send convention error:", error);
      toastError(toast, error instanceof Error ? error : "Impossible d'envoyer la convention.", { title: "Erreur d'envoi" });
    } finally {
      setSendingConvention(false);
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <Label className="flex items-center gap-2"><Scroll className="h-4 w-4" />Convention de formation</Label>
        {!isInterEntreprise && formatFormation !== "e_learning" && formatFormation !== "inter" && (
          <div className="flex items-center gap-0.5">
            {!conventionFileUrl ? (
              <Button type="button" variant="outline" size="sm" onClick={handleGenerateConvention} disabled={generatingConvention}>
                {generatingConvention ? <Spinner className="mr-2" /> : <FileDown className="h-4 w-4 mr-2" />}
                Générer
              </Button>
            ) : (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button type="button" variant="outline" size="sm" disabled={generatingConvention || sendingConvention}>
                    {generatingConvention || sendingConvention ? <Spinner className="mr-2" /> : <Scroll className="h-4 w-4 mr-2" />}
                    Convention<ChevronDown className="h-3 w-3 ml-1" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem onClick={handleDownloadConvention}><Download className="h-4 w-4 mr-2" />Télécharger</DropdownMenuItem>
                  <DropdownMenuItem onClick={handleGenerateConvention} disabled={generatingConvention}><RotateCw className="h-4 w-4 mr-2" />Regénérer</DropdownMenuItem>
                  {recipientEmail && <DropdownMenuItem onClick={handleSendConvention} disabled={sendingConvention}><Send className="h-4 w-4 mr-2" />Envoyer</DropdownMenuItem>}
                  {conventionSentAt && conventionSignatureStatus?.status !== "signed" && signedConventionUrls.length === 0 && (
                    <DropdownMenuItem onClick={handleSendConventionReminder} disabled={sendingConventionReminder}>
                      {sendingConventionReminder ? <Spinner className="mr-2" /> : <BellRing className="h-4 w-4 mr-2" />}Relancer convention
                    </DropdownMenuItem>
                  )}
                  {conventionSignatureStatus?.status !== "signed" && (
                    <><DropdownMenuSeparator /><DropdownMenuItem asChild><Label htmlFor="signed-convention-upload" className="cursor-pointer flex items-center"><Upload className="h-4 w-4 mr-2" />Uploader signée</Label></DropdownMenuItem></>
                  )}
                </DropdownMenuContent>
              </DropdownMenu>
            )}
          </div>
        )}
      </div>
      {isSessionConvention && (
        <PaymentSubrogationField
          id="training-paymentSubrogation"
          checked={paymentSubrogation}
          disabled={savingSubrogation || generatingConvention}
          onCheckedChange={handleSubrogationChange}
          conventionOutdated={isConventionSubrogationOutdated({
            convention_file_url: conventionFileUrl,
            payment_subrogation: paymentSubrogation,
            convention_subrogation: conventionSubrogation,
          })}
        />
      )}
      {conventionFileUrl && (
        <div className="space-y-2">
          <div className="flex items-center gap-2 p-2 bg-muted/50 border border-border rounded-md">
            <CheckCircle className="h-4 w-4 text-primary" />
            <button type="button" onClick={handleDownloadConvention} className="text-sm text-foreground hover:underline flex-1 truncate text-left">Convention générée</button>
          </div>
          {recipientEmail && (
            <div className="flex items-center space-x-2 pl-1">
              <Checkbox id="enableOnlineSignature" checked={enableOnlineSignature} onCheckedChange={(checked) => setEnableOnlineSignature(checked === true)} />
              <Label htmlFor="enableOnlineSignature" className="text-xs text-muted-foreground cursor-pointer flex items-center gap-1">
                <PenLine className="h-3 w-3" />Proposer la signature en ligne (en plus du PDF joint)
              </Label>
            </div>
          )}
          {conventionSentAt && (
            <span className="text-xs text-muted-foreground flex items-center gap-1"><CheckCircle className="h-3 w-3 text-primary" />Envoyée le {formatSentDate(conventionSentAt)} à {recipientEmail}</span>
          )}
          {conventionSignatureUrl && (
            <span className="text-xs text-muted-foreground flex items-center gap-1"><PenLine className="h-3 w-3 text-primary" />Lien de signature en ligne envoyé</span>
          )}
          {conventionSignatureStatus?.status === "signed" && (
            <div className="space-y-2">
              <div className="flex items-center gap-2 p-2 bg-green-50 dark:bg-green-950/30 border border-green-200 dark:border-green-800 rounded-md">
                <CheckCircle className="h-4 w-4 text-green-600 dark:text-green-400 shrink-0" />
                <div className="flex-1">
                  <span className="text-sm font-medium text-green-700 dark:text-green-300">Convention signée en ligne</span>
                  {conventionSignatureStatus.signer_name && <span className="text-xs text-green-600 dark:text-green-400 ml-1">par {conventionSignatureStatus.signer_name}</span>}
                  {conventionSignatureStatus.signed_at && <span className="text-xs text-green-600 dark:text-green-400 ml-1">le {formatSentDate(conventionSignatureStatus.signed_at)}</span>}
                </div>
                {conventionSignatureStatus.signed_pdf_url && (
                  <Button type="button" variant="ghost" size="sm" className="h-7 text-xs gap-1"
                    onClick={() => { if (conventionSignatureStatus.signed_pdf_url) openStorageUrl(conventionSignatureStatus.signed_pdf_url); }}>
                    <FileDown className="h-3 w-3" /> PDF signé
                  </Button>
                )}
                <Button type="button" variant="ghost" size="sm" className="h-7 text-xs gap-1" onClick={() => setShowAuditPanel(!showAuditPanel)}>
                  <Shield className="h-3 w-3" />Preuve{showAuditPanel ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
                </Button>
              </div>
              {showAuditPanel && <ConventionAuditPanel trainingId={trainingId} conventionSignatureStatus={conventionSignatureStatus} />}
            </div>
          )}
          {conventionSignatureStatus?.status !== "signed" && (
            <SignedConventionFiles trainingId={trainingId} signedConventionUrls={signedConventionUrls} setSignedConventionUrls={setSignedConventionUrls} onUpdate={onUpdate} />
          )}
        </div>
      )}
      {formatFormation === "intra" ? (
        <p className="text-xs text-muted-foreground">Génère une convention de formation pour l&apos;ensemble des participants (intra-entreprise)</p>
      ) : (
        <p className="text-xs text-muted-foreground">Pour les formations inter-entreprises et e-learning, la convention se génère par participant (via l&apos;icône convention dans la liste des participants)</p>
      )}
    </div>
  );
};

export default ConventionSection;
