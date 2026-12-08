/**
 * Règle de mot de passe appliquée côté serveur. Miroir de
 * `src/lib/passwordValidation.ts` (parité vérifiée par password-policy.test.ts) :
 * le formulaire ne doit jamais accepter ce que le serveur refuse, ni l'inverse.
 */
export const WEAK_PASSWORD_MESSAGE =
  "Le mot de passe doit contenir au moins 8 caractères, avec une majuscule, une minuscule, un chiffre et un symbole, et ne pas être trop courant.";

export function isStrongPassword(password: unknown): password is string {
  return typeof password === "string" &&
    password.length >= 8 &&
    /[A-Z]/.test(password) &&
    /[a-z]/.test(password) &&
    /[0-9]/.test(password) &&
    /[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(password);
}

/** Corps du refus HTTP 400 : code stable pour le front, message pour un appel direct. */
export function weakPasswordBody() {
  return { error: "weak_password", message: WEAK_PASSWORD_MESSAGE };
}
