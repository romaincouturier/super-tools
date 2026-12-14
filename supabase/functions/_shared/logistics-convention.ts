/**
 * Tâches de la liste logistique liées à la convention (génération, envoi,
 * signature). Elles n'ont pas de type dédié : on les reconnaît à leur libellé,
 * comme le fait déjà la clôture automatique à l'envoi de la convention.
 *
 * Une formation exclue du BPF et de l'audit n'a pas de convention à produire :
 * ces tâches n'y sont ni créées, ni affichées, ni rappelées. Les lignes déjà
 * en base sont conservées (elles réapparaissent si l'exclusion est retirée).
 */
export function isConventionTask(label: string | null | undefined): boolean {
  return (label ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .includes("convention");
}

export function withoutConventionTasks<T extends { label: string | null }>(
  items: T[],
  excludedFromBpfAndAudit: boolean | null | undefined,
): T[] {
  return excludedFromBpfAndAudit === true ? items.filter((it) => !isConventionTask(it.label)) : items;
}
