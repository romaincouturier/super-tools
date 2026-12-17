/**
 * Consentement newsletter de l'Academy : texte exact affiché à côté de la
 * case (conservé tel quel comme preuve) et lecture du numéro de liste Brevo.
 * Module pur, partagé par le front et les edge functions.
 */
export const ACADEMY_NEWSLETTER_CONSENT_TEXT =
  "Je souhaite recevoir des conseils pour progresser et la newsletter de SuperTilt. Je peux me désinscrire à tout moment.";

/** Le texte accepté nomme-t-il la newsletter ? Sans cela, aucun ajout à la liste newsletter. */
export const consentCoversNewsletter = (text: string | null | undefined) => /newsletter/i.test(text ?? "");

export const NEWSLETTER_CONSENT_ORIGINS = ["signup_form", "course_home"] as const;
export type NewsletterConsentOrigin = (typeof NEWSLETTER_CONSENT_ORIGINS)[number];

/** Numéro de liste Brevo : entier strictement positif, sinon null (aucun envoi). */
export function parseBrevoListId(value: unknown): number | null {
  if (value === null || value === undefined) return null;
  const text = String(value).trim();
  if (!/^\d{1,9}$/.test(text)) return null;
  const id = Number(text);
  return id > 0 ? id : null;
}
