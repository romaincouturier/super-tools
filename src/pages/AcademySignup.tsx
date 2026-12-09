import { FormEvent, useEffect, useMemo, useRef, useState } from "react";
import { validatePassword } from "@/lib/passwordValidation";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { ArrowLeft, Eye, EyeOff, Gift, LockKeyhole } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Spinner } from "@/components/ui/spinner";
import SupertiltLogo from "@/components/SupertiltLogo";
import { useAcademyAccount } from "@/hooks/useAcademyAccount";
import { useAcademyAuth } from "@/hooks/useAcademyAuth";
import { useAcademyCatalog } from "@/hooks/useAcademyCatalog";
import { useAcademyEnrollment } from "@/hooks/useAcademyEnrollment";
import { useSession } from "@/hooks/useSession";
import { useToast } from "@/hooks/use-toast";
import { toastError } from "@/lib/toastError";
import { sanitizeRedirect } from "@/lib/authRouting";
import { academyCourseHomePath, readAcademyCourseId, withAcademyCourse } from "@/lib/academyCourseLink";
import { AcademyAccountExistsError, AcademyAccountValidationError, hasExistingAcademyEnrollment, isEnrolledInAcademyCourse } from "@/services/academyAccount";

const isStrongPassword = (password: string) => validatePassword(password).isValid;

