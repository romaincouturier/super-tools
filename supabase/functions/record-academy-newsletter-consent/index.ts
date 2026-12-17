import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { z } from "https://esm.sh/zod@3.25.76";
import { handleCorsPreflightIfNeeded, createErrorResponse, createJsonResponse } from "../_shared/cors.ts";
import { getSupabaseClient, verifyAuth } from "../_shared/supabase-client.ts";
import { NEWSLETTER_CONSENT_ORIGINS } from "../_shared/academy-newsletter-consent.ts";
import { recordNewsletterConsent, runAfterResponse, runBrevoSync, supabaseCustomerPorts } from "../_shared/brevo-list-sync.ts";

const Body = z.object({
  courseId: z.string().uuid(),
  granted: z.boolean(),
  origin: z.enum(NEWSLETTER_CONSENT_ORIGINS),
});

/**
 * Réponse de la personne connectée à la case newsletter d'un cours gratuit
 * relié à une liste Brevo. L'adresse vient du jeton vérifié : on ne répond que
 * pour soi. La preuve est enregistrée ici ; l'ajout à Brevo part après la
 * réponse et ne peut ni bloquer ni ralentir l'inscription.
 */
serve(async (req: Request) => {
  const preflight = handleCorsPreflightIfNeeded(req);
  if (preflight) return preflight;

  const user = await verifyAuth(req);
  if (!user?.email) return createErrorResponse("Unauthorized", 401);

  try {
    const parsed = Body.safeParse(await req.json().catch(() => null));
    if (!parsed.success) return createJsonResponse({ error: parsed.error.flatten().fieldErrors }, 400);

    const supabase = getSupabaseClient();
    const customerPorts = supabaseCustomerPorts(supabase);
    const { store } = customerPorts;
    const result = await recordNewsletterConsent({
      ...customerPorts,
      async course(courseId) {
        const { data, error } = await supabase.from("lms_courses").select("id, title, access_type, brevo_list_id").eq("id", courseId).maybeSingle();
        if (error) throw error;
        return data;
      },
      async enrolled(courseId, email) {
        const { data, error } = await supabase.from("lms_enrollments").select("id")
          .eq("course_id", courseId).eq("learner_email", email).in("status", ["active", "completed"]).limit(1);
        if (error) throw error;
        return (data?.length ?? 0) > 0;
      },
      async saveConsent(row) {
        const { error } = await supabase.from("academy_newsletter_consents").insert(row);
        if (error?.code === "23505") return false;
        if (error) throw error;
        return true;
      },
    }, { email: user.email, userId: user.id, courseId: parsed.data.courseId, granted: parsed.data.granted, origin: parsed.data.origin });

    if (result.status === "not_offered") return createErrorResponse("Cette formation ne propose pas la newsletter", 400);
    if (result.status === "not_enrolled") return createErrorResponse("Inscription à la formation introuvable", 409);

    if (result.status === "recorded" && result.syncs.length > 0) {
      const syncs = result.syncs;
      // Après la réponse, l'un après l'autre (la newsletter crée le contact). Un échec est repris par la tâche quotidienne.
      await runAfterResponse((async () => {
        for (const sync of syncs) await runBrevoSync(store, sync);
      })());
    }
    return createJsonResponse({ success: true, recorded: result.status === "recorded" });
  } catch (error) {
    return createErrorResponse(error instanceof Error ? error.message : "Erreur inconnue", 500, {
      cause: error, fn: "record-academy-newsletter-consent",
    });
  }
});
