import { validatePassword } from "@/lib/passwordValidation";

const EMAIL_SHAPE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Message affiché sous le bouton quand l'adresse manque ou est mal formée ; null si elle est utilisable. */
export function emailProblem(value: string): string | null {
  const email = value.trim();
  if (!email) return "Indiquez votre adresse e-mail.";
  return EMAIL_SHAPE.test(email) ? null : "Vérifiez votre adresse e-mail.";
}

/** Ce qui manque au mot de passe, en une phrase ; null s'il respecte toutes les règles. */
export function passwordProblem(password: string): string | null {
  const check = validatePassword(password);
  const missing = [
    !check.hasMinLength && "8 caractères",
    !check.hasUppercase && "une majuscule",
    !check.hasLowercase && "une minuscule",
    !check.hasNumber && "un chiffre",
    !check.hasSpecialChar && "un symbole (! ? @ #…)",
  ].filter(Boolean) as string[];
  return missing.length ? `Il manque à votre mot de passe : ${missing.join(", ")}.` : null;
}
