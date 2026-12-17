import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useDemoMode } from "@/contexts/DemoModeContext";
import { maskEmail, maskText } from "@/lib/demoMask";
import { PAYMENT_SUBROGATION_HELP } from "@/lib/paymentSubrogation";
import type { ConventionConfirmation } from "./useDocumentActions";

const euros = new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR" });

interface ConventionConfirmDialogProps {
  confirmation: ConventionConfirmation | null;
  onConfirm: () => void;
  onCancel: () => void;
}

/** Rappel du montant, de la subrogation et du destinataire avant de générer et d'envoyer la convention. */
const ConventionConfirmDialog = ({ confirmation, onConfirm, onCancel }: ConventionConfirmDialogProps) => {
  const { isDemoMode } = useDemoMode();
  if (!confirmation) return null;
  const { participant, preview } = confirmation;
  const recipient = participant.sponsor_email || null;
  const client = preview.clientName ? (isDemoMode ? maskText(preview.clientName) : preview.clientName) : null;
  return (
    <AlertDialog open onOpenChange={(open) => { if (!open) onCancel(); }}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{recipient ? "Générer et envoyer la convention ?" : "Générer la convention ?"}</AlertDialogTitle>
          <AlertDialogDescription asChild>
            <div className="space-y-3 text-sm text-muted-foreground">
              <p>Vérifiez ces informations avant de continuer.</p>
              <dl className="space-y-2 text-foreground">
                <div>
                  <dt className="text-xs text-muted-foreground">Montant</dt>
                  <dd className="font-medium">
                    {euros.format(preview.totalPriceHt)} HT
                    {preview.participantsCount > 1 && ` pour ${preview.participantsCount} participants`}
                    {client && ` (${client})`}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-muted-foreground">Paiement</dt>
                  <dd className="font-medium">
                    {preview.subrogation
                      ? `Avec subrogation de paiement (${PAYMENT_SUBROGATION_HELP})`
                      : "Sans subrogation de paiement"}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-muted-foreground">Destinataire</dt>
                  <dd className="font-medium">
                    {recipient
                      ? (isDemoMode ? maskEmail(recipient) : recipient)
                      : "Aucun commanditaire renseigné : la convention sera générée sans être envoyée."}
                  </dd>
                </div>
              </dl>
            </div>
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel onClick={onCancel}>Annuler</AlertDialogCancel>
          <AlertDialogAction onClick={onConfirm}>{recipient ? "Générer et envoyer" : "Générer"}</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};

export default ConventionConfirmDialog;
