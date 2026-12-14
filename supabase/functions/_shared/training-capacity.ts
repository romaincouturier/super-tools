/**
 * Capacité et décompte des inscrit·es d'une session, partagés par l'écran des
 * formations, les fenêtres de repositionnement et l'alerte « session complète ».
 *
 * - Une personne repositionnée vers une autre session reste en base pour la
 *   traçabilité mais ne compte plus dans la session d'origine.
 * - Une formation en ligne (e-learning) ou permanente n'a pas de capacité :
 *   on affiche le nombre d'inscrit·es seul et aucune alerte de dépassement.
 */
export interface CapacityTraining {
  session_type?: string | null;
  format_formation?: string | null;
  session_format?: string | null;
  start_date?: string | null;
  max_participants?: number | null;
}

export function isActiveParticipant(p: { repositioned_to_training_id?: string | null }): boolean {
  return !p.repositioned_to_training_id;
}

export function countActiveParticipants(list: { repositioned_to_training_id?: string | null }[]): number {
  return list.filter(isActiveParticipant).length;
}

/** Formation en ligne ou permanente : pas de capacité, quel que soit `max_participants`. */
export function isUncappedTraining(t: CapacityTraining): boolean {
  return t.format_formation === "e_learning" || t.session_format === "distanciel_asynchrone" || !t.start_date;
}

/** Capacité à afficher et à surveiller, ou `null` s'il n'y en a pas. */
export function capacityLimit(t: CapacityTraining): number | null {
  if (isUncappedTraining(t)) return null;
  return t.max_participants && t.max_participants > 0 ? t.max_participants : null;
}

export function isSessionFull(t: CapacityTraining, activeCount: number): boolean {
  const limit = capacityLimit(t);
  return limit !== null && activeCount >= limit;
}
