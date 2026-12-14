import { capacityLimit, isSessionFull } from "../_shared/training-capacity.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { renderCatalogEmail, escapeEmailValue as escE } from "../_shared/editable-email.ts";
import { corsHeaders, handleCorsPreflightIfNeeded, createErrorResponse, createJsonResponse } from "../_shared/cors.ts";
import { sendEmail } from "../_shared/resend.ts";
import { getBccList } from "../_shared/bcc-settings.ts";
import { getSigniticSignature } from "../_shared/signitic.ts";
import { verifyAuth } from "../_shared/supabase-client.ts";

const SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

Deno.serve(async (req) => {
  const preflight = handleCorsPreflightIfNeeded(req);
  if (preflight) return preflight;

  const authHeader = req.headers.get("Authorization") ?? "";
  const isServiceRole = authHeader === `Bearer ${SERVICE_ROLE_KEY}`;
  if (!isServiceRole) {
    const user = await verifyAuth(authHeader);
    if (!user) return createErrorResponse("Unauthorized", 401);
  }


  try {
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    const { trainingId } = await req.json();
    if (!trainingId) return createErrorResponse("trainingId is required", 400);

    // Find communication manager by app_settings
    const { data: setting } = await supabase
      .from("app_settings")
      .select("setting_value")
      .eq("setting_key", "communication_manager_user_id")
      .maybeSingle();

    if (!setting?.setting_value) {
      console.log("No communication manager configured in settings, skipping notification");
      return createJsonResponse({ skipped: true, reason: "no_communication_manager_configured" });
    }

    const { data: commManager } = await supabase
      .from("profiles")
      .select("email, first_name, last_name")
      .eq("user_id", setting.setting_value)
      .maybeSingle();

    if (!commManager?.email) {
      return createJsonResponse({ skipped: true, reason: "no_email_for_manager" });
    }

    const managerEmails = [commManager.email];

    // Fetch training details
    const { data: training, error: tErr } = await supabase
      .from("trainings")
      .select("training_name, start_date, end_date, location, max_participants, client_name, is_cancelled, session_type, format_formation, session_format")
      .eq("id", trainingId)
      .single();

    if (tErr || !training) return createErrorResponse("Training not found", 404);

    if (training.is_cancelled) {
      return createJsonResponse({ skipped: true, reason: "training_is_cancelled" });
    }

    // Une formation en ligne ou permanente n'a pas de capacité : jamais d'alerte « session complète ».
    if (capacityLimit(training) === null) {
      return createJsonResponse({ skipped: true, reason: "no_capacity_limit" });
    }

    // Count participants (hors personnes repositionnées vers une autre session)
    const { count } = await supabase
      .from("training_participants")
      .select("id", { count: "exact", head: true })
      .eq("training_id", trainingId)
      .is("repositioned_to_training_id", null);

    if (!isSessionFull(training, count ?? 0)) {
      return createJsonResponse({ skipped: true, reason: "session_not_full" });
    }

    const bccList = await getBccList();
    let signature = "";
    try { signature = await getSigniticSignature(); } catch (_) { /* ignore */ }

    const startDate = training.start_date
      ? new Date(training.start_date).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" })
      : "Non définie";

    const managerFirstName = commManager.first_name || ""; 

    const cell = 'style="padding: 8px; border: 1px solid #e5e7eb;"';
    const sfRendered = await renderCatalogEmail(supabase, "session_full_notification", {
      vars: { first_name: managerFirstName || null, training_name: training.training_name, start_date: startDate },
      blocks: {
        session_table: `<table style="border-collapse: collapse; margin: 16px 0; width: 100%;">
          <tr><td ${cell}><strong>Formation</strong></td><td ${cell}>${escE(training.training_name)}</td></tr>
          <tr><td ${cell}><strong>Date</strong></td><td ${cell}>${startDate}</td></tr>
          <tr><td ${cell}><strong>Lieu</strong></td><td ${cell}>${escE(training.location || "—")}</td></tr>
          <tr><td ${cell}><strong>Participants</strong></td><td ${cell}>${count} / ${training.max_participants}</td></tr>
        </table>`,
      },
    });
    const html = `<div style="font-family: Arial, sans-serif; max-width: 600px;"><h2 style="color: #10b981;">🎉 Session complète !</h2>${sfRendered.html}${signature}</div>`;

    const result = await sendEmail({
      to: managerEmails,
      subject: sfRendered.subject,
      html,
      bcc: bccList,
      _trainingId: trainingId,
      _emailType: "session_full_notification",
    });

    return createJsonResponse({ success: result.success, recipientEmails: managerEmails });
  } catch (error: unknown) {
    console.error("Error in notify-session-full:", error);
    return createErrorResponse(error instanceof Error ? error.message : "Internal error");
  }
});
