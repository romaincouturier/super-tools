import { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import fs from "node:fs";

/**
 * Lecture du contenu des cours par rôle. La migration qui pose les règles est
 * exécutée telle quelle sur un vrai Postgres (PGlite) : visiteur, compte
 * connecté non inscrit, inscrit·e, participant·e d'une session dont le cours
 * est le support, équipe.
 */
const MIGRATION = "drizzle/migrations/0113_lms_content_enrolled_only.sql";
const PAY = "00000000-0000-4000-8000-000000000001";
const INTRA = "00000000-0000-4000-8000-000000000002";
const FREE = "00000000-0000-4000-8000-000000000003";
const DRAFT = "00000000-0000-4000-8000-000000000004";
const CONTENT_TABLES = [
  "lms_modules", "lms_lessons", "lms_lesson_blocks", "lms_quizzes",
  "lms_quiz_questions", "lms_assignments", "lms_forums",
];

let db: PGlite;

function communityCourseIdsSql(): string {
  const source = fs.readFileSync("drizzle/migrations/0039_community_themes.sql", "utf8");
  const match = source.match(/CREATE OR REPLACE FUNCTION public\.learner_community_course_ids\(\)[\s\S]*?AS (\$[a-z_]*\$)[\s\S]*?\1\s*;/i);
  if (!match) throw new Error("learner_community_course_ids introuvable");
  return match[0];
}

type Who = { role: "anon" | "authenticated"; email?: string; staff?: boolean };

async function count(who: Who, table: string, where = "true"): Promise<number> {
  await db.exec("RESET ROLE");
  await db.query("SELECT set_config('test.email', $1, false)", [who.email ?? ""]);
  await db.query("SELECT set_config('test.staff', $1, false)", [who.staff ? "true" : "false"]);
  await db.exec(`SET ROLE ${who.role}`);
  try {
    const res = await db.query<{ n: number }>(`SELECT count(*)::int AS n FROM public.${table} WHERE ${where}`);
    return res.rows[0].n;
  } finally {
    await db.exec("RESET ROLE");
  }
}

async function courseIds(who: Who): Promise<string[]> {
  await db.exec("RESET ROLE");
  await db.query("SELECT set_config('test.email', $1, false)", [who.email ?? ""]);
  await db.query("SELECT set_config('test.staff', $1, false)", [who.staff ? "true" : "false"]);
  await db.exec(`SET ROLE ${who.role}`);
  try {
    const res = await db.query<{ id: string }>("SELECT id FROM public.lms_courses ORDER BY id");
    return res.rows.map((r) => r.id);
  } finally {
    await db.exec("RESET ROLE");
  }
}

beforeAll(async () => {
  db = await PGlite.create();
  await db.exec(`
    CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
    CREATE TABLE lms_courses (id uuid PRIMARY KEY, title text, status text DEFAULT 'draft', access_type text DEFAULT 'gratuit');
    CREATE TABLE lms_modules (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), course_id uuid REFERENCES lms_courses(id));
    CREATE TABLE lms_lessons (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), module_id uuid REFERENCES lms_modules(id));
    CREATE TABLE lms_lesson_blocks (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), lesson_id uuid REFERENCES lms_lessons(id));
    CREATE TABLE lms_quizzes (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), course_id uuid REFERENCES lms_courses(id));
    CREATE TABLE lms_quiz_questions (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), quiz_id uuid REFERENCES lms_quizzes(id));
    CREATE TABLE lms_assignments (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), course_id uuid REFERENCES lms_courses(id));
    CREATE TABLE lms_forums (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), course_id uuid REFERENCES lms_courses(id));
    CREATE TABLE lms_badges (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), name text);
    CREATE TABLE lms_enrollments (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), course_id uuid, learner_email text);
    CREATE TABLE trainings (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), supports_lms_course_id uuid);
    CREATE TABLE training_participants (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), training_id uuid, email text);

    -- Identité pilotée par le test (remplace le JWT et les tables de l'équipe).
    CREATE FUNCTION public.get_learner_email() RETURNS text LANGUAGE sql STABLE AS
      $stub$ SELECT NULLIF(current_setting('test.email', true), '') $stub$;
    CREATE FUNCTION public.is_staff_user() RETURNS boolean LANGUAGE sql STABLE AS
      $stub$ SELECT current_setting('test.staff', true) = 'true' $stub$;
  `);
  await db.exec(communityCourseIdsSql());

  const tables = ["lms_courses", ...CONTENT_TABLES, "lms_badges"];
  for (const t of tables) {
    await db.exec(`
      ALTER TABLE public.${t} ENABLE ROW LEVEL SECURITY;
      GRANT SELECT, INSERT, UPDATE, DELETE ON public.${t} TO anon, authenticated;
      CREATE POLICY staff_manage_all ON public.${t} FOR ALL TO authenticated
        USING (public.is_staff_user()) WITH CHECK (public.is_staff_user());
      -- Les anciennes règles ouvertes, que la migration doit retirer.
      CREATE POLICY anon_open_legacy ON public.${t} FOR SELECT TO anon USING (false);
    `);
  }
  await db.exec(`
    CREATE POLICY anon_read_modules ON public.lms_modules FOR SELECT TO anon USING (true);
    CREATE POLICY auth_read_modules ON public.lms_modules FOR SELECT TO authenticated USING (true);
    CREATE POLICY anon_read_lessons ON public.lms_lessons FOR SELECT TO anon USING (true);
    CREATE POLICY auth_read_lessons ON public.lms_lessons FOR SELECT TO authenticated USING (true);
    CREATE POLICY anon_read_lesson_blocks ON public.lms_lesson_blocks FOR SELECT TO anon USING (true);
    CREATE POLICY auth_read_lesson_blocks_published ON public.lms_lesson_blocks FOR SELECT TO authenticated USING (true);
    CREATE POLICY anon_read_quizzes ON public.lms_quizzes FOR SELECT TO anon USING (true);
    CREATE POLICY auth_read_quizzes ON public.lms_quizzes FOR SELECT TO authenticated USING (true);
    CREATE POLICY anon_read_quiz_questions ON public.lms_quiz_questions FOR SELECT TO anon USING (true);
    CREATE POLICY auth_read_quiz_questions ON public.lms_quiz_questions FOR SELECT TO authenticated USING (true);
    CREATE POLICY anon_read_assignments ON public.lms_assignments FOR SELECT TO anon USING (true);
    CREATE POLICY auth_read_assignments ON public.lms_assignments FOR SELECT TO authenticated USING (true);
    CREATE POLICY anon_read_forums ON public.lms_forums FOR SELECT TO anon USING (true);
    CREATE POLICY auth_read_forums ON public.lms_forums FOR SELECT TO authenticated USING (true);
    CREATE POLICY anon_read_badges ON public.lms_badges FOR SELECT TO anon USING (true);
    CREATE POLICY auth_read_badges ON public.lms_badges FOR SELECT TO authenticated USING (true);
    CREATE POLICY anon_read_published_courses ON public.lms_courses FOR SELECT TO anon USING (status = 'published');
    CREATE POLICY auth_read_published_courses ON public.lms_courses FOR SELECT TO authenticated USING (status = 'published');
  `);

  await db.exec(fs.readFileSync(MIGRATION, "utf8").replace(/--> statement-breakpoint/g, ""));

  await db.exec(`
    INSERT INTO lms_courses (id, title, status, access_type) VALUES
      ('${PAY}', 'Payant', 'published', 'payant'), ('${INTRA}', 'Intra', 'published', 'intra'),
      ('${FREE}', 'Gratuit', 'published', 'gratuit'), ('${DRAFT}', 'Brouillon', 'draft', 'gratuit');
    INSERT INTO lms_badges (name) VALUES ('Premier pas');
  `);
  for (const course of [PAY, INTRA, FREE, DRAFT]) {
    await db.exec(`
      WITH m AS (INSERT INTO lms_modules (course_id) VALUES ('${course}') RETURNING id),
           l AS (INSERT INTO lms_lessons (module_id) SELECT id FROM m RETURNING id),
           b AS (INSERT INTO lms_lesson_blocks (lesson_id) SELECT id FROM l RETURNING id),
           q AS (INSERT INTO lms_quizzes (course_id) VALUES ('${course}') RETURNING id),
           qq AS (INSERT INTO lms_quiz_questions (quiz_id) SELECT id FROM q RETURNING id),
           a AS (INSERT INTO lms_assignments (course_id) VALUES ('${course}') RETURNING id)
      INSERT INTO lms_forums (course_id) VALUES ('${course}');
    `);
  }
  await db.exec(`
    INSERT INTO lms_enrollments (course_id, learner_email) VALUES
      ('${PAY}', 'inscrite@example.com'), ('${DRAFT}', 'inscrite@example.com'), ('${FREE}', 'autre@example.com');
    WITH t AS (INSERT INTO trainings (supports_lms_course_id) VALUES ('${INTRA}') RETURNING id)
    INSERT INTO training_participants (training_id, email) SELECT id, 'Participante@Example.com' FROM t;
  `);
}, 60_000);

afterAll(async () => { await db?.close(); });

describe("contenu des cours : lecture par rôle", () => {
  it("un visiteur ne lit aucun contenu de cours ni aucun badge", async () => {
    for (const t of [...CONTENT_TABLES, "lms_badges"]) {
      expect(await count({ role: "anon" }, t), t).toBe(0);
    }
  });

  it("un visiteur ne voit que la fiche des cours publiés gratuits et payants", async () => {
    expect(await courseIds({ role: "anon" })).toEqual([PAY, FREE].sort());
  });

  it("un compte connecté non inscrit ne lit le contenu d'aucun cours où il n'est pas inscrit", async () => {
    const who: Who = { role: "authenticated", email: "autre@example.com" };
    expect(await count(who, "lms_modules", `course_id IN ('${PAY}', '${INTRA}', '${DRAFT}')`)).toBe(0);
    expect(await count(who, "lms_quizzes", `course_id <> '${FREE}'`)).toBe(0);
    for (const t of CONTENT_TABLES) expect(await count(who, t), t).toBe(1);
    expect(await courseIds(who)).toEqual([PAY, FREE].sort());
  });

  it("un compte connecté sans aucun rattachement ne lit rien", async () => {
    const who: Who = { role: "authenticated", email: "inconnu@example.com" };
    for (const t of CONTENT_TABLES) expect(await count(who, t), t).toBe(0);
  });

  it("une inscrite lit tout le contenu de son cours publié, et rien du cours repassé en brouillon", async () => {
    const who: Who = { role: "authenticated", email: "inscrite@example.com" };
    for (const t of CONTENT_TABLES) expect(await count(who, t), t).toBe(1);
    expect(await count(who, "lms_modules", `course_id = '${PAY}'`)).toBe(1);
    expect(await count(who, "lms_modules", `course_id = '${DRAFT}'`)).toBe(0);
  });

  it("une participante d'une session dont le cours est le support lit ce cours intra, sans ligne d'inscription", async () => {
    const who: Who = { role: "authenticated", email: "participante@example.com" };
    for (const t of CONTENT_TABLES) expect(await count(who, t), t).toBe(1);
    expect(await count(who, "lms_modules", `course_id = '${INTRA}'`)).toBe(1);
    expect(await courseIds(who)).toEqual([PAY, INTRA, FREE].sort());
  });

  it("l'équipe lit tout, brouillons compris", async () => {
    const who: Who = { role: "authenticated", email: "equipe@example.com", staff: true };
    for (const t of CONTENT_TABLES) expect(await count(who, t), t).toBe(4);
    expect(await courseIds(who)).toHaveLength(4);
  });

  it("lms_can_read_course répond comme les règles de lecture et reste fermé au visiteur", async () => {
    const ask = async (email: string, staff: boolean, course: string) => {
      await db.exec("RESET ROLE");
      await db.query("SELECT set_config('test.email', $1, false)", [email]);
      await db.query("SELECT set_config('test.staff', $1, false)", [staff ? "true" : "false"]);
      await db.exec("SET ROLE authenticated");
      try {
        return (await db.query<{ ok: boolean }>("SELECT public.lms_can_read_course($1) AS ok", [course])).rows[0].ok;
      } finally { await db.exec("RESET ROLE"); }
    };
    expect(await ask("inscrite@example.com", false, PAY)).toBe(true);
    expect(await ask("inscrite@example.com", false, FREE)).toBe(false);
    expect(await ask("inscrite@example.com", false, DRAFT)).toBe(false);
    expect(await ask("equipe@example.com", true, DRAFT)).toBe(true);

    await db.exec("SET ROLE anon");
    await expect(db.query("SELECT public.lms_can_read_course($1)", [PAY])).rejects.toThrow(/permission denied/i);
    await expect(db.query("SELECT * FROM public.lms_readable_course_ids()")).rejects.toThrow(/permission denied/i);
    await db.exec("RESET ROLE");
  });

  it("aucune règle de lecture anonyme ne subsiste sur le contenu des cours", async () => {
    const res = await db.query<{ tablename: string; policyname: string }>(
      `SELECT tablename, policyname FROM pg_policies
       WHERE schemaname = 'public' AND tablename = ANY($1) AND 'anon' = ANY(roles) AND qual <> 'false'`,
      [[...CONTENT_TABLES, "lms_badges"]],
    );
    expect(res.rows).toEqual([]);
  });
});
