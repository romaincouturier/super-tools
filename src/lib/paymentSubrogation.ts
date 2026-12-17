export { isConventionSubrogationOutdated, participantPaymentSubrogation } from "../../supabase/functions/_shared/payment-subrogation";

export const PAYMENT_SUBROGATION_HELP = "L'OPCO règle SuperTilt directement";
export const CONVENTION_OUTDATED_MESSAGE =
  "La subrogation de paiement a changé depuis la génération de la convention : elle n'est plus à jour et doit être régénérée. Rien n'est renvoyé automatiquement.";
