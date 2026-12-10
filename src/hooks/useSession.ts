import { useContext } from "react";
import { SessionContext, type SessionState } from "@/contexts/SessionProvider";

/** État de session résolu une seule fois par l'application (lot 2). */
export function useSession(): SessionState {
  const ctx = useContext(SessionContext);
  if (!ctx) throw new Error("useSession doit être utilisé dans un SessionProvider");
  return ctx;
}

/**
 * Indique si une session authentifiée active est établie (apprenant ou staff).
 * Utilisé pour bloquer les requêtes vers les vues `*_learner` tant que la
 * session n'est pas prête (ou après déconnexion / redirection vers /connexion).
 * Hors `SessionProvider` (tests unitaires isolés), renvoie `true`.
 */
export function useHasAuthenticatedSession(): boolean {
  const ctx = useContext(SessionContext);
  if (!ctx) return true;
  return ctx.status === "learner" || ctx.status === "staff";
}
