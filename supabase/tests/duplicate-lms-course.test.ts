import { describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import ts from "typescript";
import { isStaffUser } from "../functions/_shared/cron-auth.ts";

const source = ts.transpileModule(readFileSync("supabase/functions/duplicate-lms-course/index.ts", "utf8")
  .replace(/^import[\s\S]*?from ["'][^"']+["'];\s*/gm, ""), {
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.None },
}).outputText;

async function duplicate(role: "anon" | "learner" | "admin" | "staff" | "error", mode = "full") {
  let handler: ((req: Request) => Promise<Response>) | undefined;
  const insert = vi.fn();
  const from = vi.fn((table: string) => {
    if (table === "user_module_access") {
      return { select: () => ({ eq: () => ({ limit: async () => ({
        data: role === "staff" ? [{ module: "lms" }] : [],
        error: role === "error" ? { message: "Unavailable" } : null,
      }) }) }) };
    }
    const query: Record<string, unknown> = {};
    for (const method of ["select", "eq", "in"]) query[method] = () => query;
    query.order = async () => ({ data: [] });
    query.then = (resolve: (value: unknown) => unknown) => Promise.resolve({ data: [] }).then(resolve);
    query.single = async () => ({ data: { id: "original", title: "Cours" } });
    query.insert = (value: unknown) => {
      insert(table, value);
      return { select: () => ({ single: async () => ({ data: { id: "copy" } }) }) };
    };
    return query;
  });
  const admin = {
    rpc: async () => ({ data: role === "admin", error: role === "error" ? { message: "Unavailable" } : null }),
    from,
  };
  new Function("serve", "corsHeaders", "handleCorsPreflightIfNeeded", "verifyAuth", "getSupabaseClient", "isStaffUser", source)(
    (fn: typeof handler) => { handler = fn; }, {}, () => null,
    async () => role === "anon" ? null : { id: role }, () => admin, isStaffUser,
  );
  if (!handler) throw new Error("Missing handler");
  const response = await handler(new Request("http://localhost/duplicate", {
    method: "POST", body: JSON.stringify({ courseId: "original", mode }),
  }));
  return { response, insert, from };
}

describe("Duplication de cours réservée à l’équipe", () => {
  it.each(["admin", "staff"] as const)("accepte %s et crée une copie brouillon", async (role) => {
    const result = await duplicate(role);
    expect(result.response.status).toBe(200);
    expect(await result.response.json()).toEqual({ success: true, newCourseId: "copy" });
    expect(result.insert).toHaveBeenCalledWith("lms_courses", { title: "Copie de Cours", status: "draft" });
  });
  it.each(["structure", "full"])("refuse un apprenant connecté en mode %s sans lire ni écrire de cours", async (mode) => {
    const result = await duplicate("learner", mode);
    expect(result.response.status).toBe(403);
    expect(await result.response.json()).toEqual({ error: "La duplication de cours est réservée à l’équipe." });
    expect(result.from.mock.calls.map(([table]) => table)).toEqual(["user_module_access"]);
    expect(result.insert).not.toHaveBeenCalled();
  });
  it("refuse sans connexion avant toute lecture ou écriture", async () => {
    const result = await duplicate("anon");
    expect(result.response.status).toBe(401);
    expect(result.from).not.toHaveBeenCalled();
    expect(result.insert).not.toHaveBeenCalled();
  });
  it("refuse si les droits ne peuvent pas être vérifiés", async () => {
    const result = await duplicate("error");
    expect(result.response.status).toBe(403);
    expect(result.insert).not.toHaveBeenCalled();
  });
});