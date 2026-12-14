import { normalizeForParticipantSearch } from "@/lib/participantSearch";

type Text = string | null | undefined;

export interface SearchableTraining {
  training_name?: Text;
  client_name?: Text;
  sponsor_first_name?: Text;
  sponsor_last_name?: Text;
  sponsor_email?: Text;
}

export interface SearchableTrainingParticipant {
  first_name?: Text;
  last_name?: Text;
  email?: Text;
  sponsor_first_name?: Text;
  sponsor_last_name?: Text;
  sponsor_email?: Text;
}

/** Mots du terme, en minuscules et sans accents. */
export function searchWords(query: string): string[] {
  return normalizeForParticipantSearch(query).split(/\s+/).filter(Boolean);
}

/**
 * Une formation correspond si chaque mot du terme se retrouve dans au moins un
 * champ : formation, client, commanditaire, ou prénom, nom, email et
 * commanditaire d'un participant. Sans accents ni casse.
 */
export function trainingMatchesSearch(
  training: SearchableTraining,
  participants: SearchableTrainingParticipant[],
  query: string,
): boolean {
  const words = searchWords(query);
  if (words.length === 0) return true;
  const fields: Text[] = [
    training.training_name,
    training.client_name,
    training.sponsor_first_name,
    training.sponsor_last_name,
    training.sponsor_email,
  ];
  for (const p of participants) {
    fields.push(p.first_name, p.last_name, p.email, p.sponsor_first_name, p.sponsor_last_name, p.sponsor_email);
  }
  const normalized = fields.filter(Boolean).map((value) => normalizeForParticipantSearch(value as string));
  return words.every((word) => normalized.some((field) => field.includes(word)));
}

/**
 * Motif ILIKE tolérant aux accents : toute lettre pouvant porter un accent
 * (et tout caractère spécial) devient un joker d'un caractère. Le résultat
 * est à affiner avec `nameMatchesWords`.
 */
export function accentTolerantPattern(word: string): string {
  return `%${normalizeForParticipantSearch(word).replace(/[^bdfghjklmpqrstvwxz0-9]/g, "_")}%`;
}

/** Chaque mot doit se retrouver dans le prénom ou le nom. */
export function nameMatchesWords(firstName: Text, lastName: Text, words: string[]): boolean {
  const first = normalizeForParticipantSearch(firstName ?? "");
  const last = normalizeForParticipantSearch(lastName ?? "");
  return words.every((word) => first.includes(word) || last.includes(word));
}
