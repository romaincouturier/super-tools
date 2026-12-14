/**
 * Natures d'avis d'attribution : BOAMP « ATTRIBUTION », TED « can-* »
 * (contract award notice). Partagé par l'écran CRM et le MCP.
 */
export const AWARD_NATURES = ["ATTRIBUTION", "can-standard", "can-social", "can-modif", "can-desg", "can-tran"] as const;

export function isAwardNature(nature: string | null | undefined): boolean {
  if (!nature) return false;
  const value = nature.trim();
  // Tout type eForms « can-* » est un avis d'attribution, même hors de la liste connue.
  return (AWARD_NATURES as readonly string[]).includes(value) || /^can(-|$)/i.test(value);
}

/** Filtre PostgREST `not.in` sur la nature. */
export const AWARD_NATURES_FILTER = `(${AWARD_NATURES.join(",")})`;
