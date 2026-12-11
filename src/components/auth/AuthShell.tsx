import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, ShieldCheck } from "lucide-react";
import SupertiltLogo from "@/components/SupertiltLogo";
import { Spinner } from "@/components/ui/spinner";
import MaintenanceBanner from "@/components/auth/MaintenanceBanner";
import { useContactEmail } from "@/hooks/useContactEmail";

/**
 * Coquille commune aux écrans de connexion apprenant, au gabarit de
 * l'inscription Academy : en-tête blanc (logo, retour à l'accueil Academy à
 * droite), fond crème, un panneau blanc. Aucun décor ni illustration.
 */
export function AuthShell({ children }: { children: ReactNode }) {
  return (
    <div className="lms-learner academy-signup">
      <header className="academy-header academy-signup-header">
        <Link to="/" className="academy-brand" aria-label="SuperTilt Academy">
          <SupertiltLogo className="h-8 sm:h-9" />
          <span>Academy</span>
        </Link>
        <Link to="/" className="academy-signup-login academy-auth-back">
          <ArrowLeft size={16} aria-hidden="true" />
          <span>Revenir à la SuperTilt Academy</span>
        </Link>
      </header>
      <MaintenanceBanner />
      <main className="academy-signup-content academy-auth-content">{children}</main>
    </div>
  );
}

/** Attente plein écran, sur le même fond que les écrans de connexion. */
export function AuthLoading() {
  return <div className="lms-learner academy-signup flex items-center justify-center"><Spinner size="lg" /></div>;
}

/** Panneau unique de l'écran, terminé par la mention « Connexion sécurisée ». */
export function AuthCard({ children }: { children: ReactNode }) {
  return (
    <section className="academy-signup-panel">
      {children}
      <p className="academy-auth-secure">
        <ShieldCheck size={16} aria-hidden="true" />
        Connexion sécurisée
      </p>
    </section>
  );
}

export function AuthTitle({ children }: { children: ReactNode }) {
  return <h1 className="academy-signup-title academy-auth-title">{children}</h1>;
}

/** Phrase d'explication sous le titre. */
export function AuthLead({ children }: { children: ReactNode }) {
  return <p className="academy-auth-lead">{children}</p>;
}

/** Message sous le bouton principal : ce qui manque ou ce qui a échoué. */
export function AuthError({ children }: { children: ReactNode }) {
  return children ? <div role="alert" className="text-sm text-destructive">{children}</div> : null;
}

/** Contact support, présent sur les écrans de mot de passe. */
export function AuthSupportLine() {
  const contactEmail = useContactEmail();
  return (
    <p className="academy-meta mt-5">
      Besoin d'aide ? Écrivez-nous à{" "}
      <a href={`mailto:${contactEmail}`} className="underline underline-offset-[3px]">{contactEmail}</a>
    </p>
  );
}
