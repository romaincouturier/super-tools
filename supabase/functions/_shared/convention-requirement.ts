/**
 * Une formation gratuite ou exclue du BPF et de l'audit n'est soumise à aucune
 * obligation de convention : ni contrôle, ni alerte, ni génération ou envoi
 * automatique.
 */
export function isConventionRequired(
  training: { is_free?: boolean | null; excluded_from_bpf_and_audit?: boolean | null } | null | undefined,
): boolean {
  return training?.is_free !== true && training?.excluded_from_bpf_and_audit !== true;
}
