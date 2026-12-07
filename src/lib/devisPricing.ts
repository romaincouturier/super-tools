import { REMISE_FRAIS_ADMIN } from "../../supabase/functions/_shared/dossier-fee";
export { computeDevisTotals, DOSSIER_FEE_WITH_SUBROGATION, DOSSIER_FEE_WITHOUT_SUBROGATION, REMISE_FRAIS_ADMIN } from "../../supabase/functions/_shared/dossier-fee";

export interface DevisTotals {
  prixFormation: number;
  baseFrais: number;
  remise: number;
  frais: number;
  totalHT: number;
  totalTTC: number;
}

/** Montant de remise effectif : champ montant si fourni, sinon ancien booléen (= 150€). */
export function resolveRemiseFraisAdmin(params: {
  remiseFraisAdmin?: number | null;
  offrirFraisAdmin?: boolean;
}): number {
  const { remiseFraisAdmin, offrirFraisAdmin } = params;
  if (typeof remiseFraisAdmin === "number" && Number.isFinite(remiseFraisAdmin)) {
    return Math.max(0, remiseFraisAdmin);
  }
  return offrirFraisAdmin ? REMISE_FRAIS_ADMIN : 0;
}
