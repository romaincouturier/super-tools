/** Erreur réseau attendue, limitée à l'enregistrement de la progression LMS. */
export class LmsCompletionNetworkError extends Error {
  constructor() {
    super("La connexion a été coupée. Votre progression n'a pas été enregistrée, réessayez dans un instant.");
    this.name = "LmsCompletionNetworkError";
  }
}

export function isLmsCompletionNetworkError(error: unknown): boolean {
  if (error instanceof LmsCompletionNetworkError) return true;
  if (!error || typeof error !== "object") return false;
  const e = error as { message?: unknown; code?: unknown; status?: unknown };
  // Un code Postgres/PostgREST ou un statut HTTP reste une erreur serveur.
  if (e.code || e.status) return false;
  return typeof e.message === "string" &&
    /^(?:TypeError: )?(?:Failed to fetch|NetworkError when attempting to fetch resource\.?|Load failed)$/.test(e.message);
}