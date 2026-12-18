import { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import fs from "node:fs";

let db: PGlite;
const training = "00000000-0000-4000-8000-000000000001";
const participant = "00000000-0000-4000-8000-0000000000a1";
const survey = "00000000-0000-4000-8000-0000000000b1";
const staff = "00000000-0000-4000-8000-0000000000c1";
const outsider = "00000000-0000-4000-8000-0000000000c2";

beforeAll(async () => {
  db = await PGlite.create();
  await db.exec(`CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
    CREATE SCHEMA auth;
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql AS $$ SELECT nullif(current_setting('test.uid', true), '')::uuid $$;
    CREATE FUNCTION auth.role() RETURNS text LANGUAGE sql AS $$ SELECT nullif(current_setting('test.role', true), '') $$;
    CREATE FUNCTION auth.jwt() RETURNS jsonb LANGUAGE sql AS $$ SELECT jsonb_build_object('email', 'emma@supertilt.fr') $$;
    CREATE FUNCTION is_admin(u uuid) RETURNS boolean LANGUAGE sql AS $$ SELECT false $$;
    CREATE FUNCTION has_module_access(u uuid, m text) RETURNS boolean LANGUAGE sql AS $$ SELECT u = '${staff}'::uuid AND m = 'formations' $$;
    CREATE TABLE profiles (user_id uuid PRIMARY KEY, first_name text, last_name text);
    CREATE TABLE training_participants (
      id uuid PRIMARY KEY, training_id uuid, email text,
      prerequisite_decision text, prerequisite_decision_reason text, prerequisite_decision_date date,
      prerequisite_decision_by text, prerequisite_decision_questionnaire_id uuid
    );
    CREATE TABLE questionnaire_besoins (
      id uuid PRIMARY KEY, training_id uuid, participant_id uuid, etat text, date_soumission timestamptz,
      date_validation_formateur timestamptz, necessite_validation_formateur boolean
    );
    CREATE TABLE activity_logs (action_type text NOT NULL, recipient_email text NOT NULL, user_id uuid, details jsonb);`);
  await db.exec(fs.readFileSync("drizzle/migrations/0122_set_prerequisite_decision.sql", "utf8"));
}, 60_000);
afterAll(async () => { await db?.close(); });
beforeEach(async () => {
  await db.exec(`RESET ROLE; DELETE FROM activity_logs; DELETE FROM training_participants; DELETE FROM questionnaire_besoins; DELETE FROM profiles;
    INSERT INTO profiles VALUES ('${staff}', 'Emmanuelle', 'Durand');
    INSERT INTO training_participants (id, training_id, email) VALUES ('${participant}', '${training}', 'anne@example.org');
    INSERT INTO questionnaire_besoins VALUES ('${survey}', '${training}', '${participant}', 'complete', now(), null, true);`);
  await as(staff);
});

async function as(uid: string | null, role = "authenticated") {
  await db.exec(`SELECT set_config('test.uid', '${uid ?? ""}', false), set_config('test.role', '${role}', false)`);
}
const call = (decision: string | null, reason: string | null, validate = false, by: string | null = null) =>
  db.query<{ r: Record<string, unknown> }>("SELECT set_prerequisite_decision($1,$2,$3,$4,$5) AS r", [participant, decision, reason, validate, by]);
const row = async () => (await db.query<Record<string, unknown>>(
  `SELECT prerequisite_decision AS decision, prerequisite_decision_reason AS reason, prerequisite_decision_by AS by,
          prerequisite_decision_date::text AS date, prerequisite_decision_questionnaire_id AS questionnaire FROM training_participants`)).rows[0];
const surveyRow = async () => (await db.query<Record<string, unknown>>(
  "SELECT etat, date_validation_formateur IS NOT NULL AS dated, necessite_validation_formateur AS pending FROM questionnaire_besoins")).rows[0];
const today = async () => (await db.query<{ d: string }>("SELECT (now() AT TIME ZONE 'Europe/Paris')::date::text AS d")).rows[0].d;

describe("set_prerequisite_decision", () => {
  it("« Valider le dossier » enregistre la décision et la validation formateur ensemble", async () => {
    const { rows } = await call("admis", "  Anime des ateliers depuis 3 ans  ", true);
    expect(await row()).toEqual({ decision: "admis", reason: "Anime des ateliers depuis 3 ans", by: "Emmanuelle Durand", date: await today(), questionnaire: survey });
    expect(await surveyRow()).toEqual({ etat: "valide_formateur", dated: true, pending: false });
    expect(rows[0].r).toMatchObject({ survey_validated: true, previous_decision: null });
    const logs = (await db.query<{ user_id: string; recipient_email: string; details: Record<string, unknown> }>("SELECT * FROM activity_logs")).rows;
    expect(logs).toHaveLength(1);
    expect(logs[0]).toMatchObject({ user_id: staff, recipient_email: "anne@example.org" });
    expect(logs[0].details).toMatchObject({ decision: "admis", automatic: false, survey_validated: true, questionnaire_id: survey, source: "app" });
  });

  it("« Tracer la décision » sur un dossier déjà validé n'enregistre que la décision", async () => {
    await db.exec("UPDATE questionnaire_besoins SET etat='valide_formateur', date_validation_formateur='2026-12-01', necessite_validation_formateur=false");
    const { rows } = await call("reoriente", "Niveau insuffisant, orientée vers l'initiation");
    expect((await row()).decision).toBe("reoriente");
    expect((await row()).questionnaire).toBe(survey);
    expect(rows[0].r).toMatchObject({ survey_validated: false });
    expect((await db.query<{ d: string }>("SELECT date_validation_formateur::date::text AS d FROM questionnaire_besoins")).rows[0].d).toBe("2026-12-01");
  });

  it("sans demande de validation, le dossier reste « complete »", async () => {
    await call("refuse", "Prérequis non remplis");
    expect((await surveyRow()).etat).toBe("complete");
  });

  it("refuse une décision sans motif ou inconnue, sans rien écrire", async () => {
    await expect(call("admis", "   ", true)).rejects.toThrow(/motif/);
    await expect(call("peut-etre", "x", true)).rejects.toThrow(/invalide/);
    expect((await row()).decision).toBeNull();
    expect((await surveyRow()).etat).toBe("complete");
    expect((await db.query("SELECT 1 FROM activity_logs")).rows).toHaveLength(0);
  });

  it("ignore un nom d'auteur fourni par une personne connectée", async () => {
    await call("admis", "ok", false, "Quelqu'un d'autre");
    expect((await row()).by).toBe("Emmanuelle Durand");
  });

  it("retombe sur l'adresse de connexion quand le profil n'a pas de nom", async () => {
    await db.exec("DELETE FROM profiles");
    await call("admis", "ok");
    expect((await row()).by).toBe("emma");
  });

  it("refuse une personne sans accès aux formations et un appel sans session", async () => {
    await as(outsider);
    await expect(call("admis", "ok")).rejects.toThrow(/Accès refusé/);
    await as(null, "anon");
    await expect(call("admis", "ok")).rejects.toThrow(/Accès refusé/);
    expect((await row()).decision).toBeNull();
  });

  it("appel serveur (assistant) : auteur obligatoire, trace « mcp », décision précédente renvoyée", async () => {
    await call("admis", "première décision");
    await as(null, "service_role");
    await expect(call("refuse", "x")).rejects.toThrow(/décideur/);
    const { rows } = await call("refuse", "Finalement refusée", false, "Romain Couturier");
    expect(rows[0].r).toMatchObject({ previous_decision: "admis", decided_by: "Romain Couturier" });
    const last = (await db.query<{ details: Record<string, unknown> }>("SELECT details FROM activity_logs")).rows.at(-1)!;
    expect(last.details).toMatchObject({ source: "mcp", previous_decision: "admis", previous_reason: "première décision" });
  });

  it("participant inconnu : erreur", async () => {
    await expect(db.query("SELECT set_prerequisite_decision($1,'admis','ok')", ["00000000-0000-4000-8000-0000000000ff"])).rejects.toThrow(/introuvable/);
  });

  it("droits d'exécution : jamais anonyme", async () => {
    const { rows } = await db.query<{ anon: boolean; auth: boolean; svc: boolean }>(
      `SELECT has_function_privilege('anon', p.oid, 'EXECUTE') AS anon, has_function_privilege('authenticated', p.oid, 'EXECUTE') AS auth,
              has_function_privilege('service_role', p.oid, 'EXECUTE') AS svc FROM pg_proc p WHERE proname = 'set_prerequisite_decision'`);
    expect(rows[0]).toEqual({ anon: false, auth: true, svc: true });
  });
});
