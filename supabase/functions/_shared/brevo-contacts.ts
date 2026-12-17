/**
 * Écritures Brevo (contacts et listes). Règles tenues ici :
 * - un contact désinscrit ou bloqué n'est jamais réabonné ni modifié ;
 * - `emailBlacklisted` n'est jamais envoyé ;
 * - aucun attribut n'est créé : le prénom n'est écrit que si le compte Brevo
 *   possède déjà un attribut de prénom, sous son nom exact.
 * `fetchImpl` est injecté pour que les tests n'appellent jamais Brevo.
 */
const BREVO_BASE = "https://api.brevo.com/v3";
const TIMEOUT_MS = 8000;
const FIRST_NAME_ATTRIBUTES = ["PRENOM", "FIRSTNAME", "FIRST_NAME", "FNAME"];

export type BrevoFetch = (input: string, init?: RequestInit) => Promise<Response>;
export interface BrevoOutcome {
  status: "added" | "skipped" | "failed";
  detail: string;
  /** Échec qui ne se corrige pas seul (adresse refusée, liste inexistante) : inutile de réessayer. */
  permanent?: boolean;
}
interface BrevoCall {
  apiKey: string;
  email: string;
  listId: number;
  fetchImpl?: BrevoFetch;
}
interface BrevoContact {
  emailBlacklisted?: boolean;
  listIds?: number[];
}

const plain = (value: string) => value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase();

/** Nom exact de l'attribut « prénom » du compte, ou null s'il n'en a pas. */
export function pickFirstNameAttribute(attributes: unknown): string | null {
  const names = (Array.isArray(attributes) ? attributes : [])
    .filter((a) => a && typeof a.name === "string" && (a.category ?? "normal") === "normal" && (a.type ?? "text") === "text")
    .map((a) => a.name as string);
  for (const wanted of FIRST_NAME_ATTRIBUTES) {
    const found = names.find((name) => plain(name) === wanted);
    if (found) return found;
  }
  return null;
}

async function call(c: BrevoCall, method: string, path: string, body?: unknown): Promise<Response> {
  const doFetch = c.fetchImpl ?? ((input: string, init?: RequestInit) => fetch(input, init));
  return await doFetch(`${BREVO_BASE}${path}`, {
    method,
    headers: { "api-key": c.apiKey, Accept: "application/json", ...(body ? { "Content-Type": "application/json" } : {}) },
    ...(body ? { body: JSON.stringify(body) } : {}),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
}

/**
 * Une demande refusée pour son contenu (adresse invalide, liste inexistante) le sera encore demain.
 * Panne, délai dépassé, limite d'appels, clé refusée ou contact créé entre-temps : à réessayer.
 */
export function isPermanentBrevoError(status: number, body: string): boolean {
  if (![400, 404, 422].includes(status)) return false;
  return !body.includes("duplicate_parameter");
}

async function failure(step: string, res: Response): Promise<BrevoOutcome> {
  const text = (await res.text().catch(() => "")).slice(0, 300);
  return { status: "failed", detail: `${step} : Brevo a répondu ${res.status} ${text}`.trim(), permanent: isPermanentBrevoError(res.status, text) };
}

async function readContact(c: BrevoCall): Promise<{ contact: BrevoContact | null } | BrevoOutcome> {
  const res = await call(c, "GET", `/contacts/${encodeURIComponent(c.email)}`);
  if (res.status === 404) return { contact: null };
  if (!res.ok) return await failure("Lecture du contact", res);
  return { contact: (await res.json()) as BrevoContact };
}

async function firstNameAttributes(c: BrevoCall, firstName: string | null | undefined): Promise<Record<string, string> | undefined> {
  const value = firstName?.trim();
  if (!value) return undefined;
  // Lecture seule ; si elle échoue, le contact est ajouté sans prénom.
  const res = await call(c, "GET", "/contacts/attributes").catch(() => null);
  if (!res?.ok) return undefined;
  const name = pickFirstNameAttribute((await res.json().catch(() => null))?.attributes);
  return name ? { [name]: value } : undefined;
}

const BLOCKED: BrevoOutcome = { status: "skipped", detail: "Contact désinscrit ou bloqué dans Brevo : non réabonné" };

/** Personne inscrite et consentante : crée ou met à jour le contact et l'ajoute à la liste. */
export async function addConsentedContactToList(c: BrevoCall & { firstName?: string | null }): Promise<BrevoOutcome> {
  try {
    const read = await readContact(c);
    if ("status" in read) return read;
    if (read.contact?.emailBlacklisted) return BLOCKED;
    // Déjà dans la liste (essai précédent abouti sans avoir été noté) : aucune écriture, donc pas de second départ de séquence.
    if (read.contact?.listIds?.includes(c.listId)) return { status: "added", detail: "Contact déjà dans la liste" };
    const attributes = await firstNameAttributes(c, c.firstName);
    const body = { listIds: [c.listId], ...(attributes ? { attributes } : {}) };
    const res = read.contact
      ? await call(c, "PUT", `/contacts/${encodeURIComponent(c.email)}`, body)
      : await call(c, "POST", "/contacts", { email: c.email, ...body, updateEnabled: false });
    if (!res.ok) return await failure(read.contact ? "Mise à jour du contact" : "Création du contact", res);
    return { status: "added", detail: read.contact ? "Contact existant ajouté à la liste" : "Contact créé et ajouté à la liste" };
  } catch (error) {
    return { status: "failed", detail: `Brevo injoignable : ${error instanceof Error ? error.message : String(error)}` };
  }
}

/** Ajoute à une liste un contact déjà présent dans Brevo ; ne crée jamais de contact. */
export async function addExistingContactToList(c: BrevoCall): Promise<BrevoOutcome> {
  try {
    const read = await readContact(c);
    if ("status" in read) return read;
    if (!read.contact) return { status: "skipped", detail: "Contact absent de Brevo" };
    if (read.contact.emailBlacklisted) return BLOCKED;
    if (read.contact.listIds?.includes(c.listId)) return { status: "added", detail: "Contact déjà dans la liste" };
    const res = await call(c, "POST", `/contacts/lists/${c.listId}/contacts/add`, { emails: [c.email] });
    if (!res.ok) return await failure("Ajout à la liste", res);
    return { status: "added", detail: "Contact existant ajouté à la liste" };
  } catch (error) {
    return { status: "failed", detail: `Brevo injoignable : ${error instanceof Error ? error.message : String(error)}` };
  }
}
