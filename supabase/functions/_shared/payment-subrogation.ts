/**
 * Subrogation de paiement d'une inscription : l'OPCO règle SuperTilt directement.
 * Un paiement en ligne n'en a jamais ; sans choix explicite, un devis SuperTools
 * « avec subrogation » la préremplit à oui.
 */
export function participantPaymentSubrogation(input: {
  paymentMode?: string | null;
  requested?: boolean | null;
  devisType?: string | null;
}): boolean {
  if (input.paymentMode === "online") return false;
  if (typeof input.requested === "boolean") return input.requested;
  return input.devisType === "avec_subrogation";
}

/** Une convention existe et a été générée avec une autre modalité que celle enregistrée. */
export function isConventionSubrogationOutdated(row: {
  convention_file_url?: string | null;
  payment_subrogation?: boolean | null;
  convention_subrogation?: boolean | null;
}): boolean {
  if (!row.convention_file_url) return false;
  // Les conventions antérieures à ce réglage ont toutes été générées sans subrogation.
  return !!row.payment_subrogation !== !!row.convention_subrogation;
}
