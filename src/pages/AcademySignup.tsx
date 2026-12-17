import { formatAnnouncedDuration } from "@/lib/lmsCourseMeta";
import { FormEvent, useEffect, useMemo, useRef, useState } from "react";
import { passwordProblem } from "@/lib/authFormMessages";
import PasswordCriteria from "@/components/academy/PasswordCriteria";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Eye, EyeOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useNewsletterConsent } from "@/hooks/useAcademyNewsletter";
import { ACADEMY_NEWSLETTER_CONSENT_TEXT } from "@/lib/academyNewsletter";
import { Spinner } from "@/components/ui/spinner";
import SupertiltLogo from "@/components/SupertiltLogo";
import { useAcademyAccount } from "@/hooks/useAcademyAccount";
import { useAcademyAuth } from "@/hooks/useAcademyAuth";
import { useAcademyCatalog } from "@/hooks/useAcademyCatalog";
import { useAcademyCourseOutline } from "@/hooks/useAcademyCourseOutline";
import AcademyCourseOutline from "@/components/academy/AcademyCourseOutline";
import { useAcademyEnrollment } from "@/hooks/useAcademyEnrollment";
import { useEdgeFunction } from "@/hooks/useEdgeFunction";
import { useSession } from "@/hooks/useSession";
import { useToast } from "@/hooks/use-toast";
import { toastError } from "@/lib/toastError";
import { academyCharte } from "@/lib/academyCharte";
import { sanitizeRedirect } from "@/lib/authRouting";
import { academyCourseHomePath, readAcademyCourseId, withAcademyCourse } from "@/lib/academyCourseLink";
import { AcademyAccountExistsError, AcademyAccountValidationError, hasExistingAcademyEnrollment, isEnrolledInAcademyCourse } from "@/services/academyAccount";

const EMAIL_SHAPE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Ce qui empêche l'envoi du formulaire, en phrases ; tableau vide si tout est prêt. */
function missingSignupParts(input: { firstName: string; lastName: string; email: string; password: string }): string[] {
  const fields = [
    !input.firstName.trim() && "votre prénom",
    !input.lastName.trim() && "votre nom",
    !input.email.trim() && "votre adresse e-mail",
    !input.password && "un mot de passe",
  ].filter(Boolean) as string[];
  const messages = fields.length ? [`Il manque : ${fields.join(", ")}.`] : [];
  if (input.email.trim() && !EMAIL_SHAPE.test(input.email.trim())) messages.push("Vérifiez votre adresse e-mail.");
  const weak = input.password ? passwordProblem(input.password) : null;
  if (weak) messages.push(weak);
  return messages;
}

/**
 * Création de compte Academy. Avec ?course=<id> (lien « Commencer la
 * formation » du site), l'apprenant est inscrit directement à la formation
 * juste après la création du compte et arrive sur l'accueil du cours, sans
 * passer par l'écran de choix. Une personne déjà connectée (ou qui vient de
 * se connecter depuis ce lien) est inscrite de la même façon puis arrive
 * directement sur la page du cours. Sans paramètre, ou si l'inscription directe
 * échoue (formation non gratuite ou non publiée), l'écran
 * /academy/choisir-mes-formations prend le relais. ?course= n'est jamais
 * une condition d'accès : seules les formations gratuites publiées sont
 * inscriptibles (contrôle côté serveur dans enroll-academy-courses).
 */
