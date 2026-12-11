import { useState } from "react";
import { AuthCard, AuthError, AuthLead, AuthSupportLine, AuthTitle } from "@/components/auth/AuthShell";
import { AuthField, AuthButton } from "@/components/auth/AuthField";
import PasswordCriteria from "@/components/academy/PasswordCriteria";
import { passwordProblem } from "@/lib/authFormMessages";
import { validatePassword } from "@/lib/passwordValidation";
import { useAuthActions } from "@/hooks/useAuthActions";

/**
 * Création du mot de passe, étape obligatoire avant d'entrer dans l'espace.
 *
 * Un accès durable sans mot de passe n'existe plus : cet écran est le dernier
 * pas et n'offre aucune sortie. Panneau unique, au gabarit des autres écrans
 * de connexion.
 */
export function PasswordCreationCard({ onDone }: { onDone: () => void }) {
  const [password, setPassword] = useState("");
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const { updatePassword, markPasswordChanged } = useAuthActions();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    if (!validatePassword(password).isValid) {
      setErrorMsg(password ? passwordProblem(password) : "Choisissez un mot de passe.");
      return;
    }
    setSaving(true);
    setErrorMsg(null);
    const failure = await updatePassword(password);
    if (failure) {
      setErrorMsg(failure);
      setSaving(false);
      return;
    }
    await markPasswordChanged();
    onDone();
  };

  return (
    <AuthCard>
      <AuthTitle>Dernière étape : votre mot de passe</AuthTitle>
      <AuthLead>
        Choisissez le mot de passe qui protégera votre espace apprenant. Vous vous connecterez
        ensuite directement, sans passer par votre boîte mail.
      </AuthLead>

      <form onSubmit={handleSubmit} noValidate className="academy-auth-form">
        <div className="space-y-1.5">
          <AuthField
            id="creation-password"
            label="Mot de passe"
            type="password"
            value={password}
            onChange={(value) => { setPassword(value); setErrorMsg(null); }}
            autoComplete="new-password"
            describedBy="creation-password-criteria"
            autoFocus
            required
          />
          <PasswordCriteria id="creation-password-criteria" password={password} />
        </div>
        <AuthButton busy={saving}>Enregistrer et accéder à mon espace</AuthButton>
        <AuthError>{errorMsg}</AuthError>
      </form>

      <AuthSupportLine />
    </AuthCard>
  );
}
