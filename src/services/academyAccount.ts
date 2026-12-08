import { supabase } from "@/integrations/supabase/client";
import { invokeEdge } from "@/lib/invokeEdge";

export type CreateAcademyAccountInput = {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
};

export class AcademyAccountExistsError extends Error {
  constructor() {
    super("Un compte existe déjà avec cette adresse. Connectez-vous ou utilisez « Mot de passe oublié » pour définir votre mot de passe.");
    this.name = "AcademyAccountExistsError";
  }
}

export class AcademyAccountValidationError extends Error {
  constructor(public readonly code: "weak_password" | "invalid_email") {
    super(code === "weak_password"
      ? "Ce mot de passe est trop courant ou ne respecte pas les règles de sécurité. Choisissez-en un autre, par exemple une phrase de plusieurs mots avec une majuscule, un chiffre et un symbole."
      : "Cette adresse email ne semble pas valide. Vérifiez-la et réessayez.");
    this.name = "AcademyAccountValidationError";
  }
}

export function isExpectedAcademyAccountError(error: unknown): boolean {
  return error instanceof AcademyAccountExistsError || error instanceof AcademyAccountValidationError;
}

export async function createAcademyAccount(input: CreateAcademyAccountInput) {
  try {
    return await invokeEdge<{ success: boolean; email: string }>("create-academy-account", input);
  } catch (error) {
    const response = (error as { context?: Response } | null)?.context;
    if (response instanceof Response && response.status === 409) {
      throw new AcademyAccountExistsError();
    }
    if (response instanceof Response && response.status === 400) {
      const body = await response.clone().json().catch(() => null) as { error?: string } | null;
      if (body?.error === "weak_password" || body?.error === "invalid_email") {
        throw new AcademyAccountValidationError(body.error);
      }
    }
    throw error;
  }
}

export async function hasExistingAcademyEnrollment(): Promise<boolean> {
  const { data: { user }, error: userError } = await supabase.auth.getUser();
  if (userError) throw userError;
  if (!user?.email) return false;
  const { data, error } = await supabase.from("lms_enrollments")
    .select("id").eq("learner_email", user.email.trim().toLowerCase())
    .in("status", ["active", "completed"]).limit(1);
  if (error) throw error;
  return (data?.length ?? 0) > 0;
}

/** La personne connectée est-elle déjà inscrite à cette formation ? */
export async function isEnrolledInAcademyCourse(courseId: string): Promise<boolean> {
  const { data: { user }, error: userError } = await supabase.auth.getUser();
  if (userError) throw userError;
  if (!user?.email) return false;
  const { data, error } = await supabase.from("lms_enrollments")
    .select("id").eq("learner_email", user.email.trim().toLowerCase()).eq("course_id", courseId)
    .in("status", ["active", "completed"]).limit(1);
  if (error) throw error;
  return (data?.length ?? 0) > 0;
}
