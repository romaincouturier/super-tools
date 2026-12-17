import { describe, expect, it } from "vitest";
import { resolveKnownLearnerIdentity } from "../functions/add-training-participant/known-identity";

type Row = Record<string, unknown>;

/** Faux client : rejoue le filtre ILIKE, le tri décroissant et la limite. */
function fakeAdmin(tables: Record<string, Row[]>, failing: string[] = []) {
  const calls: string[] = [];
  return {
    calls,
    from(table: string) {
      calls.push(table);
      let rows = [...(tables[table] ?? [])];
      const q = {
        select: () => q,
        ilike(col: string, pattern: string) {
          const source = pattern
            .replace(/\\([\\%_])|%|_|[.*+?^${}()|[\]]/g, (m, lit) => lit ? `\\${lit}` : m === "%" ? ".*" : m === "_" ? "." : `\\${m}`);
          const re = new RegExp(`^${source}$`, "i");
          rows = rows.filter((r) => re.test(String(r[col] ?? "")));
          return q;
        },
        order(col: string) {
          rows.sort((a, b) => String(b[col]).localeCompare(String(a[col])));
          return q;
        },
        limit: (n: number) =>
          Promise.resolve(failing.includes(table)
            ? { data: null, error: { message: "connexion perdue" } }
            : { data: rows.slice(0, n), error: null }),
      };
      return q;
    },
  };
}

const order = { firstName: "La", lastName: "Sud-Est", company: null };

describe("identité connue pour une commande de la boutique", () => {
  it("reprend le nom du profil quand la commande en porte un autre", async () => {
    const admin = fakeAdmin({
      learner_profiles: [{ email: "paul@antenne.fr", first_name: "Paul", last_name: "Martin", updated_at: "2026-10-01" }],
      training_participants: [{ email: "paul@antenne.fr", first_name: "P.", last_name: "M.", company: "Antenne Sud-Est", added_at: "2026-10-01" }],
    });
    expect(await resolveKnownLearnerIdentity(admin, "paul@antenne.fr", order)).toEqual({
      firstName: "Paul", lastName: "Martin", company: "Antenne Sud-Est",
      nameSource: "learner_profile", companySource: "previous_registration", error: null,
    });
  });

  it("reconnaît l'adresse malgré la casse et les espaces", async () => {
    const admin = fakeAdmin({
      learner_profiles: [],
      training_participants: [{ email: " Paul@Antenne.FR ", first_name: "Paul", last_name: "Martin", company: null, added_at: "2026-10-01" }],
    });
    const r = await resolveKnownLearnerIdentity(admin, "  PAUL@antenne.fr ", order);
    expect([r.firstName, r.lastName, r.nameSource]).toEqual(["Paul", "Martin", "previous_registration"]);
  });

  it("prend l'inscription précédente la plus récente, et garde l'entreprise de la commande", async () => {
    const admin = fakeAdmin({
      training_participants: [
        { email: "paul@antenne.fr", first_name: "Paul", last_name: "Ancien", company: "Vieille société", added_at: "2025-01-01" },
        { email: "paul@antenne.fr", first_name: "Paul", last_name: "Martin", company: "Société récente", added_at: "2026-06-01" },
      ],
    });
    const r = await resolveKnownLearnerIdentity(admin, "paul@antenne.fr", { ...order, company: "Commande SARL" });
    expect([r.lastName, r.company, r.companySource]).toEqual(["Martin", "Commande SARL", "order"]);
    const r2 = await resolveKnownLearnerIdentity(admin, "paul@antenne.fr", order);
    expect([r2.company, r2.companySource]).toEqual(["Société récente", "previous_registration"]);
  });

  it("garde le nom de la commande pour une adresse inconnue", async () => {
    const admin = fakeAdmin({
      learner_profiles: [{ email: "xpaul@antenne.fr", first_name: "Autre", last_name: "Personne", updated_at: "2026-10-01" }],
      training_participants: [{ email: "paul@antenne.fr.evil.org", first_name: "Autre", last_name: "Personne", company: "Autre", added_at: "2026-10-01" }],
    });
    expect(await resolveKnownLearnerIdentity(admin, "paul@antenne.fr", order)).toEqual({
      ...order, nameSource: "order", companySource: "none", error: null,
    });
  });

  it("ne traite pas les caractères jokers de l'adresse comme des jokers", async () => {
    const admin = fakeAdmin({
      learner_profiles: [{ email: "paulXmartin@antenne.fr", first_name: "Autre", last_name: "Personne", updated_at: "2026-10-01" }],
    });
    const r = await resolveKnownLearnerIdentity(admin, "paul_martin@antenne.fr", order);
    expect(r.nameSource).toBe("order");
  });

  it("ignore un profil incomplet (prénom seul) et garde le nom de la commande", async () => {
    const admin = fakeAdmin({
      learner_profiles: [{ email: "paul@antenne.fr", first_name: "Paul", last_name: "  ", updated_at: "2026-10-01" }],
      training_participants: [{ email: "paul@antenne.fr", first_name: "Paul", last_name: null, company: null, added_at: "2026-10-01" }],
    });
    const r = await resolveKnownLearnerIdentity(admin, "paul@antenne.fr", order);
    expect([r.firstName, r.lastName, r.nameSource]).toEqual(["La", "Sud-Est", "order"]);
  });

  it("passe à l'inscription précédente quand le profil est incomplet", async () => {
    const admin = fakeAdmin({
      learner_profiles: [{ email: "paul@antenne.fr", first_name: "Paul", last_name: null, updated_at: "2026-10-01" }],
      training_participants: [{ email: "paul@antenne.fr", first_name: "Paul", last_name: "Martin", company: null, added_at: "2026-10-01" }],
    });
    const r = await resolveKnownLearnerIdentity(admin, "paul@antenne.fr", order);
    expect([r.firstName, r.lastName, r.nameSource]).toEqual(["Paul", "Martin", "previous_registration"]);
  });

  it.each(["learner_profiles", "training_participants"])("ne bloque pas si la recherche dans %s échoue", async (table) => {
    const admin = fakeAdmin({
      learner_profiles: [{ email: "paul@antenne.fr", first_name: "Paul", last_name: "Martin", updated_at: "2026-10-01" }],
    }, [table]);
    const r = await resolveKnownLearnerIdentity(admin, "paul@antenne.fr", order);
    expect(r).toMatchObject({ ...order, nameSource: "order", companySource: "none" });
    expect(r.error).toContain(table);
  });

  it("ne bloque pas si le client lève une exception", async () => {
    const admin = { from: () => { throw new Error("réseau"); } };
    const r = await resolveKnownLearnerIdentity(admin, "paul@antenne.fr", order);
    expect(r).toMatchObject({ ...order, nameSource: "order", error: "réseau" });
  });
});
