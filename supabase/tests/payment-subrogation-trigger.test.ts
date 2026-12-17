import { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import fs from "node:fs";

let db: PGlite;
const training = "00000000-0000-4000-8000-000000000001";
const avec = "00000000-0000-4000-8000-0000000000d1";
const sans = "00000000-0000-4000-8000-0000000000d2";
const expired = "00000000-0000-4000-8000-0000000000d3";
const p1 = "00000000-0000-4000-8000-0000000000a1";

beforeAll(async () => {
  db = await PGlite.create();
  await db.exec(`CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
    CREATE TABLE devis_signatures (id uuid PRIMARY KEY, devis_type text NOT NULL, status text NOT NULL);
    CREATE TABLE trainings (id uuid PRIMARY KEY, devis_signature_id uuid, convention_file_url text);
    CREATE TABLE training_participants (
      id uuid PRIMARY KEY, training_id uuid, payment_mode text NOT NULL DEFAULT 'invoice',
      devis_signature_id uuid, convention_file_url text, sold_price_ht numeric
    );
    INSERT INTO trainings (id, convention_file_url) VALUES ('${training}', 'ancienne.pdf');
    INSERT INTO training_participants (id, training_id, convention_file_url, sold_price_ht)
      VALUES ('${p1}', '${training}', 'ancienne.pdf', 1599);`);
  await db.exec(fs.readFileSync("drizzle/migrations/0118_payment_subrogation.sql", "utf8"));
  await db.exec(`INSERT INTO devis_signatures VALUES ('${avec}','avec_subrogation','signed'), ('${sans}','sans_subrogation','signed'), ('${expired}','avec_subrogation','expired');`);
}, 60_000);
afterAll(async () => { await db?.close(); });
beforeEach(async () => {
  await db.exec(`UPDATE training_participants SET payment_mode='invoice', payment_subrogation=false, devis_signature_id=NULL;
    UPDATE trainings SET payment_subrogation=false, devis_signature_id=NULL;`);
});

const participant = async (id = p1) => (await db.query<Record<string, unknown>>(
  "SELECT payment_subrogation, convention_subrogation, convention_file_url, sold_price_ht::text AS price FROM training_participants WHERE id=$1", [id])).rows[0];
const session = async () => (await db.query<Record<string, unknown>>(
  "SELECT payment_subrogation, convention_subrogation, convention_file_url FROM trainings WHERE id=$1", [training])).rows[0];

describe("Subrogation de paiement enregistrée sur l'inscription et la session", () => {
  it("laisse les inscriptions et sessions existantes à « non », sans toucher à leur convention ni au prix", async () => {
    expect(await participant()).toEqual({ payment_subrogation: false, convention_subrogation: null, convention_file_url: "ancienne.pdf", price: "1599" });
    expect(await session()).toEqual({ payment_subrogation: false, convention_subrogation: null, convention_file_url: "ancienne.pdf" });
  });

  it("préremplit à « oui » quand l'inscription est rattachée à un devis avec subrogation envoyé ou signé", async () => {
    await db.query("UPDATE training_participants SET devis_signature_id=$1 WHERE id=$2", [avec, p1]);
    expect((await participant()).payment_subrogation).toBe(true);
    expect((await participant()).price).toBe("1599");
  });

  it("ne préremplit pas pour un devis sans subrogation ou expiré", async () => {
    await db.query("UPDATE training_participants SET devis_signature_id=$1 WHERE id=$2", [sans, p1]);
    expect((await participant()).payment_subrogation).toBe(false);
    await db.query("UPDATE training_participants SET devis_signature_id=$1 WHERE id=$2", [expired, p1]);
    expect((await participant()).payment_subrogation).toBe(false);
  });

  it("laisse le choix manuel ultérieur : repasser à « non » reste possible avec le devis rattaché", async () => {
    await db.query("UPDATE training_participants SET devis_signature_id=$1 WHERE id=$2", [avec, p1]);
    await db.query("UPDATE training_participants SET payment_subrogation=false WHERE id=$1", [p1]);
    expect((await participant()).payment_subrogation).toBe(false);
  });

  it("refuse toute subrogation pour un paiement en ligne (inscription boutique)", async () => {
    await db.query("INSERT INTO training_participants (id, training_id, payment_mode, payment_subrogation, devis_signature_id) VALUES ($1,$2,'online',true,$3)",
      ["00000000-0000-4000-8000-0000000000a2", training, avec]);
    expect((await participant("00000000-0000-4000-8000-0000000000a2")).payment_subrogation).toBe(false);
    await db.query("UPDATE training_participants SET payment_subrogation=true, payment_mode='online' WHERE id=$1", [p1]);
    expect((await participant()).payment_subrogation).toBe(false);
  });

  it("préremplit aussi la session intra rattachée à un devis avec subrogation", async () => {
    await db.query("UPDATE trainings SET devis_signature_id=$1 WHERE id=$2", [sans, training]);
    expect((await session()).payment_subrogation).toBe(false);
    await db.query("UPDATE trainings SET devis_signature_id=$1 WHERE id=$2", [avec, training]);
    expect((await session()).payment_subrogation).toBe(true);
  });

  it("ne laisse pas les rôles du navigateur exécuter les fonctions de déclencheur", async () => {
    const { rows } = await db.query<{ fn: string; anon: boolean; auth: boolean }>(
      `SELECT p.proname AS fn, has_function_privilege('anon', p.oid, 'EXECUTE') AS anon, has_function_privilege('authenticated', p.oid, 'EXECUTE') AS auth
       FROM pg_proc p WHERE p.proname IN ('apply_participant_payment_subrogation','apply_training_payment_subrogation')`);
    expect(rows).toHaveLength(2);
    for (const row of rows) expect([row.anon, row.auth]).toEqual([false, false]);
  });
});
