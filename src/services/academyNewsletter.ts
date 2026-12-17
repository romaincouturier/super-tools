import { supabase } from "@/integrations/supabase/client";
import { invokeEdge } from "@/lib/invokeEdge";
import type { NewsletterConsentOrigin } from "@/lib/academyNewsletter";

export type NewsletterConsentInput = { courseId: string; granted: boolean; origin: NewsletterConsentOrigin };

/** Enregistre la réponse à la case newsletter ; le serveur garde la preuve et prévient Brevo. */
export function recordNewsletterConsent(input: NewsletterConsentInput) {
  return invokeEdge<{ success: boolean; recorded: boolean }>("record-academy-newsletter-consent", input);
}

/** La personne a-t-elle déjà répondu à la case newsletter pour ce cours ? */
export async function hasAnsweredNewsletterConsent(courseId: string, email: string): Promise<boolean> {
  const { data, error } = await supabase.from("academy_newsletter_consents")
    .select("id").eq("course_id", courseId).eq("email", email.trim().toLowerCase()).limit(1);
  if (error) throw error;
  return (data?.length ?? 0) > 0;
}
