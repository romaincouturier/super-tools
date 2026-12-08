import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.4";
import {
  createErrorResponse,
  createJsonResponse,
  handleCorsPreflightIfNeeded,
} from "../_shared/cors.ts";
import { isStrongPassword, weakPasswordBody } from "../_shared/password-policy.ts";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL");
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function validationError(error: unknown): Response | null {
  const authError = error as { name?: string; code?: string; message?: string } | null;
  const message = authError?.message?.toLowerCase() ?? "";
  const code = authError?.code ?? "";
  if (authError?.name === "AuthWeakPasswordError" || code === "weak_password" || message.includes("password") && /weak|easy to guess|at least|too short|too long|invalid|characters|length/.test(message)) {
    return createJsonResponse(weakPasswordBody(), 400);
  }
  if (["email_exists", "user_already_exists"].includes(code) || /already|registered|exists/.test(message)) {
    return createErrorResponse("already_exists", 409);
  }
  if (code === "email_address_invalid" || message.includes("email") && /invalid|validate/.test(message)) {
    return createErrorResponse("invalid_email", 400);
  }
  return null;
}

serve(async (req) => {
  const preflight = handleCorsPreflightIfNeeded(req);
  if (preflight) return preflight;

  try {
    if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
      return createErrorResponse("Configuration serveur indisponible", 500, { fn: "create-academy-account" });
    }
    const body = await req.json() as {
      email?: string;
      password?: string;
      firstName?: string;
      lastName?: string;
    };
    const email = body.email?.trim().toLowerCase() ?? "";
    const password = body.password ?? "";
    const firstName = body.firstName?.trim() ?? "";
    const lastName = body.lastName?.trim() ?? "";

    if (!isValidEmail(email)) return createErrorResponse("invalid_email", 400);
    // Même règle que le formulaire, contrôlée ici : un appel direct à la
    // fonction ne doit pas créer de compte avec un mot de passe simple.
    if (!isStrongPassword(password)) return createJsonResponse(weakPasswordBody(), 400);
    if (!firstName || !lastName) return createErrorResponse("Veuillez renseigner votre prénom et votre nom.", 400);

    const admin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    // Le prénom et le nom alimentent l'espace apprenant (learner_profiles) et
    // la page de création du mot de passe, qui les préremplit.
    const fullName = `${firstName} ${lastName}`;
    // Le choix des formations se fait après la création du compte (écran
    // /academy/choisir-mes-formations, via enroll-academy-courses) : cette
    // fonction ne fait plus que créer le compte.
    const { data: created, error: createError } = await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { first_name: firstName, last_name: lastName, full_name: fullName, role: "learner" },
    });

    if (createError) {
      const expected = validationError(createError);
      if (expected) return expected;
      return createErrorResponse(createError.message, 500, { cause: createError, fn: "create-academy-account" });
    }

    const { error: profileError } = await admin
      .from("learner_profiles")
      .upsert(
        { email, first_name: firstName, last_name: lastName, updated_at: new Date().toISOString() },
        { onConflict: "email" },
      );
    if (profileError) {
      return createErrorResponse(profileError.message, 500, { cause: profileError, fn: "create-academy-account" });
    }

    // Mot de passe choisi à l'inscription : le mail d'accès suivant ne doit pas
    // lui demander d'en créer un.
    if (created.user?.id) {
      await admin
        .from("user_security_metadata")
        .upsert({ user_id: created.user.id, password_set: true }, { onConflict: "user_id" });
    }

    return createJsonResponse({ success: true, email });
  } catch (error) {
    const expected = validationError(error);
    if (expected) return expected;
    return createErrorResponse(error instanceof Error ? error.message : "Erreur inconnue", 500, {
      cause: error,
      fn: "create-academy-account",
    });
  }
});
