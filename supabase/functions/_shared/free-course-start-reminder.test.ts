import { describe, expect, it, vi } from "vitest";

vi.mock("./resend.ts", () => ({ escapeHtml: (s: string) => s.replace(/</g, "&lt;").replace(/>/g, "&gt;") }));
import { formatCourseDuration, isStartReminderDue, START_REMINDER_EMAIL_TYPE } from "./free-course-start-reminder.ts";
import { EDITABLE_EMAIL_DEFAULTS } from "./editable-email-defaults.ts";
import { processTemplate } from "./templates.ts";

const now = new Date("2026-12-12T09:00:00.000Z");
const course = { access_type: "gratuit", status: "published", start_reminder_since: "2026-12-08T20:00:00.000Z" };
const enrollment = { enrolled_at: "2026-12-10T08:00:00.000Z", status: "active", completion_percentage: 0 };
const fresh = { alreadyReminded: false, openedLesson: false };

describe("isStartReminderDue", () => {
  it("envoie 2 jours après l'inscription si aucune leçon n'a été ouverte", () => {
    expect(isStartReminderDue(course, enrollment, fresh, now)).toBe(true);
  });
  it("attend que les 2 jours soient écoulés", () => {
    expect(isStartReminderDue(course, { ...enrollment, enrolled_at: "2026-12-10T09:00:01.000Z" }, fresh, now)).toBe(false);
  });
  it("n'envoie rien si la personne a déjà commencé", () => {
    expect(isStartReminderDue(course, enrollment, { ...fresh, openedLesson: true }, now)).toBe(false);
    expect(isStartReminderDue(course, { ...enrollment, completion_percentage: "14" }, fresh, now)).toBe(false);
  });
  it("n'envoie jamais de second rappel", () => {
    expect(isStartReminderDue(course, enrollment, { ...fresh, alreadyReminded: true }, now)).toBe(false);
  });
  it("n'est pas rétroactif : une inscription antérieure à l'activation est ignorée", () => {
    expect(isStartReminderDue(course, { ...enrollment, enrolled_at: "2026-12-08T19:59:59.000Z" }, fresh, now)).toBe(false);
  });
  it("respecte l'option par formation et se limite aux formations gratuites publiées", () => {
    expect(isStartReminderDue({ ...course, start_reminder_since: null }, enrollment, fresh, now)).toBe(false);
    expect(isStartReminderDue({ ...course, access_type: "payant" }, enrollment, fresh, now)).toBe(false);
    expect(isStartReminderDue({ ...course, status: "draft" }, enrollment, fresh, now)).toBe(false);
  });
});

describe("email de rappel", () => {
  const tu = EDITABLE_EMAIL_DEFAULTS[START_REMINDER_EMAIL_TYPE];
  const render = (vars: Record<string, string | null>) =>
    processTemplate(tu.content.tu, vars, true);

  it("formate la durée", () => {
    expect(formatCourseDuration(35)).toBe("35 minutes");
    expect(formatCourseDuration(60)).toBe("1 h");
    expect(formatCourseDuration(90)).toBe("1 h 30");
    expect(formatCourseDuration(0)).toBeNull();
  });
  it("porte le nom de la formation, sa durée et le bouton du cours, en tutoiement inclusif, sans SuperTools", () => {
    const text = render({ first_name: "Marie", course_name: "La météo intérieure", duration: "35 minutes" });
    expect(processTemplate(tu.subject.tu, { course_name: "La météo intérieure" }, false))
      .toBe("« La météo intérieure » t'attend sur SuperTilt Academy");
    expect(text).toContain("Bonjour Marie,");
    expect(text).toContain("Tu t'es inscrit·e à la formation gratuite « La météo intérieure »");
    expect(text).toContain("environ 35 minutes");
    expect(tu.content.tu).toContain("{{course_button}}");
    expect(`${tu.subject.tu}${tu.content.tu}${tu.subject.vous}${tu.content.vous}`).not.toMatch(/supertools/i);
  });
  it("omet la durée inconnue et le prénom absent", () => {
    const text = render({ first_name: null, course_name: "Cours", duration: null });
    expect(text).toContain("Bonjour,");
    expect(text).not.toContain("environ");
  });
});

describe("ton du rappel de démarrage", () => {
  it("part au vouvoiement, avec le texte « vous » du modèle inchangé", async () => {
    const { START_REMINDER_EMAIL_TYPE, START_REMINDER_FORMAL } = await import("./free-course-start-reminder.ts");
    const { renderCatalogEmail } = await import("./editable-email.ts");
    // Aucun modèle personnalisé en base : le texte par défaut du catalogue s'applique.
    const noCustomTemplate = { from: () => ({ select: () => ({ in: async () => ({ data: [] }) }) }) };
    const { subject, html } = await renderCatalogEmail(noCustomTemplate, START_REMINDER_EMAIL_TYPE, {
      formal: START_REMINDER_FORMAL,
      vars: { first_name: "Léa", course_name: "Premiers pas en pensée visuelle", duration: "35 minutes" },
      blocks: { course_button: "<p>bouton</p>" },
    });
    expect(START_REMINDER_FORMAL).toBe(true);
    expect(subject).toBe("« Premiers pas en pensée visuelle » vous attend sur SuperTilt Academy");
    expect(html).toContain("Vous vous êtes inscrit·e à la formation gratuite");
    expect(html).toContain("vous la suivez à votre rythme");
    expect(html).not.toMatch(/Tu t'es|t'attend|tu la suis/);
  });
});
