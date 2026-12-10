/** Sépare le lien externe placé en fin de description d'une action (« … — https://… »). */
export function splitActionLink(description: string | null): { text: string | null; url: string | null } {
  const match = description?.match(/^(.*) — (https?:\/\/\S+)$/s);
  return match ? { text: match[1], url: match[2] } : { text: description, url: null };
}
