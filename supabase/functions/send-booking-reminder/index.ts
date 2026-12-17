import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { getSenderFrom, getSenderEmail, getSenderName, getBccList } from "../_shared/email-settings.ts";
import { getSigniticSignature } from "../_shared/signitic.ts";
import { processTemplate } from "../_shared/templates.ts";
import { sendEmail } from "../_shared/resend.ts";
import { isConventionTask } from "../_shared/logistics-convention.ts";
import { pendingTripBookings, travelCoveredIds } from "../_shared/travel-trips.ts";
import { isGenericTravelItem, tripDatesLabel, type TravelTrip } from "../_shared/travel-rules.ts";

import { corsHeaders, handleCorsPreflightIfNeeded } from "../_shared/cors.ts";
import { formatDateFr as formatDate } from "../_shared/date-utils.ts";

interface ReminderResult {
  entity_type: "training" | "mission";
  entity_id: string;
  entity_name: string;
  recipient_email: string;
  success: boolean;
  error?: string;
}

interface BookingReminder {
  entityType: "training" | "mission";
  entityId: string;
  entityName: string;
  recipientEmail: string;
  recipientFirstName: string;
  location: string;
  clientName: string;
  startDate: string;
  daysUntil: number;
  bookingItems: string[];
  extraHtml?: string;
}

async function sendBookingReminderEmail(
  reminder: BookingReminder,
  resendApiKey: string,
  senderFrom: string,
  bccList: string[],
  signature: string,
  template: { subject: string; html_content: string } | null,
): Promise<ReminderResult> {
  const bookingText = reminder.bookingItems.join(" et ");
  const typeLabel = reminder.entityType === "training" ? "la formation" : "la mission";

  let subject: string;
  let htmlContent: string;

  if (template) {
    const vars = {
      first_name: reminder.recipientFirstName,
      entity_type: typeLabel,
      entity_name: reminder.entityName,
      start_date: formatDate(reminder.startDate),
      location: reminder.location,
      client_name: reminder.clientName,
      booking_items: bookingText,
      days_until: String(reminder.daysUntil),
      extra_html: reminder.extraHtml || "",
    };
    subject = processTemplate(template.subject, vars, false);
    const body = processTemplate(template.html_content, vars, false);
    htmlContent = body
      .split(/\n\n+/)
      .map((p: string) => `<p>${p.replace(/\n/g, "<br>")}</p>`)
      .join("") + "\n" + signature;
  } else {
    subject = `Rappel : Réservation pour ${typeLabel} "${reminder.entityName}"`;
    htmlContent = `
      <p>Bonjour ${reminder.recipientFirstName},</p>
      <p>Ceci est un rappel automatique concernant ${typeLabel} <strong>"${reminder.entityName}"</strong> prévue le <strong>${formatDate(reminder.startDate)}</strong> à <strong>${reminder.location}</strong> pour ${reminder.clientName}.</p>
      <p style="background-color: #fff3cd; border: 1px solid #ffc107; padding: 15px; border-radius: 4px;">
        <strong>⚠️ À réserver :</strong> ${bookingText}<br/>
        <em>${typeLabel.charAt(0).toUpperCase() + typeLabel.slice(1)} a lieu dans ${reminder.daysUntil} jour${reminder.daysUntil > 1 ? 's' : ''}.</em>
      </p>
      ${reminder.extraHtml || ''}
      <p>Merci de procéder à la réservation dès que possible et de cocher les cases correspondantes dans l'interface de gestion.</p>
      <p>Ce rappel sera envoyé chaque lundi jusqu'à ce que les réservations soient confirmées.</p>
      ${signature}
    `;
  }

  try {
    const result = await sendEmail({
      from: senderFrom,
      to: [reminder.recipientEmail],
      bcc: bccList,
      subject,
      html: htmlContent,
      _emailType: "booking_reminder",
    });

    if (!result.success) {
      console.error(`Resend error for ${reminder.entityType} ${reminder.entityId}:`, result.error);
      return {
        entity_type: reminder.entityType,
        entity_id: reminder.entityId,
        entity_name: reminder.entityName,
        recipient_email: reminder.recipientEmail,
        success: false,
        error: result.error,
      };
    }

    console.log(`Reminder sent for ${reminder.entityType} ${reminder.entityId} to ${reminder.recipientEmail}`);
    return {
      entity_type: reminder.entityType,
      entity_id: reminder.entityId,
      entity_name: reminder.entityName,
      recipient_email: reminder.recipientEmail,
      success: true,
    };
  } catch (error) {
    console.error(`Error sending reminder for ${reminder.entityType} ${reminder.entityId}:`, error);
    return {
      entity_type: reminder.entityType,
      entity_id: reminder.entityId,
      entity_name: reminder.entityName,
      recipient_email: reminder.recipientEmail,
      success: false,
      error: String(error),
    };
  }
}

