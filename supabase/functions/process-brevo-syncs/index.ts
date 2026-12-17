import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { handleCorsPreflightIfNeeded, createErrorResponse, createJsonResponse } from "../_shared/cors.ts";
import { getSupabaseClient, verifyAuth } from "../_shared/supabase-client.ts";
import { hasManagedCronCredential, isCronOrServiceRole } from "../_shared/cron-auth.ts";
import { parisHour, runDailyBrevoRetry, supabaseDailyRetryPorts, type PermanentFailure } from "../_shared/brevo-list-sync.ts";
import { escapeHtml, sendEmail } from "../_shared/resend.ts";
import { getBccList, getSenderEmail } from "../_shared/email-settings.ts";
import { renderCatalogEmail } from "../_shared/editable-email.ts";

const RUN_HOUR_PARIS = 6;

/** Signalement interne des échecs définitifs, par le mail d'alerte de l'équipe (comme les sauvegardes). */
async function reportFailures(failures: PermanentFailure[]): Promise<boolean> {
  const to = await getSenderEmail();
  const rows = failures.map((f) => `<tr>
    <td style="padding:4px 8px;border:1px solid #e5e7eb;">${escapeHtml(f.email)}</td>
    <td style="padding:4px 8px;border:1px solid #e5e7eb;">${f.reason === "paid_customer" ? "Client·es" : f.reason === "newsletter" ? "Newsletter" : "Cours"} (liste ${f.list_id})</td>
    <td style="padding:4px 8px;border:1px solid #e5e7eb;">${f.attempts}</td>
    <td style="padding:4px 8px;border:1px solid #e5e7eb;">${f.last_attempt_at ? new Date(f.last_attempt_at).toLocaleString("fr-FR", { timeZone: "Europe/Paris" }) : ""}</td>
    <td style="padding:4px 8px;border:1px solid #e5e7eb;">${escapeHtml(f.last_error ?? "")}</td>
  </tr>`).join("");
  const table = `<table style="border-collapse:collapse;font-size:14px;">
    <tr><th align="left" style="padding:4px 8px;">E-mail</th><th align="left" style="padding:4px 8px;">Liste</th><th align="left" style="padding:4px 8px;">Tentatives</th><th align="left" style="padding:4px 8px;">Dernière tentative</th><th align="left" style="padding:4px 8px;">Dernière erreur</th></tr>
    ${rows}
  </table>`;
  const rendered = await renderCatalogEmail(getSupabaseClient(), "brevo_sync_failure_alert", {
    vars: { count: String(failures.length) }, blocks: { failures_table: table },
  });
  const result = await sendEmail({
    to,
    bcc: (await getBccList()).filter((e) => e !== to),
    subject: rendered.subject,
    html: `<div style="text-align:left">${rendered.html}</div>`,
    _emailType: "brevo_sync_failure_alert",
  });
  return result.success === true;
}

/**
 * Reprise des ajouts aux listes Brevo jamais aboutis (`brevo_list_syncs`).
 * Planifiée deux fois par jour en UTC et n'agit qu'à 6 h, heure de Paris, été
 * comme hiver. Un appel interne ou un administrateur connecté la lance à toute
 * heure ; `include_permanent: true` rejoue aussi les échecs définitifs.
 */
serve(async (req: Request) => {
  const preflight = handleCorsPreflightIfNeeded(req);
  if (preflight) return preflight;

  try {
    const supabase = getSupabaseClient();
    const scheduled = await hasManagedCronCredential(req);
    let authorized = scheduled || (await isCronOrServiceRole(req));
    if (!authorized) {
      const user = await verifyAuth(req.headers.get("Authorization"));
      if (user) {
        const admin = await supabase.rpc("is_admin", { _user_id: user.id });
        if (admin.error) throw admin.error;
        authorized = admin.data === true;
      }
    }
    if (!authorized) return createErrorResponse("Non autorisé", 401);
    if (scheduled && parisHour(new Date()) !== RUN_HOUR_PARIS) {
      return createJsonResponse({ success: true, skipped: "hors_horaire" });
    }

    const body = await req.json().catch(() => null);
    const counts = await runDailyBrevoRetry(supabaseDailyRetryPorts(supabase, reportFailures), {
      includePermanent: !scheduled && body?.include_permanent === true,
    });
    return createJsonResponse({ success: true, ...counts });
  } catch (error) {
    return createErrorResponse(error instanceof Error ? error.message : "Erreur inconnue", 500, {
      cause: error, fn: "process-brevo-syncs",
    });
  }
});
