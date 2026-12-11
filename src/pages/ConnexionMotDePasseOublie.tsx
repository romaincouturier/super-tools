import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { AuthCard, AuthError, AuthLead, AuthShell, AuthSupportLine, AuthTitle } from "@/components/auth/AuthShell";
import { AuthField, AuthButton } from "@/components/auth/AuthField";
import { useEdgeFunction } from "@/hooks/useEdgeFunction";
import { readAcademyCourseId, withAcademyCourse } from "@/lib/academyCourseLink";
import { emailProblem } from "@/lib/authFormMessages";
import { normalizeEmail } from "@/lib/stringUtils";

export default function ConnexionMotDePasseOublie() {
  const [searchParams] = useSearchParams();
  const [email, setEmail] = useState(() => normalizeEmail(searchParams.get("email")) ?? "");
  // Formation gratuite demandée avant la connexion : elle suit le lien envoyé.
  const courseId = readAcademyCourseId(searchParams.get("course"));
  const [sent, setSent] = useState(false);
  const [missing, setMissing] = useState<string | null>(null);
  const { loading, invoke } = useEdgeFunction("send-password-reset", {
    errorMessage: "Envoi impossible pour le moment.",
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    // Lecture du formulaire : un remplissage automatique peut ne pas déclencher onChange.
    const fields = new FormData(e.currentTarget as HTMLFormElement);
    const normalized = String(fields.get("email") ?? "").trim().toLowerCase();
    const problem = emailProblem(normalized);
    setMissing(problem);
    if (problem || loading) return;
    // Message identique que l'adresse existe ou non (RG-07) : on affiche la
    // confirmation quelle que soit la réponse.
    await invoke(courseId ? { email: normalized, course: courseId } : { email: normalized });
    setSent(true);
  };

  return (
    <AuthShell link={{ to: withAcademyCourse("/connexion", courseId), label: "Se connecter" }}>
      <AuthCard>
        <AuthTitle>Mot de passe oublié</AuthTitle>
        <AuthLead>
          Indiquez l'adresse e-mail utilisée pour votre compte. Nous vous enverrons un lien
          pour définir un nouveau mot de passe.
        </AuthLead>

        <form onSubmit={handleSubmit} noValidate className="academy-auth-form">
          <AuthField
            id="forgot-email"
            label="Adresse e-mail"
            type="email"
            value={email}
            onChange={(value) => { setEmail(value); setMissing(null); }}
            autoComplete="email"
            autoFocus
            required
          />
          <AuthButton busy={loading}>Envoyer le lien de réinitialisation</AuthButton>
          <AuthError>{missing}</AuthError>
        </form>

        {sent && (
          <p role="status" className="academy-signup-notice mt-5">
            Si un compte existe pour cette adresse, un e-mail vient d'être envoyé.
            Le lien est valable 24 heures.
          </p>
        )}

        <p className="academy-meta mt-5">
          Le lien ne sert qu'une fois. Pas d'e-mail reçu ? Pensez à vérifier vos courriers indésirables.
        </p>
        <AuthSupportLine />
      </AuthCard>
    </AuthShell>
  );
}
