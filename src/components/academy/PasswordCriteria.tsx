import LessonStatusIcon from "@/components/lms/LessonStatusIcon";
import { validatePassword, type PasswordValidation } from "@/lib/passwordValidation";

/** Critères affichés et cochés pendant la saisie. La minuscule reste exigée par validatePassword, sans critère affiché. */
const PASSWORD_CRITERIA: { key: keyof PasswordValidation; label: string }[] = [
  { key: "hasMinLength", label: "8 caractères" },
  { key: "hasUppercase", label: "une majuscule" },
  { key: "hasNumber", label: "un chiffre" },
  { key: "hasSpecialChar", label: "un symbole (! ? @ #…)" },
];

export default function PasswordCriteria({ id, password }: { id: string; password: string }) {
  const check = validatePassword(password);
  return (
    <ul id={id} className="academy-signup-criteria" aria-label="Critères du mot de passe">
      {PASSWORD_CRITERIA.map(({ key, label }) => (
        <li key={key} data-met={check[key]}>
          <LessonStatusIcon completed={check[key]} />
          <span>{label}</span>
          <span className="sr-only">{check[key] ? " : rempli" : " : à remplir"}</span>
        </li>
      ))}
    </ul>
  );
}
