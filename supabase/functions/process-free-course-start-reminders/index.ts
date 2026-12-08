import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import {
  handleCorsPreflightIfNeeded,
  createErrorResponse,
  createJsonResponse,
  getSigniticSignature,
  getSupabaseClient,
  sendEmail,
} from "../_shared/mod.ts";
import { getBccList } from "../_shared/email-settings.ts";
import { getAppUrls } from "../_shared/app-urls.ts";
import { verifyAuth } from "../_shared/supabase-client.ts";
import { hasManagedCronCredential, isCronOrServiceRole } from "../_shared/cron-auth.ts";
import { ctaButton, renderCatalogEmail } from "../_shared/editable-email.ts";
import { wrapEmailHtml } from "../_shared/templates.ts";
import {
  formatCourseDuration,
  isStartReminderDue,
  START_REMINDER_DELAY_DAYS,
  START_REMINDER_EMAIL_TYPE,
} from "../_shared/free-course-start-reminder.ts";

/**
 * Rappel de démarrage des formations gratuites de l'Academy (ST-2026-0277).
 * Un seul email par inscription, 2 jours après, si aucune leçon n'a été
 * ouverte ; activé formation par formation (lms_courses.start_reminder_since),
 * jamais rétroactif. `{ "dry_run": true }` liste sans rien envoyer ni écrire.
 */
const MAX_PER_RUN = 40;
const CHUNK = 100;

// deno-lint-ignore no-explicit-any
async function emailsWith(supabase: any, table: string, courseId: string, emails: string[], lessonOnly: boolean): Promise<Set<string>> {
  const found = new Set<string>();
  for (let i = 0; i < emails.length; i += CHUNK) {
    let query = supabase.from(table).select("learner_email").eq("course_id", courseId).in("learner_email", emails.slice(i, i + CHUNK));
    if (lessonOnly) query = query.not("lesson_id", "is", null);
    const { data, error } = await query;
    if (error) throw error;
    for (const row of data ?? []) found.add(String(row.learner_email).toLowerCase());
  }
  return found;
}

// deno-lint-ignore no-explicit-any
async function buildReminder(supabase: any, course: any, email: string, appUrl: string, durations: Map<string, number>) {
  if (!durations.has(course.id)) {
    let minutes = Number(course.estimated_duration_minutes ?? 0);
    if (!(minutes > 0)) {
      const { data: modules } = await supabase.from("lms_modules").select("id").eq("course_id", course.id);
      // deno-lint-ignore no-explicit-any
      const moduleIds = (modules ?? []).map((m: any) => m.id);
      const { data: lessons } = moduleIds.length
        ? await supabase.from("lms_lessons").select("estimated_minutes").in("module_id", moduleIds)
        : { data: [] };
      // deno-lint-ignore no-explicit-any
      minutes = (lessons ?? []).reduce((sum: number, l: any) => sum + Number(l.estimated_minutes ?? 0), 0);
    }
    durations.set(course.id, minutes);
  }
  const { data: profile } = await supabase.from("learner_profiles").select("first_name").eq("email", email).maybeSingle();
  return await renderCatalogEmail(supabase, START_REMINDER_EMAIL_TYPE, {
    formal: false,
    vars: {
      first_name: profile?.first_name?.trim() || null,
      course_name: course.title,
      duration: formatCourseDuration(durations.get(course.id)),
    },
    blocks: {
      course_button: ctaButton(
        "Commencer la formation",
        `${appUrl}/lms/${encodeURIComponent(course.id)}/home?email=${encodeURIComponent(email)}`,
      ),
    },
  });
}

