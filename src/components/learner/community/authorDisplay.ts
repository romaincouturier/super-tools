/** Règle d'affichage côté apprenant : « Prénom + initiale du nom ». */
export function shortLearnerName(firstName?: string | null, lastName?: string | null): string | null {
  const first = (firstName ?? "").trim();
  const last = (lastName ?? "").trim();
  if (!first) return null;
  return last ? `${first} ${last[0].toUpperCase()}.` : first;
}

/** Abrège un nom complet déjà assemblé (« Isabelle Garnier » → « Isabelle G. »). */
export function shortenFullName(fullName?: string | null): string | null {
  const parts = (fullName ?? "").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0 || parts[0].includes("@")) return null;
  if (parts.length === 1) return parts[0];
  if (/^[A-ZÀ-Ý]\.$/.test(parts[parts.length - 1])) return parts.join(" ");
  return shortLearnerName(parts[0], parts[parts.length - 1]);
}

export const ANONYMOUS_LEARNER = "Apprenant·e";

export function authorDisplayName(_email: string, firstName?: string | null, lastName?: string | null): string {
  // Jamais de morceau d'adresse à l'écran : sans nom connu, libellé neutre.
  return shortLearnerName(firstName, lastName) ?? ANONYMOUS_LEARNER;
}

export function authorInitialsFromPost(_email: string, firstName?: string | null, lastName?: string | null): string {
  const first = (firstName ?? "").trim();
  const last = (lastName ?? "").trim();
  if (first && last) return `${first[0]}${last[0]}`.toUpperCase();
  const words = first.split(/\s+/).filter(Boolean);
  if (words.length > 1) return `${words[0][0]}${words[words.length - 1][0]}`.toUpperCase();
  if (first) return first.slice(0, 2).toUpperCase();
  return "·";
}
