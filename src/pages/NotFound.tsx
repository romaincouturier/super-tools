import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import SupertiltLogo from "@/components/SupertiltLogo";
import { Button } from "@/components/ui/button";
import { hasActiveSession } from "@/services/learner-session";

const NotFound = () => {
  const location = useLocation();
  const [signedIn, setSignedIn] = useState<boolean | null>(null);

  useEffect(() => {
    console.error("404 Error: User attempted to access non-existent route:", location.pathname);
  }, [location.pathname]);

  useEffect(() => {
    let cancelled = false;
    hasActiveSession().then((ok) => { if (!cancelled) setSignedIn(ok); }).catch(() => { if (!cancelled) setSignedIn(false); });
    return () => { cancelled = true; };
  }, []);

  return (
    <main className="lms-learner flex min-h-screen flex-col items-center justify-center gap-8 bg-background px-6 text-center">
      <SupertiltLogo className="h-10" />
      <div className="space-y-3">
        <p className="academy-eyebrow">Erreur 404</p>
        <h1 className="academy-title">Cette page est introuvable</h1>
        <p className="academy-meta">L’adresse a peut-être changé, ou le lien est incomplet.</p>
      </div>
      {signedIn !== null && (
        <Button asChild className="academy-primary">
          {signedIn
            ? <Link to="/espace-apprenant/mes-formations">Mes formations</Link>
            : <Link to="/connexion">Se connecter</Link>}
        </Button>
      )}
    </main>
  );
};

export default NotFound;
