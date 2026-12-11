import { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import fs from "node:fs";

let db: PGlite;
const free = "00000000-0000-0000-0000-0000000000a1";
const paid = "00000000-0000-0000-0000-0000000000a2";
const draft = "00000000-0000-0000-0000-0000000000a3";

beforeAll(async () => {
  db = await PGlite.create();
  await db.exec(`CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
    CREATE TABLE lms_courses (id uuid PRIMARY KEY, status text, access_type text);
    CREATE TABLE lms_modules (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), course_id uuid, title text, position int, is_special_section boolean NOT NULL DEFAULT false, created_at timestamptz DEFAULT now());
    CREATE TABLE lms_lessons (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), module_id uuid, title text, content_html text);`);
  const file = fs.readdirSync("drizzle/migrations").filter((n) => n.endsWith(".sql")).sort().reverse()
    .map((n) => fs.readFileSync(`drizzle/migrations/${n}`, "utf8"))
    .find((sql) => /FUNCTION public\.get_academy_course_outline\(/i.test(sql));
  if (!file) throw new Error("Migration de get_academy_course_outline introuvable");
  await db.exec(file);
  await db.exec(`
    INSERT INTO lms_courses VALUES ('${free}','published','gratuit'), ('${paid}','published','payant'), ('${draft}','draft','gratuit');
    INSERT INTO lms_modules (id, course_id, title, position, is_special_section) VALUES
      ('00000000-0000-0000-0000-0000000000b2','${free}','Deuxième',1,false),
      ('00000000-0000-0000-0000-0000000000b1','${free}','Premier',0,false),
      ('00000000-0000-0000-0000-0000000000b3','${free}','Ressources',2,true),
      ('00000000-0000-0000-0000-0000000000b4','${paid}','Module payant',0,false),
      ('00000000-0000-0000-0000-0000000000b5','${draft}','Module brouillon',0,false);
    INSERT INTO lms_lessons (module_id, title, content_html) VALUES
      ('00000000-0000-0000-0000-0000000000b1','L1','<p>secret</p>'), ('00000000-0000-0000-0000-0000000000b2','L2','<p>secret</p>'),
      ('00000000-0000-0000-0000-0000000000b2','L3','<p>secret</p>'), ('00000000-0000-0000-0000-0000000000b3','Bonus','<p>secret</p>'),
      ('00000000-0000-0000-0000-0000000000b4','P1','<p>secret</p>'), ('00000000-0000-0000-0000-0000000000b5','D1','<p>secret</p>');
    REVOKE ALL ON lms_courses, lms_modules, lms_lessons FROM anon;`);
}, 60_000);
afterAll(async () => { await db?.close(); });

async function outline(courseId: string) {
  await db.exec("SET ROLE anon");
  try {
    return (await db.query<{ o: { modules: { title: string; position: number }[]; lesson_count: number } }>(
      "SELECT public.get_academy_course_outline($1) AS o", [courseId])).rows[0].o;
  } finally { await db.exec("RESET ROLE"); }
}

describe("get_academy_course_outline : sommaire public d'un cours", () => {
  it("visiteur non connecté, cours gratuit publié : modules dans l'ordre, sans section spéciale, leçons comptées", async () => {
    const o = await outline(free);
    expect(o.modules).toEqual([{ title: "Premier", position: 0 }, { title: "Deuxième", position: 1 }]);
    expect(o.lesson_count).toBe(3);
  });
  it("ne renvoie jamais de titre ni de contenu de leçon", async () => {
    const text = JSON.stringify(await outline(free));
    expect(text).not.toMatch(/secret|L1|L2|Bonus/);
  });
  it.each([["payant publié", paid], ["gratuit en brouillon", draft], ["inconnu", "00000000-0000-0000-0000-0000000000ff"]])(
    "cours %s : rien", async (_label, id) => {
      expect(await outline(id)).toEqual({ modules: [], lesson_count: 0 });
    });
});
