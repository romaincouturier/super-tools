import { participantPaymentSubrogation } from "../_shared/payment-subrogation.ts";

export interface SubrogationParticipant {
  first_name?: string | null;
  last_name?: string | null;
  email?: string | null;
  payment_mode?: string | null;
  payment_subrogation?: boolean | null;
}

export type ConventionSubrogation =
  | { ok: true; subrogation: boolean }
  | { ok: false; error: string };

const displayName = (p: SubrogationParticipant) =>
  `${p.first_name || ""} ${p.last_name || ""}`.trim() || p.email || "Participant sans nom";

/**
 * Modalité de paiement de la convention, lue uniquement dans les données enregistrées :
 * la session pour une convention intra, les inscriptions pour une convention par entreprise.
 * Des inscriptions aux réglages différents ne peuvent pas partager une convention.
 */
export function resolveConventionSubrogation(
  scope: "session" | "participants",
  training: { payment_subrogation?: boolean | null },
  participants: SubrogationParticipant[],
): ConventionSubrogation {
  if (scope === "session") return { ok: true, subrogation: training.payment_subrogation === true };
  const isWith = (p: SubrogationParticipant) =>
    participantPaymentSubrogation({ paymentMode: p.payment_mode, requested: p.payment_subrogation === true });
  const withSub = participants.filter(isWith);
  const withoutSub = participants.filter((p) => !isWith(p));
  if (withSub.length > 0 && withoutSub.length > 0) {
    return {
      ok: false,
      error:
        "Convention non générée : les participants de cette entreprise n'ont pas le même réglage de subrogation de paiement. " +
        `Avec subrogation : ${withSub.map(displayName).join(", ")}. ` +
        `Sans subrogation : ${withoutSub.map(displayName).join(", ")}. ` +
        "Alignez leurs fiches, puis générez la convention.",
    };
  }
  return { ok: true, subrogation: withSub.length > 0 };
}
