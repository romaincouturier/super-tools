import { useEffect, useRef, useState } from "react";
import { Link, Navigate, useNavigate, useSearchParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { AuthCard, AuthError, AuthLead, AuthLoading, AuthShell, AuthTitle } from "@/components/auth/AuthShell";
import { AuthArrow, AuthField, AuthButton } from "@/components/auth/AuthField";
import { emailProblem } from "@/lib/authFormMessages";
import LoginAttemptFeedback from "@/components/LoginAttemptFeedback";
import { useLoginAttempts } from "@/hooks/useLoginAttempts";
import { useAuthActions } from "@/hooks/useAuthActions";
import { useIdentityResolution } from "@/hooks/useIdentityResolution";
import { useSession } from "@/hooks/useSession";
import { resolvePostLoginPath, REDIRECT_PARAM } from "@/lib/authRouting";
import { academyCourseEntryPath, readAcademyCourseId, withAcademyCourse } from "@/lib/academyCourseLink";
import { normalizeEmail } from "@/lib/stringUtils";
import { useContactEmail } from "@/hooks/useContactEmail";

/**
 * Porte de connexion apprenant (W1 à W6, W9).
 * Identifiant d'abord : l'adresse décide de l'étape suivante. Si le service de
 * résolution ne répond pas, l'écran bascule en mode dégradé (chapitre 6.4).
 * Aucune étape n'ouvre de session sans mot de passe saisi : plus de lien
 * magique.
 */
type Step = "email" | "password" | "unknown" | "throttled" | "degraded";

export default function Connexion() {
  const contactEmail = useContactEmail();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const next = searchParams.get(REDIRECT_PARAM);
  // Lien d'inscription à une formation gratuite : après connexion, la page
  // d'inscription Academy inscrit la personne puis ouvre le cours.
  const courseId = readAcademyCourseId(searchParams.get("course"));
   const { status } = useSession();

  const [step, setStep] = useState<Step>("email");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  // Ce qui manque au formulaire, affiché sous le bouton au clic.
  const [missing, setMissing] = useState<string | null>(null);
  const [showAttemptFeedback, setShowAttemptFeedback] = useState(false);

  const { status: attempts, countdown, checkAttempt, logAttempt, formatTimeRemaining } = useLoginAttempts();
  const { signIn } = useAuthActions();
  const { resolve, resolving } = useIdentityResolution();

  const normalizedEmail = email.trim().toLowerCase();

  const resolveAndRoute = async (target: string) => {
    setErrorMsg(null);
    const state = await resolve(target);
    if (state === null) { setStep("degraded"); return; }
    if (state === "throttled") { setStep("throttled"); return; }
    if (state === "unknown") { setStep("unknown"); return; }
    setStep("password");
  };

  const handleEmailStep = async (e: React.FormEvent) => {
    e.preventDefault();
    const fields = new FormData(e.currentTarget as HTMLFormElement);
    const submittedEmail = String(fields.get("email") ?? "").trim().toLowerCase();
    const problem = emailProblem(submittedEmail);
    setMissing(problem);
    if (problem) return;
    setEmail(submittedEmail);
    await resolveAndRoute(submittedEmail);
  };

  // Lien reçu par email (Flux A, W12) : préremplit seulement l'adresse et
  // enchaîne sur la résolution d'identité habituelle. N'ouvre jamais de
  // session automatiquement — contrairement à l'ancien lien magique.
  const emailPrefillHandled = useRef(false);
  useEffect(() => {
    if (emailPrefillHandled.current) return;
    const prefill = normalizeEmail(searchParams.get("email"));
    if (!prefill || !prefill.includes("@")) return;
    emailPrefillHandled.current = true;
    setEmail(prefill);
    void resolveAndRoute(prefill);
  }, [searchParams]);

  const handlePasswordStep = async (e: React.FormEvent) => {
    e.preventDefault();
    const fields = new FormData(e.currentTarget as HTMLFormElement);
    const normalizedEmail = String(fields.get("email") ?? "").trim().toLowerCase();
    const password = String(fields.get("password") ?? "");
    const problem = emailProblem(normalizedEmail) ?? (password ? null : "Saisissez votre mot de passe.");
    setMissing(problem);
    // Blocage temporaire : le compte à rebours est déjà affiché, rien à envoyer.
    if (problem || submitting || attempts.isBlocked) return;
    setSubmitting(true);
    setErrorMsg(null);
    setShowAttemptFeedback(false);

    const allowed = await checkAttempt(normalizedEmail);
    if (!allowed) {
      setSubmitting(false);
      return;
    }

    const outcome = await signIn(normalizedEmail, password);
    if (!outcome.ok) {
      await logAttempt(normalizedEmail, false);
      setShowAttemptFeedback(true);
      setErrorMsg("Email ou mot de passe incorrect. Vous pouvez réessayer, ou réinitialiser votre mot de passe.");
      setSubmitting(false);
      return;
    }

    void logAttempt(normalizedEmail, true);
    navigate(
      courseId && !outcome.mustChangePassword
        ? academyCourseEntryPath(courseId)
        : resolvePostLoginPath({
            isStaff: outcome.isStaff,
            mustChangePassword: outcome.mustChangePassword,
            hasAccess: outcome.hasAccess,
            // La formation du lien survit au changement de mot de passe obligatoire.
            next: courseId ? academyCourseEntryPath(courseId) : next,
          }),
      { replace: true },
    );
  };

  const backToEmail = () => {
    setStep("email");
    setPassword("");
    setErrorMsg(null);
    setMissing(null);
    setShowAttemptFeedback(false);
  };

  if (status === "loading") return <AuthLoading />;

  if (status === "learner" || status === "staff") {
    return <Navigate to={courseId ? academyCourseEntryPath(courseId) : resolvePostLoginPath({ isStaff: false, mustChangePassword: false, next })} replace />;
  }

  const signupPath = next?.startsWith("/.lovable/oauth/consent?") ? `/academy/inscription?next=${encodeURIComponent(next)}` : withAcademyCourse("/academy/inscription", courseId);
  const forgotPath = withAcademyCourse("/connexion/mot-de-passe-oublie", courseId);
  // Première connexion après une formation : la demande de lien part avec
  // l'adresse déjà saisie. La page suivante répond la même chose à tout le monde.
  const createPasswordPath = normalizedEmail
    ? withAcademyCourse(`/connexion/mot-de-passe-oublie?email=${encodeURIComponent(normalizedEmail)}`, courseId)
    : forgotPath;
  const typeEmail = (value: string) => { setEmail(value); setMissing(null); };
  const typePassword = (value: string) => { setPassword(value); setMissing(null); };

  return (
    <AuthShell>
      <AuthCard>
        {step === "email" && (
          <>
            <AuthTitle>Se connecter</AuthTitle>
            <AuthLead>Indiquez l'adresse e-mail utilisée lors de votre inscription.</AuthLead>
            <form onSubmit={handleEmailStep} noValidate className="academy-auth-form">
              <EmailField value={email} onChange={typeEmail} autoFocus />
              <AuthButton busy={resolving}>Continuer</AuthButton>
              <AuthError>{missing}</AuthError>
            </form>
            <p className="academy-auth-alt">
              Pas encore de compte ? <Link to={signupPath} className="academy-auth-link">Créer un compte gratuit</Link>
            </p>
          </>
        )}

        {step === "password" && (
          <>
            <AuthTitle>Bon retour</AuthTitle>
            <AuthLead>
              Connexion avec <strong className="break-words">{email}</strong> ·{" "}
              <button type="button" onClick={backToEmail} className="academy-auth-link">modifier</button>
            </AuthLead>
            <form onSubmit={handlePasswordStep} noValidate className="academy-auth-form">
              {/* L'adresse reste dans le formulaire pour que les gestionnaires de
                  mots de passe enregistrent le couple (RG-20). */}
              <input type="email" name="email" value={email} readOnly autoComplete="username" tabIndex={-1} aria-hidden="true" className="sr-only" />
              <AuthField
                id="connexion-password"
                label="Mot de passe"
                type="password"
                value={password}
                onChange={typePassword}
                autoComplete="current-password"
                autoFocus
                required
              />

              <div className="academy-auth-row justify-end">
                <Link to={forgotPath} className="academy-auth-link">
                  Mot de passe oublié&nbsp;?
                </Link>
              </div>

              <LoginAttemptFeedback
                isBlocked={attempts.isBlocked}
                remainingAttempts={attempts.remainingAttempts}
                countdown={countdown}
                formatTimeRemaining={formatTimeRemaining}
                showRemaining={showAttemptFeedback}
              />

              <AuthButton busy={submitting}>Se connecter</AuthButton>
              <AuthError>{missing ?? (attempts.isBlocked ? null : errorMsg)}</AuthError>
            </form>
            <p className="academy-auth-alt">
              Première connexion ? <Link to={createPasswordPath} className="academy-auth-link">Créer mon mot de passe</Link>
            </p>
          </>
        )}

        {step === "unknown" && (
          <>
            <AuthTitle>Nous n'avons pas trouvé de compte</AuthTitle>
            <AuthLead>
              Aucun compte n'est associé à {normalizedEmail}. Si vous avez suivi une formation avec
              nous, essayez l'adresse utilisée lors de votre inscription, souvent votre adresse
              professionnelle. Sinon, créez un compte gratuit pour commencer.
            </AuthLead>
            <div className="academy-auth-form">
              <p className="academy-auth-alt">
                Vous êtes inscrit·e à une formation ?{" "}
                <Link to={createPasswordPath} className="academy-auth-link">Recevoir un lien pour créer mon mot de passe</Link>
              </p>
              <Button asChild className="academy-primary academy-signup-submit">
                <Link to={signupPath}>Créer un compte gratuitement <AuthArrow /></Link>
              </Button>
              <div className="academy-auth-row">
                <button type="button" onClick={backToEmail} className="academy-auth-quiet">
                  Essayer une autre adresse
                </button>
                <a
                  href={`mailto:${contactEmail}?subject=${encodeURIComponent("Accès à mon espace apprenant")}&body=${encodeURIComponent(`Bonjour,\n\nJe n'arrive pas à accéder à mon espace apprenant avec l'adresse ${normalizedEmail}.\n\nMerci de votre aide.`)}`}
                  className="academy-auth-quiet"
                >
                  Écrire au support
                </a>
              </div>
            </div>
          </>
        )}

        {step === "throttled" && (
          <>
            <AuthTitle>Trop de tentatives</AuthTitle>
            <AuthLead>
              Vous avez fait plusieurs demandes coup sur coup. Réessayez dans quelques minutes.
            </AuthLead>
            <AuthButton type="button" onClick={backToEmail}>Revenir à la connexion</AuthButton>
          </>
        )}

        {step === "degraded" && (
          <>
            <AuthTitle>Se connecter</AuthTitle>
            <AuthLead>
              Nous n'avons pas pu identifier votre compte pour l'instant. Saisissez votre adresse et
              votre mot de passe.
            </AuthLead>
            <form onSubmit={handlePasswordStep} noValidate className="academy-auth-form">
              <EmailField value={email} onChange={typeEmail} />
              <AuthField
                id="connexion-password-degraded"
                label="Mot de passe"
                type="password"
                value={password}
                onChange={typePassword}
                autoComplete="current-password"
                required
              />
              <div className="academy-auth-row justify-end">
                <Link to={forgotPath} className="academy-auth-link">
                  Mot de passe oublié&nbsp;?
                </Link>
              </div>
              <AuthButton busy={submitting}>Se connecter</AuthButton>
              <AuthError>{missing ?? errorMsg}</AuthError>
            </form>
            <p className="academy-auth-alt">
              Première connexion ? <Link to={createPasswordPath} className="academy-auth-link">Créer mon mot de passe</Link>
            </p>
          </>
        )}
      </AuthCard>
    </AuthShell>
  );
}

function EmailField({
  value, onChange, autoFocus,
}: { value: string; onChange: (v: string) => void; autoFocus?: boolean }) {
  return (
    <AuthField
      id="connexion-email"
      label="Adresse e-mail"
      type="email"
      value={value}
      onChange={onChange}
      autoComplete="email"
      autoFocus={autoFocus}
      required
    />
  );
}