/**
 * Création de compte Academy. Avec ?course=<id> (lien « Commencer la
 * formation » du site), l'apprenant est inscrit directement à la formation
 * juste après la création du compte et arrive sur son tableau de bord, sans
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
  const createAccount = useAcademyAccount();
  const enroll = useAcademyEnrollment();
  const { refresh } = useSession();
  const { loading: authLoading, user, signIn } = useAcademyAuth();
  const { toast } = useToast();
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [accountExists, setAccountExists] = useState(false);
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
    if (!isStrongPassword(password)) return;
    const normalizedEmail = email.trim().toLowerCase();
    signingUp.current = true;
    setSubmitting(true);
    setAccountExists(false);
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
          navigate("/espace-apprenant");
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
        setAccountExists(true);
        setPassword("");
        return;
      }
      toastError(toast, error instanceof Error ? error.message : "Réessayez dans quelques instants.", { cause: error });
    } finally {
      setSubmitting(false);
    }
  };

  if (isLoading || authLoading || openingCourse) return <div className="flex min-h-screen items-center justify-center bg-background"><Spinner size="lg" className="text-primary" /></div>;

  const passwordIsStrong = isStrongPassword(password);
  const heading = preselectedCourse ? <>Commencez avec<br />{preselectedCourse.title}</> : "Créez votre compte gratuit";
  return <main className="min-h-screen bg-secondary"><header className="bg-background px-6 py-5"><div className="mx-auto flex max-w-6xl items-center justify-between"><Link to="/" aria-label="Retour à l’Academy"><SupertiltLogo className="h-9" /></Link><Link to={withAcademyCourse("/connexion", courseId)} className="text-sm font-semibold hover:text-primary">J’ai déjà un compte</Link></div></header><div className="mx-auto grid max-w-5xl gap-12 px-6 py-14 lg:grid-cols-[0.9fr_1.1fr] lg:items-center lg:py-24"><div><Link to="/" className="inline-flex items-center text-sm font-semibold text-muted-foreground hover:text-foreground"><ArrowLeft className="mr-2 h-4 w-4" /> Retour à l’Academy</Link><p className="mt-12 inline-flex items-center gap-2 text-sm font-bold uppercase tracking-[0.15em] text-primary"><Gift className="h-4 w-4" /> Formation gratuite</p><h1 className="mt-5 text-4xl font-black leading-tight sm:text-5xl">{heading}</h1><p className="mt-6 text-lg leading-8 text-muted-foreground">{courseId ? "Créez votre compte et commencez tout de suite." : "Créez votre compte gratuitement, vous choisirez vos formations juste après."}</p></div><div className="bg-background p-7 shadow-sm sm:p-10"><h2 className="text-2xl font-black">Créer mon compte</h2><p className="mt-2 text-sm text-muted-foreground">Quelques informations, et vous pouvez commencer.</p><form onSubmit={handleSubmit} className="mt-8 space-y-5"><div className="grid grid-cols-2 gap-4"><div className="space-y-2"><Label htmlFor="academy-first-name">Prénom</Label><Input id="academy-first-name" autoComplete="given-name" value={firstName} onChange={(event) => setFirstName(event.target.value)} placeholder="Marie" required /></div><div className="space-y-2"><Label htmlFor="academy-last-name">Nom</Label><Input id="academy-last-name" autoComplete="family-name" value={lastName} onChange={(event) => setLastName(event.target.value)} placeholder="Dupont" required /></div></div><div className="space-y-2"><Label htmlFor="academy-email">Adresse email</Label><Input id="academy-email" type="email" autoComplete="email" value={email} onChange={(event) => { setEmail(event.target.value); setAccountExists(false); if (validationError?.code === "invalid_email") setValidationError(null); }} aria-invalid={validationError?.code === "invalid_email"} aria-describedby={validationError?.code === "invalid_email" ? "academy-email-error" : undefined} placeholder="vous@exemple.fr" required />{validationError?.code === "invalid_email" && <p id="academy-email-error" role="alert" className="text-sm text-destructive">{validationError.message}</p>}</div><div className="space-y-2"><Label htmlFor="academy-password">Mot de passe</Label><div className="relative"><Input id="academy-password" type={showPassword ? "text" : "password"} autoComplete="new-password" minLength={8} value={password} onChange={(event) => { setPassword(event.target.value); if (validationError?.code === "weak_password") setValidationError(null); }} aria-invalid={validationError?.code === "weak_password"} aria-describedby="academy-password-rules academy-password-error" placeholder="8 caractères, majuscule, chiffre et symbole" required className="pr-11" /><Button type="button" variant="ghost" size="icon" aria-label={showPassword ? "Masquer le mot de passe" : "Afficher le mot de passe"} onClick={() => setShowPassword((value) => !value)} className="absolute right-1 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground">{showPassword ? <EyeOff /> : <Eye />}</Button></div><p id="academy-password-rules" className="text-xs text-muted-foreground">Au moins 8 caractères, avec une majuscule, une minuscule, un chiffre et un symbole parmi ! ? @ # $ % & * + - = _ . , ; : ( ). Les lettres accentuées, les espaces et le signe € sont acceptés mais ne comptent pas comme symboles. Évitez les mots de passe courants ou déjà divulgués.</p>{validationError?.code === "weak_password" && <p id="academy-password-error" role="alert" className="text-sm text-destructive">{validationError.message}</p>}</div><Button type="submit" className="w-full font-bold" disabled={submitting || !passwordIsStrong}>{submitting ? <Spinner /> : "Créer mon compte"}</Button></form>{accountExists && <div role="alert" className="mt-6 space-y-3 border border-border p-4"><p className="text-sm">Un compte existe déjà avec cette adresse. Connectez-vous ou utilisez « Mot de passe oublié » pour créer ou réinitialiser votre mot de passe.</p><Button asChild className="w-full"><Link to={withAcademyCourse(`/connexion?email=${encodeURIComponent(email.trim().toLowerCase())}`, courseId)}>Se connecter</Link></Button><Button asChild variant="outline" className="w-full"><Link to={withAcademyCourse(`/connexion/mot-de-passe-oublie?email=${encodeURIComponent(email.trim().toLowerCase())}`, courseId)}>Mot de passe oublié / créer mon mot de passe</Link></Button></div>}<p className="mt-6 flex items-start gap-2 text-xs leading-5 text-muted-foreground"><LockKeyhole className="mt-0.5 h-4 w-4 shrink-0 text-primary" /> Vos données restent protégées. Vous pourrez vous connecter avec cet email et ce mot de passe.</p></div></div></main>;
}
