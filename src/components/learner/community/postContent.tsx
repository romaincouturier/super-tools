/** Libellé court d'une adresse nue : domaine et début du chemin. */
export function shortUrlLabel(href: string): string {
  const parts = /^https?:\/\/([^/?#]+)([^?#]*)/.exec(href);
  if (!parts) return href;
  const path = parts[2].replace(/\/$/, "");
  const short = path.length > 24 ? `${path.slice(0, 24)}…` : path;
  return `${parts[1].replace(/^www\./, "")}${short}`;
}

/**
 * Render post text supporting [label](url) markdown links and bare URLs.
 * Returns a list of React nodes; non-link segments stay as plain text so
 * `whitespace-pre-wrap` keeps formatting.
 */
export function renderPostContent(text: string): (string | JSX.Element)[] {
  const nodes: (string | JSX.Element)[] = [];
  const regex = /\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)|(https?:\/\/[^\s<]+)/g;
  let lastIndex = 0;
  let key = 0;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIndex) nodes.push(text.slice(lastIndex, match.index));
    const [, mdLabel, mdUrl, bareUrl] = match;
    const href = mdUrl || bareUrl!;
    // Une adresse nue est raccourcie à l'écran ; le lien complet reste cliquable.
    const label = mdLabel || shortUrlLabel(href);
    nodes.push(
      <a
        key={`lnk-${key++}`}
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        className="underline break-words"
        style={{ color: "var(--st-primary, #2563eb)" }}
      >
        {label}
      </a>,
    );
    lastIndex = match.index + match[0].length;
  }
  if (lastIndex < text.length) nodes.push(text.slice(lastIndex));
  return nodes;
}
