import { describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import ts from "typescript";
import { isStrongPassword, weakPasswordBody } from "../functions/_shared/password-policy.ts";

const source = ts.transpileModule(readFileSync("supabase/functions/create-academy-account/index.ts", "utf8")
  .replace(/^import[\s\S]*?from ["'][^"']+["'];\s*/gm, ""), {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.None },
  }).outputText;

async function request(createError: { message: string; name?: string; code?: string } | null, input: Record<string, unknown> = {}, thrown = false) {
  let handler: ((req: Request) => Promise<Response>) | undefined;
  const upsert = vi.fn().mockResolvedValue({ error: null });
  const createUser = vi.fn().mockResolvedValue({ data: { user: createError ? null : { id: "test-user" } }, error: createError });
  if (thrown) createUser.mockRejectedValue(createError);
  const errorResponse = vi.fn((error: string, status: number) => new Response(JSON.stringify({ error }), { status }));
  const from = vi.fn().mockReturnValue({ upsert });
  new Function("serve", "createClient", "Deno", "createErrorResponse", "createJsonResponse", "handleCorsPreflightIfNeeded", "isStrongPassword", "weakPasswordBody", source)(
    (fn: typeof handler) => { handler = fn; },
    () => ({ auth: { admin: { createUser } }, from }),
    { env: { get: () => "test-only" } },
    errorResponse,
    (body: unknown, status = 200) => new Response(JSON.stringify(body), { status }),
    () => null,
    isStrongPassword,
    weakPasswordBody,
  );
  if (!handler) throw new Error("Missing handler");
  const response = await handler(new Request("http://localhost/test", { method: "POST", body: JSON.stringify({ email: "existing@example.com", password: "TestOnly123!", firstName: "Changed", lastName: "Name", ...input }) }));
  return { response, from, upsert, createUser, errorResponse };
}

describe("Création Academy et profil existant", () => {
  it.each([
    { name: "AuthWeakPasswordError", message: "Password is known to be weak and easy to guess, please choose a different one." },
    { code: "weak_password", message: "Rejected" },
    { message: "Password should be at least 8 characters" },
    { message: "Password is too long" },
  ])("un refus de mot de passe renvoie 400 sans signalement serveur : %j", async (error) => {
    const result = await request(error);
    expect(result.response.status).toBe(400);
    expect(await result.response.json()).toEqual(weakPasswordBody());
    expect(result.errorResponse).not.toHaveBeenCalled();
    expect(result.from).not.toHaveBeenCalled();
  });
  it("intercepte aussi un AuthWeakPasswordError levé", async () => {
    const result = await request({ name: "AuthWeakPasswordError", message: "Rejected" }, {}, true);
    expect(result.response.status).toBe(400);
    expect(await result.response.json()).toEqual(weakPasswordBody());
    expect(result.from).not.toHaveBeenCalled();
  });
  it.each(["email_address_invalid", "email_exists", "user_already_exists"])("classe la validation auth %s sans 500", async (code) => {
    const result = await request({ code, message: "Rejected" });
    expect(result.response.status).toBe(code === "email_address_invalid" ? 400 : 409);
    expect(await result.response.json()).toEqual({ error: code === "email_address_invalid" ? "invalid_email" : "already_exists" });
    expect(result.from).not.toHaveBeenCalled();
  });
  it.each([
    [{ email: "not-an-email" }, "invalid_email"],
    [{ password: "short" }, "weak_password"],
  ])("refuse une saisie invalide avant createUser : %j", async (input, code) => {
    const result = await request(null, input);
    expect(result.response.status).toBe(400);
    expect(await result.response.json()).toMatchObject({ error: code });
    expect(result.createUser).not.toHaveBeenCalled();
  });
  it("conserve les vraies pannes en 500 avec leur cause", async () => {
    const error = { message: "Database error creating user" };
    const result = await request(error);
    expect(result.response.status).toBe(500);
    expect(result.errorResponse).toHaveBeenCalledWith(error.message, 500, { cause: error, fn: "create-academy-account" });
  });
  it("un doublon ne réécrit ni le nom existant ni son état de sécurité", async () => {
    const result = await request({ message: "User already registered" });
    expect(result.response.status).toBe(409);
    expect(result.from).not.toHaveBeenCalled();
    expect(result.upsert).not.toHaveBeenCalled();
  });
  it("une nouvelle identité réussie peut enregistrer son profil", async () => {
    const result = await request(null);
    expect(result.response.status).toBe(200);
    expect(result.from).toHaveBeenCalledWith("learner_profiles");
    expect(result.from).toHaveBeenCalledWith("user_security_metadata");
    expect(result.upsert).toHaveBeenCalledWith({ user_id: "test-user", password_set: true }, { onConflict: "user_id" });
  });
});