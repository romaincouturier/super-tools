import { useState } from "react";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useNewsletterConsent, useNewsletterPromptDue } from "@/hooks/useAcademyNewsletter";
import { ACADEMY_NEWSLETTER_CONSENT_TEXT } from "@/lib/academyNewsletter";

/**
 * Case newsletter proposée une seule fois sur l'accueil du cours aux personnes
 * inscrites sans passer par le formulaire. Rien n'est transmis sans case
 * cochée puis validée ; fermer l'encart vaut refus et ne le fait plus revenir.
 */
export default function NewsletterOptInCard({ courseId, email, enabled }: { courseId: string; email: string; enabled: boolean }) {
  const { data: due } = useNewsletterPromptDue(courseId, email, enabled);
  const consent = useNewsletterConsent();
  const [checked, setChecked] = useState(false);
  const [answered, setAnswered] = useState(false);
  if (!enabled || !due || answered) return null;

  const answer = (granted: boolean) => {
    setAnswered(true);
    consent.mutate({ courseId, granted, origin: "course_home" });
  };

  return (
    <aside className="academy-newsletter-optin" aria-label="Newsletter SuperTilt">
      <div className="academy-newsletter-optin-choice">
        <input id="course-newsletter-optin" type="checkbox" checked={checked} onChange={(event) => setChecked(event.target.checked)} />
        <label htmlFor="course-newsletter-optin">{ACADEMY_NEWSLETTER_CONSENT_TEXT}</label>
      </div>
      <Button type="button" variant="outline" size="sm" disabled={!checked} onClick={() => answer(true)}>Valider</Button>
      <Button type="button" variant="ghost" size="icon" aria-label="Fermer" className="academy-newsletter-optin-close" onClick={() => answer(false)}><X /></Button>
    </aside>
  );
}
