import { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import fs from "node:fs";
import { readFunctionSql } from "./helpers/db";

let db: PGlite;
const first = "00000000-0000-0000-0000-000000000001";
const second = "00000000-0000-0000-0000-000000000002";
const third = "00000000-0000-0000-0000-000000000003";

beforeAll(async () => {
  db = await PGlite.create();
  await db.exec(`CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
    CREATE TABLE tender_opportunities (
      id uuid PRIMARY KEY, dedup_key text, status text, created_at timestamptz,
      duplicate_of uuid REFERENCES tender_opportunities(id)
    );`);
  const migration = fs.readdirSync("drizzle/migrations").filter((name) => name.endsWith(".sql"))
    .sort().reverse().map((name) => fs.readFileSync(`drizzle/migrations/${name}`, "utf8"))
    .find((sql) => /CREATE OR REPLACE FUNCTION public\.link_tender_duplicates\(/i.test(sql));
  const definition = migration?.match(/CREATE OR REPLACE FUNCTION public\.link_tender_duplicates\([\s\S]*?\$function\$;/i)?.[0]
    ?? readFunctionSql("20260803160000_tender_opportunities.sql", "link_tender_duplicates");
  await db.exec(definition);
  const source = migration ?? fs.readFileSync("supabase/migrations/20260803160000_tender_opportunities.sql", "utf8");
  const grants = source.match(/^(?:REVOKE|GRANT).*public\.link_tender_duplicates\(\).*;$/gm);
  if (!grants?.length) throw new Error("Droits de link_tender_duplicates introuvables");
  await db.exec(grants.join("\n"));
}, 60_000);
afterAll(async () => { await db?.close(); });
beforeEach(async () => { await db.exec("RESET ROLE; DELETE FROM tender_opportunities"); });

async function add(id: string, status: string, day: number, duplicate: string | null = null, key: string | null = "same-tender") {
  await db.query(`INSERT INTO tender_opportunities VALUES ($1,$2,$3,$4,$5)`,
    [id, key, status, `2026-12-${String(day).padStart(2, "0")}T09:00:00Z`, duplicate]);
}
async function link() {
  return (await db.query<{ touched: number }>("SELECT link_tender_duplicates() AS touched")).rows[0].touched;
}
async function visible(status: string) {
  return (await db.query<{ id: string }>("SELECT id FROM tender_opportunities WHERE status=$1 AND duplicate_of IS NULL ORDER BY id", [status])).rows.map((row) => row.id);
}

describe("Dédoublonnage des appels d’offres", () => {
  it("garde l'avis retenu visible même si l'alerte écartée est plus ancienne", async () => {
    await add(first, "filtered_out", 1);
    await add(second, "to_review", 2);
    await link();
    expect(await visible("to_review")).toEqual([second]);
    expect((await db.query("SELECT duplicate_of FROM tender_opportunities WHERE id=$1", [first])).rows[0].duplicate_of).toBe(second);
  });
  it("libère la nouvelle référence et supprime les cycles lors d'un recalcul", async () => {
    await add(first, "filtered_out", 1);
    await add(second, "to_review", 2, first);
    await add(third, "to_review", 3, first);
    expect(await link()).toBe(3);
    expect(await visible("to_review")).toEqual([second]);
    expect((await db.query("SELECT duplicate_of FROM tender_opportunities WHERE id=$1", [third])).rows[0].duplicate_of).toBe(second);
    expect(await link()).toBe(0);
  });
  it("garde une référence repêchable si toutes les copies sont écartées", async () => {
    await add(first, "filtered_out", 1);
    await add(second, "filtered_out", 2);
    await link();
    expect(await visible("filtered_out")).toEqual([first]);
  });
  it("conserve l'ordre historique et les décisions humaines entre avis non écartés", async () => {
    await add(first, "no_go", 1);
    await add(second, "to_review", 2);
    await link();
    expect(await visible("no_go")).toEqual([first]);
    expect((await db.query("SELECT status FROM tender_opportunities ORDER BY id")).rows.map((row) => row.status)).toEqual(["no_go", "to_review"]);
  });
  it("départage les dates égales par identifiant et ignore les clés absentes", async () => {
    await add(second, "to_review", 1);
    await add(first, "to_review", 1);
    await add(third, "to_review", 1, null, null);
    await link();
    expect(await visible("to_review")).toEqual([first, third]);
  });
  it("refuse l'appel aux rôles publics et conserve l'accès du service", async () => {
    for (const role of ["anon", "authenticated"]) {
      await db.exec(`SET ROLE ${role}`);
      await expect(link()).rejects.toThrow(/permission denied/);
      await db.exec("RESET ROLE");
    }
    await db.exec("SET ROLE service_role");
    expect(await link()).toBe(0);
  });
});