export const DOSSIER_FEE_WITH_SUBROGATION = 350;
export const DOSSIER_FEE_WITHOUT_SUBROGATION = 150;
export const REMISE_FRAIS_ADMIN = 150;

export function computeDevisTotals(params: {
  prixUnitaire: number;
  nbParticipants: number;
  variant: "sans" | "avec";
  offrirFraisAdmin?: boolean;
  remiseFraisAdmin?: number | null;
}) {
  const prixFormation = params.prixUnitaire * params.nbParticipants;
  const baseFrais = params.variant === "avec" ? DOSSIER_FEE_WITH_SUBROGATION : DOSSIER_FEE_WITHOUT_SUBROGATION;
  const requested = typeof params.remiseFraisAdmin === "number" && Number.isFinite(params.remiseFraisAdmin)
    ? Math.max(0, params.remiseFraisAdmin)
    : (params.offrirFraisAdmin ? REMISE_FRAIS_ADMIN : 0);
  const remise = Math.min(prixFormation + baseFrais, requested);
  const frais = Math.max(0, baseFrais - remise);
  const totalHT = prixFormation + baseFrais - remise;
  return { prixFormation, baseFrais, remise, frais, totalHT, totalTTC: totalHT };
}

/**
 * Frais de dossier : 150€ sans subrogation, 350€ avec.
 * `remise` accepte un montant (nouveau champ éditable) ou un booléen (anciens devis = 150€).
 * La remise est plafonnée au montant des frais.
 */
export function getDossierFee(remise: boolean | number | null | undefined, subrogation: boolean): number {
  const base = subrogation ? DOSSIER_FEE_WITH_SUBROGATION : DOSSIER_FEE_WITHOUT_SUBROGATION;
  const amount = typeof remise === "number" && Number.isFinite(remise)
    ? Math.max(0, remise)
    : (remise ? REMISE_FRAIS_ADMIN : 0);
  return Math.max(0, base - Math.min(base, amount));
}