serve(async (req) => {
  const corsResponse = handleCorsPreflightIfNeeded(req);
  if (corsResponse) return corsResponse;

  try {
    const body = await req.json().catch(() => ({}));
    const dryRun = body?.dry_run === true;
    const supabase = getSupabaseClient();

    // Envoi réel : planification gérée ou appel interne uniquement. Un
    // administrateur connecté ne peut demander qu'un essai à blanc.
    // Exemplaire de test : un administrateur connecté le reçoit à sa propre
    // adresse, sans copie cachée ni trace de rappel ; personne d'autre.
    if (typeof body?.test_course_id === "string") {
      // Destinataire : toujours un compte administrateur. Appel interne :
      // l'adresse demandée doit être celle d'un administrateur ; sinon, la
      // personne connectée ne peut viser que sa propre adresse.
      const wanted = String(body?.test_to ?? "").trim().toLowerCase();
      let adminId: string | null = null;
      if (await isCronOrServiceRole(req, "ELEARNING_CRON_SECRET")) {
        // Simple recherche d'identifiant : le droit est vérifié par is_admin plus bas.
        const lookup = await supabase.from("profiles").select("user_id").eq("email", wanted).maybeSingle();
        if (lookup.error) throw lookup.error;
        adminId = lookup.data?.user_id ?? null;
      } else {
        const user = await verifyAuth(req.headers.get("Authorization"));
        if (user && String(user.email ?? "").trim().toLowerCase() === wanted) adminId = user.id;
      }
      if (!wanted || !adminId) return createErrorResponse("Non autorisé", 401);
      const admin = await supabase.rpc("is_admin", { _user_id: adminId });
      if (admin.error) throw admin.error;
      if (admin.data !== true) return createErrorResponse("Non autorisé", 401);
      const own = wanted;
      const { data: course, error: courseError } = await supabase.from("lms_courses")
        .select("id, title, estimated_duration_minutes").eq("id", body.test_course_id).maybeSingle();
      if (courseError) throw courseError;
      if (!course) return createErrorResponse("Formation introuvable", 404);
      const { subject, html } = await buildReminder(supabase, course, own, (await getAppUrls()).app_url, new Map());
      const result = await sendEmail({
        to: [own],
        subject: `[TEST] ${subject}`,
        html: wrapEmailHtml(html, await getSigniticSignature()),
        _emailType: START_REMINDER_EMAIL_TYPE,
      });
      return createJsonResponse({ success: result.success, test: true, to: own, subject, error: result.success ? undefined : result.error }, result.success ? 200 : 502);
    }

    let authorized = (await hasManagedCronCredential(req)) || (await isCronOrServiceRole(req, "ELEARNING_CRON_SECRET"));
    if (!authorized && dryRun) {
      const user = await verifyAuth(req.headers.get("Authorization"));
      if (user) {
        const admin = await supabase.rpc("is_admin", { _user_id: user.id });
        if (admin.error) throw admin.error;
        authorized = admin.data === true;
      }
    }
    if (!authorized) return createErrorResponse("Non autorisé", 401);

    const now = new Date();
    const cutoff = new Date(now.getTime() - START_REMINDER_DELAY_DAYS * 24 * 3600_000).toISOString();

    const { data: courses, error: coursesError } = await supabase
      .from("lms_courses")
      .select("id, title, access_type, status, estimated_duration_minutes, start_reminder_since")
      .eq("access_type", "gratuit")
      .eq("status", "published")
      .not("start_reminder_since", "is", null);
    if (coursesError) throw coursesError;

    const due: { enrollmentId: string; email: string; course: any }[] = [];
    for (const course of courses ?? []) {
      const { data: enrollments, error } = await supabase
        .from("lms_enrollments")
        .select("id, learner_email, enrolled_at, status, completion_percentage")
        .eq("course_id", course.id)
        .eq("status", "active")
        .gte("enrolled_at", course.start_reminder_since)
        .lte("enrolled_at", cutoff)
        .order("enrolled_at", { ascending: true });
      if (error) throw error;
      if (!enrollments?.length) continue;

      const reminded = new Set<string>();
      for (let i = 0; i < enrollments.length; i += CHUNK) {
        const { data, error: remindedError } = await supabase
          .from("lms_start_reminders")
          .select("enrollment_id")
          .in("enrollment_id", enrollments.slice(i, i + CHUNK).map((e: any) => e.id));
        if (remindedError) throw remindedError;
        for (const row of data ?? []) reminded.add(row.enrollment_id);
      }
      const emails = enrollments.map((e: any) => String(e.learner_email).toLowerCase());
      const progressed = await emailsWith(supabase, "lms_progress", course.id, emails, false);
      const viewed = await emailsWith(supabase, "lms_page_views", course.id, emails, true);

      for (const enrollment of enrollments) {
        const email = String(enrollment.learner_email).toLowerCase();
        const facts = { alreadyReminded: reminded.has(enrollment.id), openedLesson: progressed.has(email) || viewed.has(email) };
        if (isStartReminderDue(course, enrollment, facts, now)) due.push({ enrollmentId: enrollment.id, email, course });
      }
    }

    if (dryRun) {
      const byCourse: Record<string, number> = {};
      for (const item of due) byCourse[item.course.title] = (byCourse[item.course.title] ?? 0) + 1;
      return createJsonResponse({ success: true, dry_run: true, courses: (courses ?? []).map((c: any) => c.title), due: due.length, by_course: byCourse });
    }
    if (due.length === 0) return createJsonResponse({ success: true, due: 0, sent: 0, failed: 0 });

    const appUrl = (await getAppUrls()).app_url;
    const signature = await getSigniticSignature();
    const bcc = await getBccList();
    const durations = new Map<string, number>();
    let sent = 0;
    let failed = 0;

    for (const item of due.slice(0, MAX_PER_RUN)) {
      const course = item.course;
      // Réservation avant envoi : la clé primaire garantit un seul rappel par
      // inscription, même si deux exécutions se chevauchent.
      const { error: claimError } = await supabase.from("lms_start_reminders").insert({
        enrollment_id: item.enrollmentId, course_id: course.id, learner_email: item.email,
      });
      if (claimError) {
        if (claimError.code !== "23505") console.error("Réservation du rappel impossible:", claimError.message);
        continue;
      }

      const { subject, html } = await buildReminder(supabase, course, item.email, appUrl, durations);

      const result = await sendEmail({
        to: [item.email],
        bcc,
        subject,
        html: wrapEmailHtml(html, signature),
        _emailType: START_REMINDER_EMAIL_TYPE,
        idempotencyKey: `${START_REMINDER_EMAIL_TYPE}-${item.enrollmentId}`,
      });

      // Échec : la ligne reste, avec l'erreur et sans date d'envoi. Pas de
      // nouvel essai automatique, pour ne jamais risquer un doublon.
      const { error: markError } = await supabase.from("lms_start_reminders")
        .update(result.success ? { sent_at: new Date().toISOString() } : { error_message: result.error ?? "Envoi refusé" })
        .eq("enrollment_id", item.enrollmentId);
      if (markError) console.error("Suivi du rappel non enregistré:", markError.message);
      if (result.success) sent++;
      else { failed++; console.error(`Rappel de démarrage non envoyé (inscription ${item.enrollmentId}):`, result.error); }

      await new Promise((r) => setTimeout(r, 400));
    }

    return createJsonResponse({ success: true, due: due.length, sent, failed });
  } catch (error: unknown) {
    console.error("Error in process-free-course-start-reminders:", error);
    return createErrorResponse(error instanceof Error ? error.message : "Unknown error", 500);
  }
});
