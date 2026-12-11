import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Link } from "react-router-dom";
import { BookOpen, Lock, WifiOff } from "lucide-react";

type Props = {
  /** true tant que la requête tourne */
  isLoading: boolean;
  /** erreur de la requête (réseau, RLS, timeout…) */
  error?: unknown;
  onRetry: () => void;
  /** requête terminée sans cours : supprimé ou pas encore publié */
  notFound?: boolean;
  /** compte connecté mais non inscrit à cette formation */
  notEnrolled?: boolean;
};

/**
 * Écran d'attente du cours. Sans état d'erreur explicite, un échec réseau
 * (connexion faible) laissait l'apprenant sur "Chargement…" indéfiniment.
 * Filet supplémentaire : au-delà de 15s sans réponse, on propose "Réessayer"
 * même si React Query n'a pas encore rendu la main.
 */
export default function CourseLoadState({ isLoading, error, onRetry, notFound, notEnrolled }: Props) {
  const [tooSlow, setTooSlow] = useState(false);

  useEffect(() => {
    if (!isLoading) return;
    setTooSlow(false);
    const t = setTimeout(() => setTooSlow(true), 15000);
    return () => clearTimeout(t);
  }, [isLoading]);

  return (
    <div
      className="min-h-screen flex items-center justify-center p-6"
      style={{ background: "var(--st-white)", fontFamily: "'Lexend', ui-sans-serif, system-ui, sans-serif" }}
    >
      {notEnrolled ? (
        <div className="max-w-sm w-full text-center space-y-4">
          <Lock className="w-10 h-10 mx-auto text-muted-foreground" />
          <h2 className="text-lg font-semibold">Vous n'êtes pas inscrit·e à cette formation</h2>
          <p className="text-sm text-muted-foreground">
            Cette formation est réservée aux personnes inscrites. Retrouvez vos formations dans
            votre espace, ou contactez votre formateur si vous pensez qu'il s'agit d'une erreur.
          </p>
          <Button asChild className="w-full">
            <Link to="/espace-apprenant">Retour à mon espace</Link>
          </Button>
        </div>
      ) : notFound && !isLoading && !error ? (
        <div className="max-w-sm w-full text-center space-y-4">
          <BookOpen className="w-10 h-10 mx-auto text-muted-foreground" />
          <h2 className="text-lg font-semibold">Formation pas encore disponible</h2>
          <p className="text-sm text-muted-foreground">
            Ce cours n'est pas encore publié ou n'est plus accessible. Réessayez plus tard ou
            contactez votre formateur.
          </p>
        </div>
      ) : isLoading && !error && !tooSlow ? (
        <p className="text-sm text-muted-foreground">Chargement…</p>
      ) : (

        <div className="max-w-sm w-full text-center space-y-4">
          <WifiOff className="w-10 h-10 mx-auto text-muted-foreground" />
          <h2 className="text-lg font-semibold">Impossible de charger la formation</h2>
          <p className="text-sm text-muted-foreground">
            La connexion semble instable ou interrompue. Réessayez : votre progression est
            conservée.
          </p>
          <Button onClick={onRetry} className="w-full">
            Réessayer
          </Button>
        </div>
      )}
    </div>
  );
}
