import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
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
    <AuthShell>
      <AuthCard>
        <AuthTitle>Mot de passe oublié</AuthTitle>
        <AuthLead>
          Nous vous envoyons un lien pour choisir un nouveau mot de passe. Il est valable 24 heures.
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
          <AuthButton busy={loading}>Recevoir le lien</AuthButton>
          <AuthError>{missing}</AuthError>
        </form>

        {sent && (
          <p role="status" className="academy-signup-notice mt-5">
            E-mail envoyé. Pensez à regarder vos indésirables.
          </p>
        )}

        <p className="academy-auth-alt">
          <Link to={withAcademyCourse("/connexion", courseId)} className="academy-auth-link">Revenir à la connexion</Link>
        </p>
        <AuthSupportLine />
      </AuthCard>
    </AuthShell>
  );
}