export default function AcademySignup() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const courseId = readAcademyCourseId(searchParams.get("course")) ?? "";
  const redirect = sanitizeRedirect(searchParams.get("next"));
  const consentReturn = redirect?.split("?")[0] === "/.lovable/oauth/consent" ? redirect : null;
  const { data, isLoading } = useAcademyCatalog();
  const preselectedCourse = useMemo(() => data?.courses.find((item) => item.id === courseId), [courseId, data?.courses]);
  // Sommaire public : seulement pour un cours présélectionné, publié et gratuit (recontrôlé côté serveur).
  const { data: outline } = useAcademyCourseOutline(preselectedCourse?.access_type === "gratuit" ? preselectedCourse.id : undefined);
  const createAccount = useAcademyAccount();
  const enroll = useAcademyEnrollment();
  const newsletter = useNewsletterConsent();
  // Case newsletter : seulement pour un cours gratuit relié à une liste, jamais cochée d'avance.
  const newsletterOffered = preselectedCourse?.access_type === "gratuit" && preselectedCourse.brevo_list_id != null;
  const [newsletterOptIn, setNewsletterOptIn] = useState(false);
  const { refresh } = useSession();
  const { loading: authLoading, user, signIn } = useAcademyAuth();
  const { toast } = useToast();
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  // Adresse déjà connue (ancien apprenant) : écran « Bon retour » et envoi du lien de mot de passe.
  const [returningEmail, setReturningEmail] = useState<string | null>(null);
  const [resetStatus, setResetStatus] = useState<"sending" | "sent" | "error">("sending");
  const resetRequested = useRef(new Set<string>());
  const { invoke: sendPasswordReset } = useEdgeFunction("send-password-reset", { silentOnError: true });
  const [missing, setMissing] = useState<string[]>([]);
  const [validationError, setValidationError] = useState<AcademyAccountValidationError | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [openingCourse, setOpeningCourse] = useState(false);

  // Pendant la création de compte, la connexion fait apparaitre l'utilisateur :
  // la redirection automatique ne doit pas court-circuiter le choix des
  // formations, sinon la garde voit un compte encore sans acces.
  const signingUp = useRef(false);

  const openingStarted = useRef(false);
  const enrollInCourse = enroll.mutateAsync;

  useEffect(() => {
    if (!user || authLoading || signingUp.current) return;
    if (consentReturn || !courseId) { navigate(consentReturn ?? "/espace-apprenant"); return; }
    // Compte déjà connecté arrivant par un lien de formation : inscription
    // directe (mêmes contrôles serveur que la création de compte), puis
    // ouverture du cours.
    if (openingStarted.current) return;
    openingStarted.current = true;
    setOpeningCourse(true);
    void (async () => {
      try {
        const alreadyEnrolled = await isEnrolledInAcademyCourse(courseId).catch(() => false);
        if (!alreadyEnrolled) {
          await enrollInCourse([courseId]);
          await refresh();
        }
        navigate(academyCourseHomePath(courseId), { replace: true });
      } catch (enrollError) {
        console.warn("[AcademySignup] Inscription directe impossible, repli sur l'écran de choix", enrollError);
        navigate(withAcademyCourse("/academy/choisir-mes-formations", courseId), { replace: true });
      }
    })();
  }, [authLoading, navigate, user, consentReturn, courseId, enrollInCourse, refresh]);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (signingUp.current) return;
    const blockers = missingSignupParts({ firstName, lastName, email, password });
    setMissing(blockers);
    if (blockers.length) return;
    const normalizedEmail = email.trim().toLowerCase();
    signingUp.current = true;
    setSubmitting(true);
    setValidationError(null);
    try {
      await createAccount.mutateAsync({ firstName: firstName.trim(), lastName: lastName.trim(), email: normalizedEmail, password });
      await signIn(normalizedEmail, password);
      await refresh();
      if (consentReturn) { navigate(consentReturn); return; }
      if (courseId) {
        try {
          await enroll.mutateAsync([courseId]);
          // Le niveau d'accès est mis en cache dans la session : sans cette
          // relecture, le compte tout juste inscrit reste "none" et la garde
          // l'enverrait sur "Compte sans accès".
          await refresh();
          // Réponse à la case, envoyée sans attendre : elle ne conditionne ni ne retarde l'accès au cours.
          if (newsletterOffered) newsletter.mutate({ courseId, granted: newsletterOptIn, origin: "signup_form" });
          navigate(academyCourseHomePath(courseId));
          return;
        } catch (enrollError) {
          // Formation non inscriptible directement : l'écran de choix
          // reprend la présélection, rien n'est perdu.
          console.warn("[AcademySignup] Inscription directe impossible, repli sur l'écran de choix", enrollError);
        }
      }
      if (await hasExistingAcademyEnrollment()) {
        navigate("/espace-apprenant");
        return;
      }
      navigate(withAcademyCourse("/academy/choisir-mes-formations", courseId));
    } catch (error) {
      signingUp.current = false;
      if (error instanceof AcademyAccountValidationError) {
        setValidationError(error);
        return;
      }
      if (error instanceof AcademyAccountExistsError) {
        setPassword("");
        setReturningEmail(normalizedEmail);
        // Une seule demande par adresse et par affichage ; le quota horaire reste tenu côté serveur.
        if (!resetRequested.current.has(normalizedEmail)) {
          resetRequested.current.add(normalizedEmail);
          setResetStatus("sending");
          const sent = await sendPasswordReset(courseId ? { email: normalizedEmail, course: courseId } : { email: normalizedEmail });
          setResetStatus(sent ? "sent" : "error");
        }
        return;
      }
      toastError(toast, error instanceof Error ? error.message : "Réessayez dans quelques instants.", { cause: error });
    } finally {
      setSubmitting(false);
    }
  };

  if (isLoading || authLoading || openingCourse) return <div className="lms-learner academy-signup flex items-center justify-center"><Spinner size="lg" /></div>;

  const duration = preselectedCourse?.estimated_duration_minutes;
  const durationLabel = formatAnnouncedDuration(duration);
  const eyebrow = durationLabel ? `Formation gratuite · Durée : ${durationLabel}` : "Formation gratuite";
  const promise = preselectedCourse?.public_tagline?.trim()
    || (courseId ? "Créez votre compte et commencez tout de suite." : "Créez votre compte gratuitement, vous choisirez vos formations juste après.");
  const clearMissing = () => { if (missing.length) setMissing([]); };
  const passwordRefused = validationError?.code === "weak_password";
  const emailRefused = validationError?.code === "invalid_email";

  return (
    <div className="lms-learner academy-signup">
      <header className="academy-header academy-signup-header">
        <Link to="/" className="academy-brand" aria-label="SuperTilt Academy">
          <SupertiltLogo className="h-8 sm:h-9" />
          <span>Academy</span>
        </Link>
        <Link to={withAcademyCourse("/connexion", courseId)} className="academy-signup-login">J’ai déjà un compte</Link>
      </header>
      <main className="academy-signup-content">
        <section className="academy-signup-panel">
          <p className="academy-eyebrow">{eyebrow}</p>
          <h1 className="academy-signup-title">{preselectedCourse?.title ?? "Créez votre compte gratuit"}</h1>
          <p className="academy-signup-promise">{promise}</p>
        </section>

        {returningEmail ? (
          <section className="academy-signup-panel" aria-live="polite">
            <h2>Bon retour parmi nous</h2>
            <p className="mt-3">
              Vous avez déjà suivi une formation SuperTilt avec <strong>{returningEmail}</strong>. Nous venons de vous envoyer un lien pour choisir votre mot de passe : il vous ramène directement dans {preselectedCourse?.title ?? "votre espace apprenant"}.
            </p>
            {resetStatus === "sent" && <p role="status" className="academy-signup-notice mt-5">E-mail envoyé. Pensez à regarder vos indésirables.</p>}
            {resetStatus === "error" && (
              <p role="alert" className="mt-5 text-[15px] text-destructive">
                L’envoi n’a pas abouti. <Link className="font-bold underline underline-offset-[3px]" to={withAcademyCourse(`/connexion/mot-de-passe-oublie?email=${encodeURIComponent(returningEmail)}`, courseId)}>Demander le lien à nouveau</Link>
              </p>
            )}
            <p className="mt-6 text-[15px]">
              Vous connaissez votre mot de passe ?{" "}
              <Link className="font-bold underline underline-offset-[3px]" to={withAcademyCourse(`/connexion?email=${encodeURIComponent(returningEmail)}`, courseId)}>Se connecter</Link>
            </p>
          </section>
        ) : (
          <section className="academy-signup-panel">
            <h2>Créez votre accès, vous commencez juste après</h2>
            <form onSubmit={handleSubmit} noValidate className="mt-5 space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="academy-first-name">Prénom</Label>
                  <Input id="academy-first-name" className="academy-signup-field" autoComplete="given-name" value={firstName} onChange={(event) => { setFirstName(event.target.value); clearMissing(); }} required />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="academy-last-name">Nom</Label>
                  <Input id="academy-last-name" className="academy-signup-field" autoComplete="family-name" value={lastName} onChange={(event) => { setLastName(event.target.value); clearMissing(); }} required />
                </div>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="academy-email">Adresse e-mail</Label>
                <Input id="academy-email" type="email" className="academy-signup-field" autoComplete="email" value={email}
                  onChange={(event) => { setEmail(event.target.value); clearMissing(); if (emailRefused) setValidationError(null); }}
                  aria-invalid={emailRefused} aria-describedby={emailRefused ? "academy-email-error" : undefined} required />
                {emailRefused && <p id="academy-email-error" role="alert" className="text-sm text-destructive">{validationError.message}</p>}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="academy-password">Mot de passe</Label>
                <div className="relative">
                  <Input id="academy-password" type={showPassword ? "text" : "password"} className="academy-signup-field pr-11" autoComplete="new-password" value={password}
                    onChange={(event) => { setPassword(event.target.value); clearMissing(); if (passwordRefused) setValidationError(null); }}
                    aria-invalid={passwordRefused} aria-describedby={passwordRefused ? "academy-password-criteria academy-password-error" : "academy-password-criteria"} required />
                  <Button type="button" variant="ghost" size="icon" aria-label={showPassword ? "Masquer le mot de passe" : "Afficher le mot de passe"} onClick={() => setShowPassword((value) => !value)} className="absolute right-1 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground">{showPassword ? <EyeOff /> : <Eye />}</Button>
                </div>
                <PasswordCriteria id="academy-password-criteria" password={password} />
                {passwordRefused && <p id="academy-password-error" role="alert" className="text-sm text-destructive">Ce mot de passe a été refusé : il est trop courant ou figure dans une fuite de données connue. Choisissez-en un autre.</p>}
              </div>
              {newsletterOffered && (
                <div className="academy-signup-optin">
                  <input id="academy-newsletter" type="checkbox" checked={newsletterOptIn} onChange={(event) => setNewsletterOptIn(event.target.checked)} />
                  <label htmlFor="academy-newsletter">{ACADEMY_NEWSLETTER_CONSENT_TEXT}</label>
                </div>
              )}
              <Button type="submit" className="academy-primary academy-signup-submit" disabled={submitting}>
                {submitting ? <Spinner /> : preselectedCourse
                  ? <>Commencer la formation <img src={academyCharte.fleche} alt="" width={26} height={18} className="academy-charte-arrow" /></>
                  : "Créer mon compte"}
              </Button>
              {missing.length > 0 && <div role="alert" className="text-sm text-destructive">{missing.map((line) => <p key={line}>{line}</p>)}</div>}
              <p className="academy-meta text-center">Vous vous reconnecterez avec cet e-mail et ce mot de passe.</p>
            </form>
          </section>
        )}
        {!returningEmail && preselectedCourse && outline && (
          <AcademyCourseOutline outline={outline} durationMinutes={preselectedCourse.estimated_duration_minutes} />
        )}
      </main>
    </div>
  );
}
