import { isCronOrServiceRole, isStaffCaller } from "../_shared/cron-auth.ts";

/**
 * Qui peut prévenir les participants d'un contenu en ligne : le service, ou un
 * membre de l'équipe avec le droit « formations ». La fonction crée des
 * comptes : elle n'est jamais ouverte à un appel anonyme.
 * Le quota des liens d'accès ne s'efface que pour le service ou un
 * administrateur vérifié côté serveur.
 */
export async function resolveCourseNoticeCaller(req: Request): Promise<{ allowed: boolean; quotaExempt: boolean }> {
  if (await isCronOrServiceRole(req)) return { allowed: true, quotaExempt: true };
  if (await isStaffCaller(req)) return { allowed: true, quotaExempt: true };
  return { allowed: await isStaffCaller(req, "formations"), quotaExempt: false };
}