/**
 * Pending logistics items per entity, from `logistics_checklist_items`
 * (the configurable checklist, source of truth since 2026-04).
 * Returns a Map: entityId -> pending labels. An entity present with an
 * empty array has a checklist with nothing pending. An entity absent from
 * the map has no checklist at all, so callers fall back to legacy columns.
 */
async function fetchPendingChecklists(
  supabase: any,
  entityType: "mission" | "training",
  entityIds: string[],
  // Formations exclues du BPF et de l'audit : pas de tâche convention.
  noConventionIds: Set<string> = new Set(),
  // Dossiers dont le train et l'hôtel sont suivis par les déplacements.
  travelCovered: Set<string> = new Set(),
): Promise<Map<string, string[]>> {
  const map = new Map<string, string[]>();
  if (entityIds.length === 0) return map;

  const { data: items, error } = await supabase
    .from("logistics_checklist_items")
    .select("entity_id, label, is_done, due_date, notify_days_before, legacy_field")
    .eq("entity_type", entityType)
    .in("entity_id", entityIds)
    // Les points d'un déplacement sont rappelés avec ce déplacement, sur sa propre date.
    .is("trip_id", null)
    .limit(2000);

  if (error) {
    console.error("Error fetching logistics checklist items:", error);
    return map;
  }

  const todayMs = new Date(new Date().toISOString().split("T")[0]).getTime();
  for (const it of (items || []) as any[]) {
    if (!map.has(it.entity_id)) map.set(it.entity_id, []);
    if (it.is_done) continue;
    if (noConventionIds.has(it.entity_id) && isConventionTask(it.label)) continue;
    // Train et hôtel génériques : suivis par les déplacements, pas rappelés deux fois.
    if (travelCovered.has(it.entity_id) && isGenericTravelItem(it)) continue;
    // Un item avec échéance et délai d'alerte n'est rappelé qu'une fois sa
    // fenêtre ouverte, comme dans _shared/daily-data-fetchers.ts.
    if (it.due_date && it.notify_days_before !== null && it.notify_days_before !== undefined) {
      const threshold = new Date(it.due_date).getTime() - it.notify_days_before * 24 * 60 * 60 * 1000;
      if (todayMs < threshold) continue;
    }
    map.get(it.entity_id)!.push(it.label);
  }
  return map;
}

