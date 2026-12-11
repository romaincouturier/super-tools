import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { AuthCard, AuthError, AuthLead, AuthLoading, AuthShell, AuthSupportLine, AuthTitle } from "@/components/auth/AuthShell";
import { AuthField, AuthButton } from "@/components/auth/AuthField";
import PasswordCriteria from "@/components/academy/PasswordCriteria";
import { passwordProblem } from "@/lib/authFormMessages";
import { Spinner } from "@/components/ui/spinner";
import { validatePassword } from "@/lib/passwordValidation";
import { useAuthActions, usePasswordRecoverySession } from "@/hooks/useAuthActions";
import { useSession } from "@/hooks/useSession";
import { resolvePostLoginPath, REDIRECT_PARAM } from "@/lib/authRouting";
import { academyCourseEntryPath, readAcademyCourseId, withAcademyCourse } from "@/lib/academyCourseLink";
import { usePasswordIdentity } from "@/hooks/usePasswordIdentity";
import { passwordIdentitySchema } from "@/services/passwordIdentity";
import { reportHandledError } from "@/lib/sentry";

export default function ConnexionReinitialisation() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { isStaff, refresh } = useSession();
  const courseId = readAcademyCourseId(searchParams.get("course"));
  const { stage, confirmRecovery, canResend, requestNewLink } = usePasswordRecoverySession();
  const [resend, setResend] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const { updatePassword, markPasswordChanged } = useAuthActions();
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  // Ce qui manque au formulaire, affiché sous le bouton au clic.
  const [missing, setMissing] = useState<string[]>([]);
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const identity = usePasswordIdentity(stage === "ready");

  useEffect(() => {
    if (!identity.data) return;
    setFirstName(identity.data.firstName);
    setLastName(identity.data.lastName);
  }, [identity.data]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (stage !== "ready" || identity.isPending || identity.isError || submitting) return;
    const fields = [
      !firstName.trim() && "votre prénom",
      !lastName.trim() && "votre nom",
      !password && "un mot de passe",
    ].filter(Boolean) as string[];
    const blockers = fields.length ? [`Il manque : ${fields.join(", ")}.`] : [];
    const names = passwordIdentitySchema.safeParse({ firstName, lastName });
    if (!names.success && firstName.trim() && lastName.trim()) blockers.push(names.error.issues[0].message);
    const weak = password ? passwordProblem(password) : null;
    if (weak) blockers.push(weak);
    setMissing(blockers);
    if (blockers.length || !validatePassword(password).isValid) return;
    setSubmitting(true);
    setErrorMsg(null);

    try {
      await identity.saveIdentity({ firstName, lastName });
    } catch (error) {
      reportHandledError(error);
      setErrorMsg("Votre prénom et votre nom n’ont pas été enregistrés. Réessayez.");
      setSubmitting(false);
      return;
    }

    const failure = await updatePassword(password);
    if (failure) {
      setErrorMsg(failure);
      setSubmitting(false);
      return;
    }
    // Ce parcours est accessible directement par URL, sans passer par la
    // résolution d'identité : un apprenant qui n'avait encore aucun mot de
    // passe peut y arriver. Sans cet appel, password_set resterait à faux et
    // la prochaine connexion le renverrait vers un lien au lieu du mot de
    // passe qu'il vient de définir (W8, point 6 : un seul mécanisme).
    await markPasswordChanged();
    await refresh();
    // Lien demandé depuis une inscription à une formation gratuite : la page
    // d'inscription Academy inscrit la personne puis ouvre le cours.
    navigate(
      courseId
        ? academyCourseEntryPath(courseId)
        : resolvePostLoginPath({ isStaff, mustChangePassword: false, next: searchParams.get(REDIRECT_PARAM) }),
      { replace: true },
    );
  };

  if (stage === "checking") return <AuthLoading />;

  const loginLink = { to: withAcademyCourse("/connexion", courseId), label: "Se connecter" };
  const clearMissing = () => { if (missing.length) setMissing([]); };

  if (stage === "invalid") {
    return (
      <AuthShell link={loginLink}>
        <AuthCard>
          <AuthTitle>Ce lien a expiré</AuthTitle>
          <AuthLead>
            Ce lien n'est plus valable : il a expiré ou a déjà servi.
            {canResend
              ? " Recevez un nouveau lien à votre adresse e-mail, valable 24 heures."
              : " Demandez-en un nouveau, nous vous l'envoyons tout de suite."}
          </AuthLead>
          {resend === "sent" ? (
            <p className="academy-signup-notice" role="status">
              Un nouveau lien vient de vous être envoyé par e-mail. Il est valable 24 heures.
            </p>
          ) : (
            <div className="academy-auth-form">
              <AuthButton type="button" busy={resend === "sending"} onClick={async () => {
                if (!canResend) { navigate(withAcademyCourse("/connexion/mot-de-passe-oublie", courseId)); return; }
                setResend("sending");
                setResend((await requestNewLink()) ? "sent" : "error");
              }}>
                Recevoir un nouveau lien
              </AuthButton>
              <AuthError>{resend === "error" ? "L'envoi a échoué. Réessayez dans quelques minutes." : null}</AuthError>
            </div>
          )}
          <p className="academy-meta mt-5">
            Un lien qui ne sert qu'une fois protège votre compte si votre messagerie est consultée par quelqu'un d'autre.
          </p>
          <AuthSupportLine />
        </AuthCard>
      </AuthShell>
    );
  }

  return (
    <AuthShell link={loginLink}>
      <AuthCard>
        <AuthTitle>Nouveau mot de passe</AuthTitle>
        <AuthLead>Choisissez un nouveau mot de passe pour sécuriser votre compte.</AuthLead>

        {stage === "confirm" ? (
          <AuthButton type="button" busy={submitting} onClick={async () => {
            setSubmitting(true);
            await confirmRecovery();
            setSubmitting(false);
          }}>
            Continuer
          </AuthButton>
        ) : identity.isPending ? <Spinner /> : identity.isError ? (
          <div className="academy-auth-form">
            <AuthError>Impossible de charger vos informations.</AuthError>
            <AuthButton type="button" onClick={() => { void identity.refetch(); }}>Réessayer</AuthButton>
          </div>
        ) : (
          <form onSubmit={handleSubmit} noValidate className="academy-auth-form">
            <div className="grid grid-cols-2 gap-3">
              <AuthField id="first-name" label="Prénom (obligatoire)" value={firstName}
                onChange={(value) => { setFirstName(value); clearMissing(); }} autoComplete="given-name" required autoFocus />
              <AuthField id="last-name" label="Nom (obligatoire)" value={lastName}
                onChange={(value) => { setLastName(value); clearMissing(); }} autoComplete="family-name" required />
            </div>
            <div className="space-y-1.5">
              <AuthField
                id="new-password"
                label="Nouveau mot de passe"
                type="password"
                value={password}
                onChange={(value) => { setPassword(value); clearMissing(); }}
                autoComplete="new-password"
                describedBy="new-password-criteria"
                required
              />
              <PasswordCriteria id="new-password-criteria" password={password} />
            </div>
            <AuthButton busy={submitting}>Enregistrer mon nouveau mot de passe</AuthButton>
            <AuthError>
              {missing.length > 0 ? missing.map((line) => <p key={line}>{line}</p>) : errorMsg}
            </AuthError>
          </form>
        )}

        <p className="academy-meta mt-5">
          Utilisez un mot de passe que vous n'utilisez pas ailleurs. Une fois enregistré, vous arrivez directement dans votre espace.
        </p>
        <AuthSupportLine />
      </AuthCard>
    </AuthShell>
  );
}
