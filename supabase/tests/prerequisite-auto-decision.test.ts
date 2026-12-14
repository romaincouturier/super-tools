import { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import fs from "node:fs";
import {
  AUTO_PREREQUISITE_DECISION_BY,
  AUTO_PREREQUISITE_DECISION_REASON,
  computePrerequisiteStatus,
} from "../functions/_shared/prerequisite-status";

let db: PGlite;
const training = "00000000-0000-4000-8000-000000000001";
const freeTraining = "00000000-0000-4000-8000-000000000002";
const participant = "00000000-0000-4000-8000-0000000000a1";
const freeParticipant = "00000000-0000-4000-8000-0000000000a2";
const survey = "00000000-0000-4000-8000-0000000000b1";
const prerequisites = ["Savoir dessiner", "Avoir une tablette"];

beforeAll(async () => {
  db = await PGlite.create();
  await db.exec(`CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
    CREATE TABLE trainings (id uuid PRIMARY KEY, prerequisites text[], no_prerequisites boolean NOT NULL DEFAULT false);
    CREATE TABLE training_participants (
      id uuid PRIMARY KEY, training_id uuid, email text,
      prerequisite_decision text, prerequisite_decision_reason text, prerequisite_decision_date date, prerequisite_decision_by text
    );
    CREATE TABLE questionnaire_besoins (
      id uuid PRIMARY KEY, training_id uuid, participant_id uuid, etat text,
      modalites_preferences jsonb, date_soumission timestamptz
    );
    CREATE TABLE activity_logs (action_type text NOT NULL, recipient_email text NOT NULL, details jsonb);`);
  await db.exec(fs.readFileSync("drizzle/migrations/0116_auto_prerequisite_decision.sql", "utf8"));
}, 60_000);
afterAll(async () => { await db?.close(); });
beforeEach(async () => {
  await db.exec("RESET ROLE; DELETE FROM activity_logs; DELETE FROM training_participants; DELETE FROM questionnaire_besoins; DELETE FROM trainings;");
  await db.query("INSERT INTO trainings VALUES ($1,$2,false), ($3,$4,true)", [training, prerequisites, freeTraining, ["Aucun prérequis"]]);
  await db.query("INSERT INTO training_participants (id, training_id, email) VALUES ($1,$2,'anne@example.org'), ($3,$4,'paul@example.org')",
    [participant, training, freeParticipant, freeTraining]);
});

const allYes = { "Savoir dessiner": "oui", "Avoir une tablette": "oui" };
async function open(answers: unknown, opts: { id?: string; trainingId?: string; participantId?: string } = {}) {
  await db.query("INSERT INTO questionnaire_besoins VALUES ($1,$2,$3,'en_cours',$4,null)",
    [opts.id ?? survey, opts.trainingId ?? training, opts.participantId ?? participant, answers === null ? null : JSON.stringify(answers)]);
}
async function complete(id = survey) {
  await db.query("UPDATE questionnaire_besoins SET etat='complete', date_soumission=now() WHERE id=$1", [id]);
}
async function decision(id = participant) {
  return (await db.query<Record<string, unknown>>(
    `SELECT prerequisite_decision AS decision, prerequisite_decision_reason AS reason, prerequisite_decision_by AS by,
            prerequisite_decision_date::text AS date, prerequisite_decision_questionnaire_id AS questionnaire
     FROM training_participants WHERE id=$1`, [id])).rows[0];
}
const logs = async () => (await db.query<{ details: Record<string, unknown> }>("SELECT details FROM activity_logs WHERE action_type='prerequisite_decision_recorded'")).rows;

describe("Décision de prérequis automatique à la fin du questionnaire", () => {
  it("n'enregistre rien tant que le questionnaire n'est pas terminé", async () => {
    await open(allYes);
    expect((await decision()).decision).toBeNull();
  });

  it("enregistre « admis » avec motif, date du jour, auteur et questionnaire en preuve quand tout est déclaré rempli", async () => {
    await open(allYes);
    await complete();
    const today = (await db.query<{ d: string }>("SELECT (now() AT TIME ZONE 'Europe/Paris')::date::text AS d")).rows[0].d;
    expect(await decision()).toEqual({
      decision: "admis", reason: AUTO_PREREQUISITE_DECISION_REASON, by: AUTO_PREREQUISITE_DECISION_BY, date: today, questionnaire: survey,
    });
    const [log] = await logs();
    expect(log.details).toMatchObject({ automatic: true, catch_up: false, questionnaire_id: survey, participant_id: participant, answers: allYes });
  });

  it.each([
    ["un prérequis à « non »", { "Savoir dessiner": "oui", "Avoir une tablette": "non" }],
    ["un prérequis à « partiellement »", { "Savoir dessiner": "partiellement", "Avoir une tablette": "oui" }],
    ["une réponse manquante", { "Savoir dessiner": "oui" }],
    ["aucune réponse par prérequis", null],
  ])("ne décide pas à la place du formateur avec %s", async (_label, answers) => {
    await open(answers);
    await complete();
    expect((await decision()).decision).toBeNull();
    expect(await logs()).toHaveLength(0);
  });

  it("ne touche pas aux formations sans prérequis", async () => {
    await open({ "Aucun prérequis": "oui" }, { trainingId: freeTraining, participantId: freeParticipant });
    await complete();
    expect((await decision(freeParticipant)).decision).toBeNull();
  });

  it("n'écrase jamais une décision déjà prise", async () => {
    await db.query("UPDATE training_participants SET prerequisite_decision='refuse', prerequisite_decision_reason='Niveau insuffisant', prerequisite_decision_by='Romain Couturier', prerequisite_decision_date='2026-12-01' WHERE id=$1", [participant]);
    await open(allYes);
    await complete();
    expect(await decision()).toMatchObject({ decision: "refuse", by: "Romain Couturier", questionnaire: null });
  });

  it("accepte la décision « refusé » et refuse une valeur inconnue", async () => {
    await db.query("UPDATE training_participants SET prerequisite_decision='refuse' WHERE id=$1", [participant]);
    expect((await decision()).decision).toBe("refuse");
    await expect(db.query("UPDATE training_participants SET prerequisite_decision='inconnu' WHERE id=$1", [participant])).rejects.toThrow();
  });

  it("rattrape un questionnaire déjà complet, une seule fois", async () => {
    await db.exec("ALTER TABLE questionnaire_besoins DISABLE TRIGGER trg_questionnaire_auto_prerequisite_decision");
    await open(allYes);
    await complete();
    await db.exec("ALTER TABLE questionnaire_besoins ENABLE TRIGGER trg_questionnaire_auto_prerequisite_decision");
    const run = async () => (await db.query<{ done: boolean }>("SELECT apply_auto_prerequisite_decision($1, true) AS done", [survey])).rows[0].done;
    expect(await run()).toBe(true);
    expect(await run()).toBe(false);
    expect((await decision()).decision).toBe("admis");
    expect((await logs())[0].details.catch_up).toBe(true);
  });

  it("suit la même règle que le statut affiché à l'équipe", async () => {
    const cases: Array<[string[] | null, boolean, unknown]> = [
      [prerequisites, false, allYes], [prerequisites, false, { "Savoir dessiner": "oui" }], [prerequisites, true, allYes],
      [[], false, {}], [null, false, allYes], [prerequisites, false, null], [prerequisites, false, ["oui"]],
      [prerequisites, false, { "Savoir dessiner": "oui", "Avoir une tablette": "partiellement" }],
    ];
    for (const [list, none, answers] of cases) {
      const { rows } = await db.query<{ met: boolean }>("SELECT prerequisites_declared_met($1::text[], $2, $3::jsonb) AS met",
        [list, none, answers === null ? null : JSON.stringify(answers)]);
      expect(rows[0].met).toBe(computePrerequisiteStatus({ prerequisites: list, noPrerequisites: none, answers }) === "valides");
    }
  });

  it("n'est appelable ni par un visiteur ni par un compte connecté", async () => {
    for (const role of ["anon", "authenticated"]) {
      const { rows } = await db.query<{ ok: boolean }>("SELECT has_function_privilege($1, 'apply_auto_prerequisite_decision(uuid, boolean)', 'EXECUTE') AS ok", [role]);
      expect(rows[0].ok).toBe(false);
    }
  });
});
