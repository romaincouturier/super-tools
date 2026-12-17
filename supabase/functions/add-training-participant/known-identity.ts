/**
 * Identité déjà connue d'un·e apprenant·e, pour une inscription issue d'une
 * commande de la boutique : le nom saisi dans l'adresse de facturation n'est
 * pas toujours celui de la personne (nom d'antenne, de service…).
 *
 * Ordre de recherche : learner_profiles, puis les inscriptions précédentes,
 * la plus récente d'abord. Le nom connu n'est repris que si prénom ET nom
 * sont renseignés. La recherche ne bloque jamais l'inscription : en cas
 * d'échec, l'identité de la commande est renvoyée avec l'erreur.
 */
export interface OrderIdentity {
  firstName: string | null;
  lastName: string | null;
  company: string | null;
}

export interface ResolvedIdentity extends OrderIdentity {
  nameSource: "learner_profile" | "previous_registration" | "order";
  companySource: "order" | "previous_registration" | "none";
  error: string | null;
}

const clean = (v: unknown): string | null => {
  if (typeof v !== "string") return null;
  const t = v.trim();
  return t || null;
};

export const normalizeEmail = (v: string | null | undefined): string => (v ?? "").trim().toLowerCase();

/** Motif ILIKE littéral : les jokers SQL et PostgREST de l'adresse sont neutralisés. */
const emailPattern = (email: string): string =>
  `%${email.replace(/\*/g, "").replace(/[\\%_]/g, (c) => `\\${c}`)}%`;

// deno-lint-ignore no-explicit-any
type Admin = any;

async function rowsForEmail(admin: Admin, table: string, columns: string, orderBy: string, email: string) {
  const { data, error } = await admin
    .from(table)
    .select(columns)
    .ilike("email", emailPattern(email))
    .order(orderBy, { ascending: false })
    .limit(50);
  if (error) throw new Error(`${table}: ${error.message ?? String(error)}`);
  // Le motif tolère les espaces autour de l'adresse enregistrée ; l'égalité est revérifiée ici.
  return ((data ?? []) as Array<Record<string, unknown>>).filter((r) => normalizeEmail(r.email as string) === email);
}

export async function resolveKnownLearnerIdentity(
  admin: Admin,
  rawEmail: string,
  order: OrderIdentity,
): Promise<ResolvedIdentity> {
  const fromOrder: ResolvedIdentity = {
    firstName: order.firstName,
    lastName: order.lastName,
    company: clean(order.company),
    nameSource: "order",
    companySource: clean(order.company) ? "order" : "none",
    error: null,
  };
  const email = normalizeEmail(rawEmail);
  if (!email) return fromOrder;

  try {
    const profiles = await rowsForEmail(admin, "learner_profiles", "email, first_name, last_name, updated_at", "updated_at", email);
    const registrations = await rowsForEmail(
      admin, "training_participants", "email, first_name, last_name, company, added_at", "added_at", email,
    );

    const result = { ...fromOrder };
    const complete = (r: Record<string, unknown>) => !!clean(r.first_name) && !!clean(r.last_name);
    const profile = profiles.find(complete);
    const registration = profile ? undefined : registrations.find(complete);
    const known = profile ?? registration;
    if (known) {
      result.firstName = clean(known.first_name);
      result.lastName = clean(known.last_name);
      result.nameSource = profile ? "learner_profile" : "previous_registration";
    }
    if (!result.company) {
      const previousCompany = registrations.map((r) => clean(r.company)).find(Boolean) ?? null;
      if (previousCompany) {
        result.company = previousCompany;
        result.companySource = "previous_registration";
      }
    }
    return result;
  } catch (err) {
    return { ...fromOrder, error: err instanceof Error ? err.message : String(err) };
  }
}