serve(async (req) => {
  const corsResponse = handleCorsPreflightIfNeeded(req);
  if (corsResponse) return corsResponse;

  const cronSecret = Deno.env.get("CRON_SECRET");
  if (cronSecret && req.headers.get("x-cron-secret") !== cronSecret) {
    return new Response("Forbidden", { status: 403 });
  }

  try {
    const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY");
    if (!RESEND_API_KEY) {
      throw new Error("RESEND_API_KEY not configured");
    }

    const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
    const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

    const bccList = await getBccList();
    const signature = await getSigniticSignature();
    const senderFrom = await getSenderFrom();

    // Fetch booking_reminder template (use _tu since it's internal)
    const { data: bookingTemplate } = await supabase
      .from("email_templates")
      .select("subject, html_content")
      .eq("template_type", "booking_reminder_tu")
      .maybeSingle();

    const now = new Date();
    const threeMonthsFromNow = new Date(now);
    threeMonthsFromNow.setMonth(threeMonthsFromNow.getMonth() + 3);

    const results: ReminderResult[] = [];

    // Réservations à faire par déplacement, calculées sur la date de chaque déplacement
    // et non sur le début du dossier (une mission déjà commencée garde ses rappels).
    const todayIso = now.toISOString().split("T")[0];
    const tripBookings = await pendingTripBookings(supabase, todayIso, threeMonthsFromNow.toISOString().split("T")[0]);
    const tripLines = (type: "training" | "mission", id: string): string[] =>
      tripBookings
        .filter((b) => b.trip.entity_type === type && b.trip.entity_id === id)
        .map((b) => `déplacement ${tripDatesLabel(b.trip.start_date, b.trip.end_date)} (${b.labels.map((l) => l.toLowerCase()).join(", ")})`);
    const firstTrip = (type: "training" | "mission", id: string): TravelTrip | undefined =>
      tripBookings.find((b) => b.trip.entity_type === type && b.trip.entity_id === id)?.trip;

    // ─── TRAININGS ───────────────────────────────────────────────────────
    const { data: trainings, error: trainingsError } = await supabase
      .from("trainings")
      .select(`
        id, training_name, start_date, end_date, location, client_name,
        hotel_booked, train_booked, restaurant_booked, format_formation, session_format,
        trainer_id, excluded_from_bpf_and_audit,
        trainers!trainings_trainer_id_fkey ( id, first_name, last_name, email )
      `)
      .eq("session_format", "presentiel")
      .gte("start_date", now.toISOString().split("T")[0])
      .lte("start_date", threeMonthsFromNow.toISOString().split("T")[0]);

    if (trainingsError) {
      console.error("Error fetching trainings:", trainingsError);
      throw trainingsError;
    }

    console.log(`Found ${trainings?.length || 0} upcoming trainings to evaluate`);

    const trainingCovered = await travelCoveredIds(supabase, "training", (trainings || []).map((t: any) => t.id));
    const trainingChecklists = await fetchPendingChecklists(
      supabase,
      "training",
      (trainings || []).map((t: any) => t.id),
      new Set((trainings || []).filter((t: any) => t.excluded_from_bpf_and_audit === true).map((t: any) => t.id)),
      trainingCovered,
    );

    for (const training of (trainings || [])) {
      const trainersData = training.trainers;
      let trainer: { id: string; first_name: string; last_name: string; email: string } | null = null;
      if (trainersData) {
        if (Array.isArray(trainersData) && trainersData.length > 0) {
          trainer = trainersData[0] as any;
        } else if (typeof trainersData === 'object' && !Array.isArray(trainersData)) {
          trainer = trainersData as typeof trainer;
        }
      }

      if (!trainer?.email) {
        results.push({
          entity_type: "training",
          entity_id: training.id,
          entity_name: training.training_name,
          recipient_email: "N/A",
          success: false,
          error: "No trainer email",
        });
        continue;
      }

      const trainingDate = new Date(training.start_date);
      const daysUntil = Math.ceil((trainingDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));

      const fromChecklist = trainingChecklists.get(training.id);
      let bookingItems: string[];
      let needsRestaurant = false;

      if (fromChecklist !== undefined) {
        // Checklist is the source of truth: only pending items are reminded.
        bookingItems = [...fromChecklist, ...tripLines("training", training.id)];
        needsRestaurant = fromChecklist.some((l) => /restaurant/i.test(l));
      } else {
        const ownTravel = trainingCovered.has(training.id);
        const needsHotel = !training.hotel_booked && !ownTravel;
        const needsTrain = !training.train_booked && daysUntil <= 60 && !ownTravel;
        const isInterEntreprise = training.format_formation === "inter-entreprises";
        needsRestaurant = isInterEntreprise && !training.restaurant_booked && daysUntil <= 14;

        bookingItems = [];
        if (needsTrain) bookingItems.push("le train");
        if (needsHotel) bookingItems.push("l'hôtel");
        if (needsRestaurant) bookingItems.push("le restaurant");
        bookingItems.push(...tripLines("training", training.id));
      }

      if (bookingItems.length === 0) continue;

      const extraHtml = needsRestaurant ? `
        <p style="background-color: #e8f5e9; border: 1px solid #4caf50; padding: 15px; border-radius: 4px;">
          <strong>🍽️ Restaurant :</strong> Pour les formations inter-entreprises, pensez à réserver un restaurant pour le déjeuner avec les participants.
        </p>
      ` : '';

      const result = await sendBookingReminderEmail(
        {
          entityType: "training",
          entityId: training.id,
          entityName: training.training_name,
          recipientEmail: trainer.email,
          recipientFirstName: trainer.first_name,
          location: training.location,
          clientName: training.client_name,
          startDate: training.start_date,
          daysUntil,
          bookingItems,
          extraHtml,
        },
        RESEND_API_KEY,
        senderFrom,
        bccList,
        signature,
        bookingTemplate,
      );
      results.push(result);
      await new Promise((resolve) => setTimeout(resolve, 600));
    }

    // ─── MISSIONS ────────────────────────────────────────────────────────
    const { data: missions, error: missionsError } = await supabase
      .from("missions")
      .select("id, title, start_date, location, client_name, train_booked, hotel_booked, status, created_by")
      .not("location", "is", null)
      .in("status", ["not_started", "in_progress"])
      .gte("start_date", now.toISOString().split("T")[0])
      .lte("start_date", threeMonthsFromNow.toISOString().split("T")[0]);

    if (missionsError) {
      console.error("Error fetching missions:", missionsError);
    }

    // Missions déjà commencées : retenues dès qu'un de leurs déplacements à venir reste à réserver.
    const missionList: any[] = [...(missions || [])];
    const startedIds = [...new Set(tripBookings.filter((b) => b.trip.entity_type === "mission").map((b) => b.trip.entity_id))]
      .filter((id) => !missionList.some((m) => m.id === id));
    if (startedIds.length > 0) {
      const { data: started, error: startedError } = await supabase
        .from("missions")
        .select("id, title, start_date, location, client_name, train_booked, hotel_booked, status, created_by")
        .in("id", startedIds)
        .in("status", ["not_started", "in_progress"]);
      if (startedError) console.error("Error fetching started missions:", startedError);
      missionList.push(...(started || []));
    }

    console.log(`Found ${missions?.length || 0} upcoming missions to evaluate`);

    const missionCovered = await travelCoveredIds(supabase, "mission", missionList.map((m: any) => m.id));
    const missionChecklists = await fetchPendingChecklists(
      supabase,
      "mission",
      missionList.map((m: any) => m.id),
      new Set(),
      missionCovered,
    );

    const adminEmail = await getSenderEmail();
    const adminFullName = await getSenderName();
    const adminFirstName = adminFullName.split(" ")[0];

    for (const mission of missionList) {
      const nextTrip = firstTrip("mission", mission.id);
      if (!mission.location && !nextTrip) continue;

      // La date de référence est celle du prochain déplacement à réserver, sinon le début de la mission.
      const referenceDate = nextTrip?.start_date ?? mission.start_date;
      const missionDate = new Date(referenceDate);
      const daysUntil = Math.ceil((missionDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));

      const fromChecklist = missionChecklists.get(mission.id);
      let bookingItems: string[];

      if (fromChecklist !== undefined) {
        bookingItems = [...fromChecklist, ...tripLines("mission", mission.id)];
      } else {
        const ownTravel = missionCovered.has(mission.id);
        const needsHotel = !mission.hotel_booked && !ownTravel;
        const needsTrain = !mission.train_booked && daysUntil <= 60 && !ownTravel;

        bookingItems = [];
        if (needsTrain) bookingItems.push("le train");
        if (needsHotel) bookingItems.push("l'hôtel");
        bookingItems.push(...tripLines("mission", mission.id));
      }

      if (bookingItems.length === 0) continue;

      const result = await sendBookingReminderEmail(
        {
          entityType: "mission",
          entityId: mission.id,
          entityName: mission.title,
          recipientEmail: adminEmail,
          recipientFirstName: adminFirstName,
          location: nextTrip?.location || mission.location,
          clientName: mission.client_name || "Client",
          startDate: referenceDate,
          daysUntil,
          bookingItems,
        },
        RESEND_API_KEY,
        senderFrom,
        bccList,
        signature,
        bookingTemplate,
      );
      results.push(result);
      await new Promise((resolve) => setTimeout(resolve, 600));
    }

    // ─── RESPONSE ────────────────────────────────────────────────────────
    const successCount = results.filter((r) => r.success).length;
    console.log(`Booking reminders sent: ${successCount}/${results.length}`);

    return new Response(
      JSON.stringify({
        success: true,
        reminders_sent: successCount,
        total: results.length,
        details: results,
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error("Error in send-booking-reminder:", error);
    return new Response(
      JSON.stringify({ error: String(error) }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
