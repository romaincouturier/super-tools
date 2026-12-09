// Rattrapage : récupère le corps des emails entrants stockés sans contenu
// (les webhooks Resend `email.received` ne transportent que les métadonnées).
import { serve } from "https://deno.land/std@0.190.0/http/server.ts";

import {
  createErrorResponse,
  extendCorsHeaders,
  handleCorsPreflightIfNeeded,
} from "../_shared/cors.ts";
import { getSupabaseClient, verifyAuth } from "../_shared/supabase-client.ts";
import * as inbound from "../_shared/resend-inbound-content.ts";
import { describeNoticeIngest, ingestTenderEmailNotices } from "../_shared/tender-email-notices.ts";
import { matchTenderRecipient, recordTenderOutcome } from "../_shared/tender-inbound.ts";
import { describeAlertOutcome } from "../_shared/tender-tools.ts";
import { ingestPlaceAlert, isPlaceAlert } from "../_shared/tender-place.ts";

const corsHeaders = extendCorsHeaders({});

/**
 * Le corps du mail rend enfin les avis lisibles : on rejoue le filtrage sur
 * son contenu. Une alerte AWS contient une dizaine d'avis, la fiche créée à
 * l'arrivée n'en portait que le sujet.
 */
async function syncTenderBody(
  supabase: ReturnType<typeof getSupabaseClient>,
  email: { id: string; message_id: string | null; subject?: string | null; from_email?: string | null; to_email?: string | null },
  text: string | null,
  html: string | null,
) {
  const body = text || html;
  if (!body) return null;

  // Seuls les mails de veille AO portent une trace de traitement.
  const { data: setting } = await supabase.from("app_settings")
    .select("setting_value").eq("setting_key", "tender_inbound_email").maybeSingle();
  const place = isPlaceAlert(email.subject, email.from_email);
  const isTender = place || matchTenderRecipient([email.to_email ?? ""], setting?.setting_value).matched;

  try {
    // PLACE : tableau HTML, une opportunité par consultation.
    if (place) {
      const result = await ingestPlaceAlert(supabase, {
        id: email.id, subject: email.subject ?? null, from: email.from_email ?? null, body: html || text,
      });
      if (result.notices > 0) {
        await recordTenderOutcome(supabase, email.id, {
          ok: result.errors.length === 0,
          note: `Veille AO : ${describeAlertOutcome(result.created, result.notices, "consultations PLACE retenues")}` +
            (result.errors.length ? `, erreurs : ${result.errors.join("; ")}` : ""),
        });
        return result;
      }
    }

    const result = await ingestTenderEmailNotices(supabase, {
      id: email.id,
      messageId: email.message_id,
      subject: email.subject ?? null,
      from: email.from_email ?? null,
      body,
    });
    if (isTender) {
      await recordTenderOutcome(supabase, email.id, {
        ok: true, note: `Veille AO : ${describeNoticeIngest(email.subject, result)}`,
      });
    }
    return result;
  } catch (error) {
    if (isTender) {
      await recordTenderOutcome(supabase, email.id, {
        ok: false,
        note: `Veille AO : échec du traitement (${error instanceof Error ? error.message : String(error)})`,
      });
    }
    throw error;
  }
}


serve(async (req) => {
  const corsResponse = handleCorsPreflightIfNeeded(req);
  if (corsResponse) return corsResponse;

  try {
    // Accès admin (JWT) ou maintenance (secret partagé).
    const maintenanceSecret = Deno.env.get("INBOUND_REFETCH_SECRET");
    const providedSecret = req.headers.get("x-refetch-secret");
    const viaSecret = !!maintenanceSecret && providedSecret === maintenanceSecret;

    if (!viaSecret) {
      const user = await verifyAuth(req);
      if (!user) {
        return createErrorResponse("Non autorisé", 401, { fn: "refetch-inbound-emails" });
      }
      const authed = getSupabaseClient();
      const { data: isAdmin } = await authed.rpc("is_admin", { _user_id: user.id });
      if (!isAdmin) {
        return createErrorResponse("Non autorisé", 403, { fn: "refetch-inbound-emails" });
      }
    }

    const supabase = getSupabaseClient();
    const body = await req.json().catch(() => ({}));
    const targetId: string | undefined = body?.id;


    const columns = "id, message_id, subject, from_email, to_email, text_body, html_body";
    let query = supabase
      .from("inbound_emails")
      .select(columns)
      .order("received_at", { ascending: false })
      .limit(50);

    if (targetId) query = supabase
      .from("inbound_emails")
      .select(columns)
      .eq("id", targetId);

    const { data: emails, error } = await query;
    if (error) throw error;

    const results: {
      id: string;
      updated: boolean;
      reason?: string;
      // deno-lint-ignore no-explicit-any
      tenders?: any;
    }[] = [];

    for (const email of emails || []) {
      if (email.text_body || email.html_body) {
        const tenders = await syncTenderBody(supabase, email, email.text_body, email.html_body);
        results.push({ id: email.id, updated: false, reason: "déjà rempli", tenders });
        continue;
      }
      const content = await inbound.fetchReceivedEmailContent(email.message_id);
      if (!content || (!content.text && !content.html)) {
        results.push({
          id: email.id,
          updated: false,
          reason: inbound.lastFetchError ?? "contenu indisponible",
        });
        continue;
      }
      const { error: updateError } = await supabase
        .from("inbound_emails")
        .update({
          text_body: content.text,
          html_body: content.html,
          headers: content.headers,
          attachments: content.attachments,
        })
        .eq("id", email.id);
      let tenders = null;
      if (!updateError) {
        tenders = await syncTenderBody(supabase, email, content.text, content.html);
      }
      results.push({ id: email.id, updated: !updateError, reason: updateError?.message, tenders });
    }


    return new Response(JSON.stringify({ success: true, results }), {
      status: 200,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Erreur interne";
    return createErrorResponse(message, 500, { cause: error, fn: "refetch-inbound-emails" });
  }
});
