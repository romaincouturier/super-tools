/**
 * Liens supports de formation dans les emails.
 *
 * Les pages de cours exigent une connexion : l'apprenant est identifié par sa
 * session, jamais par l'URL. Aucun lien envoyé par email ne doit donc porter
 * d'adresse (`?email=`), qui resterait dans l'historique et les transferts.
 *
 *  - resolveSupportsUrlBase() construit la variable {{supports_url}} ;
 *  - personalizeSupportsLinks() balaie le HTML final et retire un éventuel
 *    `email=` des liens internes collés en dur dans un template personnalisé.
 *  - appendEmailParam() est conservé pour ses appelants et ne modifie plus
 *    l'URL.
 */

export function appendEmailParam(url: string, _email: string | null | undefined): string {
  return url;
}

/**
 * Résout l'URL de base des supports d'une formation :
 * - supports_url explicite si renseigné,
 * - sinon /formation-support/<id> si un cours LMS est lié ou si un support
 *   éditeur existe,
 * - sinon "" (pas de lien).
 */
export async function resolveSupportsUrlBase(
  // deno-lint-ignore no-explicit-any
  supabase: { from: (table: string) => any },
  training: { supports_url?: string | null; supports_lms_course_id?: string | null },
  trainingId: string,
  baseUrl: string,
): Promise<string> {
  if (training.supports_url) return training.supports_url;
  if (training.supports_lms_course_id) return `${baseUrl}/formation-support/${trainingId}`;
  const { data: supportRecord } = await supabase
    .from("training_supports")
    .select("id")
    .eq("training_id", trainingId)
    .maybeSingle();
  return supportRecord ? `${baseUrl}/formation-support/${trainingId}` : "";
}

/**
 * Retire le paramètre `email` des liens internes vers les supports
 * (/formation-support/, /lms/) présents dans un contenu texte ou HTML.
 * Les URLs externes (Drive, Notion, ...) ne sont pas modifiées.
 */
export function personalizeSupportsLinks(
  content: string,
  _email?: string | null,
): string {
  if (!content) return content;
  return content.replace(
    /https?:\/\/[^\s"'<>()]+\/(?:formation-support|lms)\/[^\s"'<>()]*/g,
    (match) => {
      const trailing = match.match(/[.,;:!]+$/)?.[0] ?? "";
      const url = trailing ? match.slice(0, -trailing.length) : match;
      const cleaned = url
        .replace(/([?&])email=[^&#]*&?/g, "$1")
        .replace(/[?&]$/, "");
      return cleaned + trailing;
    },
  );
}
