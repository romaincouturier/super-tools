import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { renderCatalogEmail } from "../_shared/editable-email.ts";
import { getSupabaseClient } from "../_shared/supabase-client.ts";
import { getSenderFrom, getBccList } from "../_shared/email-settings.ts";
import { sendEmail, escapeHtml } from "../_shared/resend.ts";
import { cfpAlertLink, cfpCountdownLabel, cfpEventLabel } from "../_shared/cfp-alerts.ts";
import { corsHeaders, handleCorsPreflightIfNeeded } from "../_shared/cors.ts";
import { skipIfNonWorkingDay } from "../_shared/working-days.ts";
import { formatDateFr, formatDateWithDayFr } from "../_shared/date-utils.ts";
import { fetchMissingTrainingAccess } from "../_shared/training-access.ts";
import { fetchExpiringArchives } from "../_shared/company-archives.ts";
import { tenderHealthLabel } from "../_shared/tender-health.ts";
import { formatEuroHt, invoiceLineLabel } from "../_shared/post-training-actions.ts";
import {
  fetchAllDailyData,
  userCanSee,
  type Recipient,
  type DailyData,
  type CrmCardItem,
  type ReservationItem,
  type TrainingConventionItem,
  type SupportTicketItem,
  type EventNoSummaryItem,
  type MissionEmailDraftItem,
} from "../_shared/daily-data-fetchers.ts";

/**
 * Consolidated Daily Digest
 *
 * Called daily at 7:00 AM by a cron job.
 * Sends a SINGLE digest email per user with all alerts.
 *
 * Data fetching is shared with generate-daily-actions via _shared/daily-data-fetchers.ts.
 */

const VERSION = "process-logistics-reminders@2026-05-22.1";

function isMorningDigestWindowParis(now = new Date()): boolean {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/Paris",
    weekday: "short",
    hour: "2-digit",
    hour12: false,
  }).formatToParts(now);
  const weekday = parts.find((p) => p.type === "weekday")?.value;
  const hour = Number(parts.find((p) => p.type === "hour")?.value ?? "0");
  return weekday !== "Sat" && weekday !== "Sun" && hour === 7;
}

// ─── Styles ───
const COLORS = {
  primary: "#1a1a2e",
  accent: "#e6bc00",
  green: "#22c55e",
  blue: "#3b82f6",
  orange: "#F97316",
  red: "#EF4444",
  purple: "#8B5CF6",
  teal: "#14b8a6",
  amber: "#F59E0B",
};

function sectionHtml(emoji: string, title: string, color: string, items: string[], count?: number): string {
  const countLabel = count !== undefined ? ` (${count})` : "";
  return `
    <div style="margin-bottom: 28px;">
      <h3 style="color: ${color}; margin: 0 0 10px 0; font-size: 15px; font-weight: 600; border-bottom: 2px solid ${color}; padding-bottom: 6px;">
        ${emoji} ${title}${countLabel}
      </h3>
      <ul style="margin: 0; padding-left: 20px; font-size: 14px; line-height: 1.6;">${items.join("")}</ul>
    </div>
  `;
}

// ─── HTML formatters ───

function formatLabel(clientName: string | null, title: string): string {
  return clientName ? `${clientName} — ${title}` : title;
}

function linkHtml(href: string, text: string, bold = false): string {
  const content = bold ? `<strong>${text}</strong>` : text;
  return `<a href="${href}" style="color: ${COLORS.primary}; text-decoration: underline;">${content}</a>`;
}

function formatCrmCardHtml(card: CrmCardItem, appUrl: string): string {
  const label = card.company ? `${card.company} — ${card.title}` : card.title;
  const emojiPrefix = card.emoji ? `${card.emoji} ` : "";
  const value = card.estimatedValue && card.estimatedValue > 0
    ? ` — <strong>${card.estimatedValue.toLocaleString("fr-FR")} €</strong>`
    : "";
  const contactParts: string[] = [];
  const contactName = [card.firstName, card.lastName].filter(Boolean).join(" ");
  if (contactName) contactParts.push(`<span style="color: #374151;">${contactName}</span>`);
  if (card.phone) contactParts.push(`<a href="tel:${card.phone.replace(/\s/g, "")}" style="color: #b8960a; text-decoration: none;">📞 ${card.phone}</a>`);
  if (card.email) contactParts.push(`<a href="mailto:${card.email}" style="color: #b8960a; text-decoration: none;">✉️ ${card.email}</a>`);
  const contactHtml = contactParts.length > 0 ? `<br/><span style="font-size: 13px;">${contactParts.join(" · ")}</span>` : "";
  return `<li style="margin-bottom: 6px;">${emojiPrefix}${linkHtml(`${appUrl}/crm`, label)}${value}${contactHtml}</li>`;
}

function formatReservationItems(r: ReservationItem): string {
  return (r.pendingItems || []).join(" + ");
}

function fmtLogisticsDate(start: string | null, end: string | null): string {
  if (!start) return "";
  const s = new Date(start).toLocaleDateString("fr-FR", { day: "numeric", month: "long" });
  if (!end || start === end) return `le ${s}`;
  const e = new Date(end).toLocaleDateString("fr-FR", { day: "numeric", month: "long" });
  if (new Date(start).getMonth() === new Date(end).getMonth() && new Date(start).getFullYear() === new Date(end).getFullYear()) {
    return `du ${new Date(start).getDate()} au ${new Date(end).getDate()} ${new Date(end).toLocaleDateString("fr-FR", { month: "long" })}`;
  }
  return `du ${s} au ${e}`;
}


function conventionIssueLabel(issue: TrainingConventionItem["issue"]): string {
  switch (issue) {
    case "not_generated": return "Convention non générée";
    case "not_signed": return "Convention non signée";
    case "pending_signature": return "Signature électronique en attente";
  }
}

serve(async (req) => {
  console.log(`[${VERSION}] Starting consolidated daily digest...`);

  const corsResponse = handleCorsPreflightIfNeeded(req);
  if (corsResponse) return corsResponse;

  const cronSecret = Deno.env.get("CRON_SECRET");
  if (cronSecret && req.headers.get("x-cron-secret") !== cronSecret) {
    return new Response("Forbidden", { status: 403 });
  }

  if (req.method !== "POST") {
    return new Response(
      JSON.stringify({ error: "Method not allowed", _version: VERSION }),
      { status: 405, headers: { "Content-Type": "application/json", ...corsHeaders } }
    );
  }

  if (!isMorningDigestWindowParis()) {
    console.warn(`[${VERSION}] skipped: outside morning digest window`);
    return new Response(
      JSON.stringify({ success: true, skipped: true, reason: "outside_schedule_window", emailsSent: 0, totalAlerts: 0, _version: VERSION }),
      { status: 200, headers: { "Content-Type": "application/json", ...corsHeaders } }
    );
  }

  try {
    const { getAppUrls } = await import("../_shared/app-urls.ts");
    const urls = await getAppUrls();
    const appUrl = urls.app_url;
    const supabase = getSupabaseClient();

    // Rental contract signature reminders (J+3 / J+7) ride on this daily cron.
    try {
      const { error: remErr } = await supabase.functions.invoke("send-location-signature-reminders", { body: {} });
      if (remErr) console.error("[location-signature-reminders]", remErr.message);
    } catch (e) {
      console.error("[location-signature-reminders]", e instanceof Error ? e.message : e);
    }

    // Skip on non-working days (weekends by default)
    const skip = await skipIfNonWorkingDay(supabase, VERSION, corsHeaders);
    if (skip) return skip;

    const today = new Date().toISOString().split("T")[0];

    // ── Fetch all data using shared fetchers ──
    const data = await fetchAllDailyData(supabase, today);
    const { recipients } = data;

    if (recipients.length === 0) {
      console.log(`[${VERSION}] No recipients found`);
      return new Response(
        JSON.stringify({ success: true, message: "No recipients", _version: VERSION }),
        { status: 200, headers: { "Content-Type": "application/json", ...corsHeaders } }
      );
    }

    console.log(`[${VERSION}] Found ${recipients.length} recipient(s)`);
    logDataCounts(data);
    const archiveToday = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' }).format(new Date());
    const expiringArchives = await fetchExpiringArchives(supabase, archiveToday);
    const [accessIssues, formationAccess] = await Promise.all([fetchMissingTrainingAccess(supabase, today), supabase.from("user_module_access").select("user_id").eq("module", "formations")]);
    if (formationAccess.error) throw formationAccess.error;
    const formationUserIds = new Set((formationAccess.data || []).map(r => r.user_id));

    // ── Build email-specific lookups ──
    // Review articles by email (match assignedUserIds → recipient email)
    const userIdToEmail = new Map<string, string>();
    for (const r of recipients) userIdToEmail.set(r.userId, r.email);
    const reviewCardsByEmail = new Map<string, typeof data.reviewArticles>();
    for (const card of data.reviewArticles) {
      for (const uid of card.assignedUserIds) {
        const email = userIdToEmail.get(uid);
        if (!email) continue;
        const list = reviewCardsByEmail.get(email) || [];
        list.push(card);
        reviewCardsByEmail.set(email, list);
      }
    }

    // Unresolved comments by userId
    const commentsByUserId = new Map<string, typeof data.unresolvedComments>();
    for (const comment of data.unresolvedComments) {
      for (const uid of comment.targetUserIds) {
        const list = commentsByUserId.get(uid) || [];
        list.push(comment);
        commentsByUserId.set(uid, list);
      }
    }

    // CRM cards by category
    const crmByCategory = {
      devis_a_faire: data.crmCards.filter(c => c.category === "devis_a_faire"),
      opportunites: data.crmCards.filter(c => c.category === "opportunites"),
      devis_a_relancer: data.crmCards.filter(c => c.category === "devis_a_relancer"),
    };

    // ── Communication manager (for pending email drafts) ──
    const { data: settingRow } = await supabase
      .from("app_settings")
      .select("setting_value")
      .eq("setting_key", "communication_manager_user_id")
      .maybeSingle();
    const commsManagerId: string | null = settingRow?.setting_value || null;

    // ── Failed emails (staff/admin section) ──
    const [failedEmailsRes, scheduledFailedRes] = await Promise.all([
      supabase
        .from("failed_emails")
        .select("id, recipient_email, subject, error_message, email_type, created_at")
        .eq("status", "failed")
        .order("created_at", { ascending: false })
        .limit(50),
      supabase
        .from("scheduled_emails")
        .select("id, email_type, scheduled_for, error_message, created_at")
        .eq("status", "failed")
        .order("created_at", { ascending: false })
        .limit(50),
    ]);
    const failedEmails = failedEmailsRes.data ?? [];
    const scheduledFailed = scheduledFailedRes.data ?? [];
    const totalFailedEmails = failedEmails.length + scheduledFailed.length;

    // ── Tickets support en codage automatique (admins) ──
    const { data: codingTicketsData } = await supabase
      .from("support_tickets")
      .select("id, ticket_number, title, status, coding_status, branch_url, coding_error, discussion_requested_at, updated_at")
      .or("coding_status.in.(pending,running,ready_for_review,error),status.eq.vibe_coding")
      .order("updated_at", { ascending: false })
      .limit(50);
    // Les tickets terminés (dev fini ou ticket résolu) n'attendent plus d'action : on les exclut du digest.
    const codingTickets = (codingTicketsData ?? []).filter(
      (t: any) => t.coding_status !== "done" && t.status !== "resolu"
    );

    // ── Send per-user digest ──
    const [senderFrom, bccList] = await Promise.all([getSenderFrom(), getBccList()]);

    let emailsSent = 0;
    let totalAlertsSent = 0;

    for (const recipient of recipients) {
      const sections: string[] = [];
      let alertCount = 0;

      const add = (emoji: string, title: string, color: string, items: string[]) => {
        if (items.length === 0) return;
        sections.push(sectionHtml(emoji, title, color, items, items.length));
        alertCount += items.length;
      };

      // 0. Missions — Actions à traiter
      if (recipient.isAdmin) add('', 'Documents à renouveler dans les 30 jours', COLORS.red,
        expiringArchives.map(doc => `<li>${linkHtml(`${appUrl}/archives`, escapeHtml(doc.file_name), true)} : valable jusqu’au ${escapeHtml(doc.valid_until)}. Archiver le document renouvelé.</li>`));
      add("📍", "Session présentielle dans moins de 7 jours sans instructions d'accès", COLORS.red,
        accessIssues.filter(t => recipient.isAdmin || (recipient.userId === t.assigned_to && formationUserIds.has(recipient.userId))).map(t => `<li>${linkHtml(`${appUrl}/formations/${t.id}/edit#access-instructions`, escapeHtml(t.training_name || "Formation"), true)} — ${escapeHtml(t.start_date || "")} : saisir les instructions d’accès.</li>`));
      add("🎯", "Missions — Actions à traiter", COLORS.primary,
        data.missionActions
          .filter(a => userCanSee(recipient, a.assignedTo))
          .map(m => {
            const label = formatLabel(m.clientName, m.title);
            const emojiP = m.emoji ? `${m.emoji} ` : "";
            const overdue = m.isOverdue
              ? ` <span style="color: ${COLORS.red};">⚠️ En retard (${formatDateFr(m.actionDate)})</span>`
              : "";
            return `<li style="margin-bottom: 6px;">${emojiP}${linkHtml(`${appUrl}/missions/${m.id}`, label, true)} — ${m.actionText}${overdue}</li>`;
          })
      );

      // 0b. Missions sans prochaine action datée
      add("🎯", "Missions sans prochaine action", COLORS.red,
        data.missionsNoNextAction
          .filter(m => userCanSee(recipient, m.assignedTo))
          .map(m => {
            const label = formatLabel(m.clientName, m.title);
            const emojiP = m.emoji ? `${m.emoji} ` : "";
            const missing = m.missingText && m.missingDate ? "aucune prochaine action"
              : m.missingText ? "action non renseignée" : "action sans date";
            return `<li style="margin-bottom: 6px;">${emojiP}${linkHtml(`${appUrl}/missions/${m.id}`, label, true)} — ${missing}</li>`;
          })
      );

      // 1. Factures à émettre (formations)
      add("🧾", "Factures à émettre", COLORS.red,
        data.pastTrainingsNoInvoice
          .filter(a => userCanSee(recipient, a.assignedTo))
          .map(t => {
            const head = `${linkHtml(`${appUrl}/formations/${t.trainingId}`, escapeHtml(t.trainingName))} — terminée le ${formatDateFr(t.endDate)} (il y a ${t.daysAgo}j)`;
            if (t.lines.length === 0) return `<li>${head}</li>`;
            const detail = t.lines.map(l => `<li>${escapeHtml(invoiceLineLabel(l))}</li>`).join("");
            const count = t.lines.length > 1 ? `${t.lines.length} factures, ` : "";
            return `<li style="margin-bottom: 8px;">${head} — <strong>${count}total ${escapeHtml(formatEuroHt(t.totalHt))}</strong><ul style="margin: 4px 0 0 0; padding-left: 18px;">${detail}</ul></li>`;
          })
          .concat(
            (data.missionInvoiceFlags || [])
              .filter(m => userCanSee(recipient, m.assignedTo))
              .map(m => {
                const label = formatLabel(m.clientName, m.title);
                const emojiP = m.emoji ? `${m.emoji} ` : "";
                const details = [m.note ? escapeHtml(m.note) : null, m.amount !== null ? `<strong>${m.amount.toLocaleString("fr-FR")} €</strong>` : null].filter(Boolean).join(" — ");
                return `<li>${emojiP}${linkHtml(`${appUrl}/missions/${m.id}`, label)} — mission${details ? ` : ${details}` : ""}</li>`;
              }),
          )
      );

      // 2. Missions à facturer
      add("💰", "Factures missions", COLORS.green,
        data.missionsToInvoice
          .filter(a => userCanSee(recipient, a.assignedTo))
          .map(m => {
            const label = formatLabel(m.clientName, m.title);
            const emojiP = m.emoji ? `${m.emoji} ` : "";
            return `<li>${emojiP}${linkHtml(`${appUrl}/missions/${m.id}`, label)} — <strong>${m.remaining.toLocaleString("fr-FR")} € à facturer</strong> (${m.billed.toLocaleString("fr-FR")} € facturé / ${m.consumed.toLocaleString("fr-FR")} € consommé)</li>`;
          })
      );

      // 2b. Activités non facturées
      add("📋", "Activités non facturées", COLORS.amber,
        data.unbilledActivities
          .filter(a => userCanSee(recipient, a.assignedTo))
          .map(m => {
            const label = formatLabel(m.clientName, m.title);
            const emojiP = m.emoji ? `${m.emoji} ` : "";
            return `<li>${emojiP}${linkHtml(`${appUrl}/missions/${m.missionId}`, label)} — <strong>${m.activityCount} activité(s) non facturée(s)</strong> (${m.totalUnbilled.toLocaleString("fr-FR")} €)</li>`;
          })
      );

      // 3. E-learning groupes privés
      add("💬", "Groupes privés e-learning", COLORS.purple,
        data.elearningGroups
          .filter(a => userCanSee(recipient, a.assignedTo))
          .map(t => `<li>💬 <a href="${t.privateGroupUrl}" style="color: ${COLORS.primary}; text-decoration: underline; font-weight: 600;">${t.trainingName}</a> — <strong>Répondre aux messages du groupe privé</strong></li>`)
      );

      // 4. OKR Initiatives
      if (data.okrInitiatives.length > 0) {
        add("🎯", "Initiatives OKR", COLORS.green,
          data.okrInitiatives.map(i =>
            `<li>${linkHtml(`${appUrl}/okr`, i.title)} — ${i.objectiveTitle} → ${i.keyResultTitle} <span style="color: #6b7280;">(${i.progressPercentage}%)</span></li>`
          )
        );
      }

      // 5. Réservations
      add("🚄", "Réservations à faire", COLORS.blue,
        data.reservations
          .filter(a => userCanSee(recipient, a.assignedTo))
          .map(r => {
            const pathMap = { mission: "missions", training: "formations", event: "events" };
            const path = pathMap[r.entityType];
            const dateStr = formatDateFr(r.startDate);
            return `<li>${linkHtml(`${appUrl}/${path}/${r.entityId}`, `${r.emoji || "📋"} ${r.title}`)} — ${formatReservationItems(r)} à réserver — ${r.location} (${dateStr})</li>`;
          })
      );

      // 5b. Rappels de checklist logistique (custom items avec due_date + notify_days_before)
      const pathMapLogistics = { mission: "missions", training: "formations", event: "events" } as const;
      add("✅", "Logistique à traiter", COLORS.amber,
        data.logisticsReminders
          .filter(a => userCanSee(recipient, a.assignedTo))
          .map(r => {
            const path = pathMapLogistics[r.entityType];
            const dueLabel = r.daysUntilDue <= 0
              ? `<strong style="color: ${COLORS.red};">échéance dépassée</strong>`
              : r.daysUntilDue === 1
                ? "<strong>demain</strong>"
                : `dans ${r.daysUntilDue} j`;
            const dateLabel = r.startDate ? ` (${fmtLogisticsDate(r.startDate, r.endDate)})` : "";
            return `<li>${linkHtml(`${appUrl}/${path}/${r.entityId}`, `${r.entityTitle}${dateLabel}`)} — ${r.label} (${dueLabel})</li>`;
          })
      );

      // 5c. Déplacements : une seule ligne par déplacement
      add("🧳", "Déplacements", COLORS.blue,
        data.travelAlerts
          .filter(a => userCanSee(recipient, a.assignedTo))
          .map(l => `<li>${linkHtml(`${appUrl}/${pathMapLogistics[l.entityType]}/${l.entityId}#deplacements`, escapeHtml(l.title))}${l.location ? ` (${escapeHtml(l.location)})` : ""}, ${escapeHtml(l.text)}</li>`)
      );

      // 6. Missions sans date
      add("📅", "Missions sans date de début", COLORS.orange,
        data.missionsNoStartDate
          .filter(a => userCanSee(recipient, a.assignedTo))
          .map(m => {
            const label = formatLabel(m.clientName, m.title);
            const emojiP = m.emoji ? `${m.emoji} ` : "";
            return `<li>${emojiP}${linkHtml(`${appUrl}/missions/${m.id}`, label)} — <strong>Date de début à définir</strong></li>`;
          })
      );

      // 7. Devis à faire
      add("📝", "Devis à faire", COLORS.blue,
        crmByCategory.devis_a_faire
          .filter(a => userCanSee(recipient, a.assignedTo))
          .map(c => formatCrmCardHtml(c, appUrl))
      );

      // 8. Devis à relancer
      add("🔄", "Devis à relancer", COLORS.orange,
        crmByCategory.devis_a_relancer
          .filter(a => userCanSee(recipient, a.assignedTo))
          .map(c => formatCrmCardHtml(c, appUrl))
      );

      // 9. Opportunités
      add("🎯", "Opportunités à contacter", COLORS.amber,
        crmByCategory.opportunites
          .filter(a => userCanSee(recipient, a.assignedTo))
          .map(c => formatCrmCardHtml(c, appUrl))
      );

      // 10. Articles en relecture
      const userReviewCards = reviewCardsByEmail.get(recipient.email);
      if (userReviewCards && userReviewCards.length > 0) {
        add("📋", "Articles en relecture", COLORS.purple,
          userReviewCards.map(card => {
            const daysAgo = Math.ceil((Date.now() - new Date(card.createdAt).getTime()) / (1000 * 60 * 60 * 24));
            return `<li>${linkHtml(`${appUrl}/supertilt-fr/newsletter?card=${card.id}`, card.title)} — ${card.columnName} (${daysAgo}j)</li>`;
          })
        );
      }

      // 10b. Articles bloqués
      add("🚫", "Articles bloqués", COLORS.orange,
        data.blockedArticles.map(a =>
          `<li>${linkHtml(`${appUrl}/supertilt-fr/newsletter?card=${a.id}`, a.title)} — ${a.columnName}</li>`
        )
      );

      // 10c. Commentaires non résolus (groupés par article)
      const userComments = commentsByUserId.get(recipient.userId);
      if (userComments && userComments.length > 0) {
        add("💬", "Commentaires non résolus", COLORS.purple,
          userComments.map(c =>
            `<li>${linkHtml(`${appUrl}/supertilt-fr/newsletter?card=${c.cardId}`, c.cardTitle)} — ${c.commentCount} commentaire${c.commentCount > 1 ? "s" : ""} en attente</li>`
          )
        );
      }

      // 11. CFP à soumettre
      add("📨", "CFP à soumettre", COLORS.orange,
        data.cfpAlerts
          .filter(a => userCanSee(recipient, a.assignedTo))
          .map(ev => {
            const url = cfpAlertLink(ev);
            const link = url
              ? ` — <a href="${escapeHtml(url)}" style="color: ${COLORS.blue}; text-decoration: underline;">${ev.cfpUrl && url === ev.cfpUrl.trim() ? "Soumettre →" : "Voir le site →"}</a>`
              : "";
            return `<li>${linkHtml(`${appUrl}/events/${ev.id}`, escapeHtml(ev.title))} — CFP avant le ${formatDateWithDayFr(ev.cfpDeadline)} <strong>(${cfpCountdownLabel(ev.daysUntil)})</strong> — événement le ${escapeHtml(cfpEventLabel(ev))}${link}</li>`;
          })
      );

      // 12. Formations à traiter (conventions)
      const userConventions = data.trainingConventions
        .filter(a => userCanSee(recipient, a.assignedTo))
        .map(t => {
          const dateStr = formatDateFr(t.startDate);
          const label = conventionIssueLabel(t.issue);
          const names = t.participantNames?.length ? ` pour : ${t.participantNames.join(", ")}` : "";
          return `<li>${linkHtml(`${appUrl}/formations/${t.trainingId}`, t.trainingName)} (${dateStr}) — ${label}${names}</li>`;
        });
      add("🎓", "Formations à traiter", COLORS.red, userConventions);

      // 13. Événements approchant
      add("📅", "Événements approchant", COLORS.teal,
        data.upcomingEvents
          .filter(a => userCanSee(recipient, a.assignedTo))
          .map(ev => {
            const eventDate = formatDateWithDayFr(ev.eventDate);
            const timeStr = ev.eventTime ? ` à ${ev.eventTime.substring(0, 5)}` : "";
            const locationStr = ev.location ? ` — ${ev.location}` : "";
            const daysLabel = ev.daysUntil === 0 ? "Aujourd'hui" : ev.daysUntil === 1 ? "Demain" : `Dans ${ev.daysUntil}j`;
            return `<li>${linkHtml(`${appUrl}/events/${ev.id}`, ev.title)} — ${eventDate}${timeStr}${locationStr} <strong>(${daysLabel})</strong></li>`;
          })
      );

      // 14. CFP année suivante
      add("🔁", "CFP à surveiller (année suivante)", COLORS.blue,
        data.cfpReminders
          .filter(a => userCanSee(recipient, a.assignedTo))
          .map(ev => {
            const lastCfpDate = new Date(ev.cfpDeadline).toLocaleDateString("fr-FR", { month: "long", year: "numeric" });
            const eventLink = ev.eventUrl
              ? ` — <a href="${ev.eventUrl}" style="color: ${COLORS.blue}; text-decoration: underline;">Voir le site →</a>`
              : "";
            return `<li>${linkHtml(`${appUrl}/events/${ev.id}`, ev.title)} — CFP précédent : ${lastCfpDate}. Pensez à vérifier le CFP de cette année !${eventLink}</li>`;
          })
      );

      // 15. Événements passés sans note de synthèse
      add("📝", "Événements sans note de synthèse", COLORS.orange,
        data.pastEventsNoSummary
          .filter(a => userCanSee(recipient, a.assignedTo))
          .map(ev => {
            const eventDate = formatDateFr(ev.eventDate);
            return `<li>${linkHtml(`${appUrl}/events/${ev.id}`, ev.title)} — ${eventDate} (il y a ${ev.daysAgo}j) — note de synthèse à rédiger</li>`;
          })
      );

      // 15b. SuperTilt — commandes reçues à traiter
      // Les formations routées passent en "received" mais sont déjà affectées
      // (participant inscrit) : elles ne doivent pas apparaître ici.
      add("📦", "SuperTilt — commandes reçues", COLORS.blue,
        data.supertiltAlerts
          .filter(v => v.kanbanStatus === "received" && v.gameType !== "formation")
          .map(v => {
            const ageDays = Math.max(0, Math.floor((Date.now() - new Date(v.createdAt).getTime()) / 86400000));
            const ageLabel = ageDays === 0 ? "aujourd'hui" : ageDays === 1 ? "depuis hier" : `depuis ${ageDays} j`;
            const orderRef = `Commande ${v.orderNumber ?? v.wcOrderId}`;
            const productLabel = v.productName ?? `Produit #${v.wcOrderId}`;
            const customer = v.customerEmail ? ` — ${v.customerEmail}` : "";
            return `<li>${linkHtml(`${appUrl}/commandes-jeux`, `${productLabel} — ${orderRef}`)} — à traiter (${ageLabel})${customer}</li>`;
          })
      );

      // 15c. SuperTilt — commandes de formation non routées (à affecter manuellement)
      add("🎓", "Formations à router", COLORS.orange,
        data.supertiltAlerts
          .filter(v => v.gameType === "formation" && v.kanbanStatus === "to_validate")
          .map(v => {
            const ageDays = Math.max(0, Math.floor((Date.now() - new Date(v.createdAt).getTime()) / 86400000));
            const ageLabel = ageDays === 0 ? "aujourd'hui" : ageDays === 1 ? "depuis hier" : `depuis ${ageDays} j`;
            const orderRef = `Commande ${v.orderNumber ?? v.wcOrderId}`;
            const productLabel = v.productName ?? `Produit #${v.wcOrderId}`;
            const reason = (v.blockReason ?? "").replace(/^\[Formation\]\s*/, "").trim();
            const customer = v.customerEmail ? ` — ${v.customerEmail}` : "";
            return `<li>${linkHtml(`${appUrl}/formations`, `${productLabel} — ${orderRef}`)} — ${reason || "à affecter"} (${ageLabel})${customer}</li>`;
          })
      );

      // 15c-pre. Réassorts en cours (vue d'ensemble)
      add("📦", "Réassorts en cours", COLORS.blue,
        data.inProgressRestocks.map(r => {
          const progress = r.itemsTotal > 0 ? ` — ${r.itemsDone}/${r.itemsTotal} action${r.itemsTotal > 1 ? "s" : ""} terminée${r.itemsDone > 1 ? "s" : ""}` : "";
          const since = r.startedAt ? ` (démarré le ${formatDateFr(r.startedAt.slice(0, 10))})` : "";
          return `<li>${linkHtml(`${appUrl}/commandes-jeux?game=${r.gameId}&restock=${r.restockId}`, r.gameTitle)}${progress}${since}</li>`;
        })
      );

      // 15c-bis. Réassorts — livraisons en attente (date connue)

      add("🚚", "Réassorts — livraisons attendues", COLORS.amber,
        data.restockDeliveries
          .filter(r => r.estimatedDeliveryDate)
          .map(r => {
            const eta = formatDateFr(r.estimatedDeliveryDate!);
            const today = new Date().toISOString().split("T")[0];
            const overdue = r.estimatedDeliveryDate! < today;
            const marker = overdue ? " <strong style=\"color:#EF4444\">(en retard)</strong>" : "";
            return `<li>${linkHtml(`${appUrl}/commandes-jeux?game=${r.gameId}&restock=${r.restockId}`, `${r.gameTitle} — ${r.label}`)} — livraison prévue le ${eta}${marker}</li>`;
          })
      );

      // 15c-ter. Réassorts — date de livraison à renseigner
      add("⏰", "Réassorts — date de livraison à renseigner", COLORS.red,
        data.restockDeliveries
          .filter(r => !r.estimatedDeliveryDate)
          .map(r =>
            `<li>${linkHtml(`${appUrl}/commandes-jeux?game=${r.gameId}&restock=${r.restockId}`, `${r.gameTitle} — ${r.label}`)} — renseigner la date estimée de livraison</li>`
          )
      );




      // 15d. Communautés LMS — publications à traiter (travaux sans retour staff)
      add("💬", "Communautés LMS — publications à traiter", COLORS.teal,
        data.lmsCommunityPending.map(c =>
          `<li>${linkHtml(`${appUrl}/lms/communautes/${c.courseId}`, c.courseTitle)} — ${c.pendingCount} publication${c.pendingCount > 1 ? "s" : ""} sans retour</li>`
        )
      );

      // 15d-bis. E-learning — intégration supertilt.fr incomplète
      add("🔌", "E-learning — intégration supertilt.fr à corriger", COLORS.red,
        data.elearningIntegrationIssues.map(i =>
          `<li>${linkHtml(`${appUrl}/lms/integrations`, i.courseTitle)} — ${i.statusLabel} : ${i.action}</li>`
        )
      );

      // 15d-ter. Transcripts à affecter
      add("🎙️", "Transcripts à affecter", COLORS.teal,
        data.unassignedTranscripts.map(t =>
          `<li>${linkHtml(`${appUrl}/supertilt-fr/transcripts?affectation=non`, t.title)} — à affecter à une mission, une opportunité ou un événement</li>`
        )
      );

      // 15d-quater. Contrats de location non signés
      add("✍️", "Contrats de location non signés", COLORS.red,
        data.locationSignatureAlerts.map(a =>
          `<li>${linkHtml(`${appUrl}/commandes-jeux`, `${a.contratReference} · ${a.gameName}`)} : ${a.recipientName}, envoyé il y a ${a.daysSinceSent} j, expire le ${a.expiresLabel}. À appeler.</li>`
        )
      );

      // 15e. Marchés publics — Go / No Go à décider
      add("⚖️", "Marchés publics — Go / No Go", COLORS.amber,
        data.tendersToDecide.map(t => {
          const urgence = t.daysLeft === null
            ? "date limite non publiée"
            : t.daysLeft <= 12 ? `⚠️ J-${t.daysLeft}` : `J-${t.daysLeft}`;
          return `<li>${linkHtml(`${appUrl}/crm/marches-publics`, t.objet.slice(0, 120))} — ${t.acheteur ?? "Acheteur non précisé"} — ${urgence} — Go / No Go</li>`;
        })
      );

      // 15f. Marchés publics — flux de détection en souffrance
      if (data.tenderBacklog) {
        add("⚠️", "Marchés publics — avis non analysés", COLORS.red, [
          `<li>${linkHtml(`${appUrl}/crm/marches-publics`, `${data.tenderBacklog.count} avis non analysés`)} — le plus ancien attend depuis ${data.tenderBacklog.oldestDays} jours</li>`,
        ]);
      }


      add("⚠️", "Veille AO — santé des sources", COLORS.red,
        data.tenderSourceHealth.map(state =>
          `<li>${linkHtml(`${appUrl}/crm/marches-publics`, tenderHealthLabel(state))} — vérifier l'import (absence d'avis ≠ panne confirmée).</li>`
        )
      );

      // 16. Tickets support en attente
      const priorityEmojis: Record<string, string> = { critical: "🔴", high: "🟠", medium: "🟡", low: "🟢" };
      const statusLabels: Record<string, string> = { nouveau: "Nouveau", qualification: "Qualification", vibe_coding: "Vibe Coding" };
      add("🎫", "Tickets support en attente", COLORS.red,
        data.supportTickets.map(t => {
          const emoji = priorityEmojis[t.priority] || "🎫";
          const statusLabel = statusLabels[t.status] || t.status;
          const typeLabel = t.type === "bug" ? "Bug" : "Évolution";
          const daysLabel = t.daysOpen === 0 ? "Aujourd'hui" : `Ouvert depuis ${t.daysOpen}j`;
          return `<li>${emoji} ${linkHtml(`${appUrl}/support`, `${t.ticketNumber} — ${t.title}`)} — ${typeLabel} · ${statusLabel} · ${daysLabel}</li>`;
        })
      );

      // 17. Avis / témoignages à demander (communication manager)
      const userEmailDrafts = data.pendingEmailDrafts.filter(() =>
        recipient.isAdmin || recipient.userId === commsManagerId
      );
      if (userEmailDrafts.length > 0) {
        add("🌟", "Avis / témoignages à demander", COLORS.teal,
          userEmailDrafts.map(d =>
            `<li>Demander un avis / témoignage à <strong>${d.contactName || d.contactEmail}</strong>${d.contactName && d.contactEmail ? ` (${d.contactEmail})` : ""} — ${linkHtml(`${appUrl}/missions/${d.missionId}`, `mission ${d.missionTitle}`)} · ${linkHtml(`${appUrl}/avis-a-demander`, "marquer comme fait")}</li>`)
        );
      }

      // 18. Emails en erreur (admins uniquement)
      if (recipient.isAdmin && totalFailedEmails > 0) {
        const items: string[] = [];
        for (const f of failedEmails) {
          const when = formatDateFr(f.created_at.slice(0, 10));
          const type = f.email_type ? ` [${f.email_type}]` : "";
          const err = f.error_message ? ` — <span style="color:${COLORS.red};">${f.error_message.slice(0, 120)}</span>` : "";
          items.push(`<li>${linkHtml(`${appUrl}/emails-erreur`, `${f.recipient_email} — ${f.subject || "(sans objet)"}`)}${type} — ${when}${err}</li>`);
        }
        for (const s of scheduledFailed) {
          const when = formatDateFr((s.scheduled_for || s.created_at).slice(0, 10));
          const type = s.email_type ? ` [${s.email_type}]` : "";
          const err = s.error_message ? ` — <span style="color:${COLORS.red};">${s.error_message.slice(0, 120)}</span>` : "";
          items.push(`<li>${linkHtml(`${appUrl}/emails-erreur`, `Email programmé${type}`)} — ${when}${err}</li>`);
        }
        add("🚨", "Emails en erreur", COLORS.red, items);
      }

      // 19. Tickets support en codage automatique (admins uniquement)
      if (recipient.isAdmin && codingTickets.length > 0) {
        const statusLabels: Record<string, { label: string; color: string; icon: string }> = {
          pending:          { label: "En attente",    color: (COLORS as Record<string, string>).gray || "#6b7280", icon: "⏳" },
          running:          { label: "En cours",      color: "#3b82f6",                icon: "⚙️" },
          ready_for_review: { label: "PR à relire",   color: "#8b5cf6",                icon: "👀" },
          done:             { label: "Terminé",       color: "#10b981",                icon: "✅" },
          error:            { label: "Erreur",        color: COLORS.red,               icon: "❌" },
        };
        const items = codingTickets.map((t: any) => {
          const meta = statusLabels[t.coding_status] || { label: t.coding_status || t.status, color: "#6b7280", icon: "•" };
          const branch = t.branch_url ? ` — ${linkHtml(t.branch_url, "voir la PR")}` : "";
          const err = t.coding_error ? ` — <span style="color:${COLORS.red};">${String(t.coding_error).slice(0, 120)}</span>` : "";
          const title = t.title ? ` — ${t.title.slice(0, 80)}` : "";
          return `<li>${linkHtml(`${appUrl}/support`, `${t.ticket_number}${title}`)} — <span style="color:${meta.color};font-weight:600;">${meta.icon} ${meta.label}</span>${branch}${err}</li>`;
        });
        add("🔧", "Tickets en codage automatique", "#8b5cf6", items);
      }





      // Skip if no alerts
      if (sections.length === 0) continue;

      const ldR = await renderCatalogEmail(supabase, "logistics_digest", {
        vars: { first_name: recipient.firstName, alert_count: String(alertCount), plural_s: alertCount > 1 ? "s" : "" },
        blocks: { alert_sections: sections.join("") },
      });
      const htmlContent = `
<!DOCTYPE html>
<html>
<head><meta charset="utf-8"></head>
<body style="margin: 0; padding: 0; background-color: #f9fafb;">
  <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif; max-width: 640px; padding: 20px;">
    <div style="background: linear-gradient(135deg, ${COLORS.primary} 0%, #2d2d5e 100%); border-radius: 12px 12px 0 0; padding: 24px 28px;">
      <h1 style="color: white; margin: 0; font-size: 20px; font-weight: 600;">
        🔔 Récapitulatif quotidien
      </h1>
      <p style="color: #c4c4d4; margin: 6px 0 0 0; font-size: 14px;">
        ${alertCount} alerte${alertCount > 1 ? "s" : ""} pour aujourd'hui
      </p>
    </div>
    <div style="background: white; border: 1px solid #e5e7eb; border-top: none; border-radius: 0 0 12px 12px; padding: 28px;">
      <div style="font-size: 15px; color: #374151;">${ldR.html}</div>
      <div style="text-align: center; margin-top: 32px; padding-top: 20px; border-top: 1px solid #e5e7eb;">
        <a href="${appUrl}" style="display: inline-block; background-color: ${COLORS.accent}; color: ${COLORS.primary}; padding: 12px 28px; text-decoration: none; border-radius: 8px; font-weight: 600; font-size: 14px;">
          Ouvrir SuperTools
        </a>
      </div>
    </div>
    <p style="text-align: center; color: #9ca3af; font-size: 12px; margin-top: 16px;">
      SuperTools — Alertes automatiques
    </p>
  </div>
</body>
</html>
      `;

      try {
        const result = await sendEmail({
          from: senderFrom,
          to: [recipient.email],
          bcc: bccList,
          subject: ldR.subject,
          html: htmlContent,
          _emailType: "logistics_digest",
        });

        if (!result.success) {
          console.error(`[${VERSION}] Email failed for ${recipient.email}:`, result.error);
        } else {
          emailsSent++;
          totalAlertsSent += alertCount;
          console.log(`[${VERSION}] Digest sent to ${recipient.email} with ${alertCount} alerts`);
        }

        // Rate limit: 600ms between sends
        await new Promise((r) => setTimeout(r, 600));
      } catch (error) {
        console.error(`[${VERSION}] Error sending to ${recipient.email}:`, error);
      }
    }

    console.log(`[${VERSION}] Completed: ${emailsSent} email(s) sent, ${totalAlertsSent} total alerts`);

    return new Response(
      JSON.stringify({
        success: true,
        recipientCount: recipients.length,
        emailsSent,
        totalAlerts: totalAlertsSent,
        _version: VERSION,
      }),
      { status: 200, headers: { "Content-Type": "application/json", ...corsHeaders } }
    );
  } catch (error) {
    console.error(`[${VERSION}] Error:`, error);
    const errorMessage = error instanceof Error ? error.message : "Unknown error";
    return new Response(
      JSON.stringify({ success: false, error: errorMessage, _version: VERSION }),
      { status: 500, headers: { "Content-Type": "application/json", ...corsHeaders } }
    );
  }
});

function logDataCounts(data: DailyData) {
  console.log(`[${VERSION}] Data: ${data.missionActions.length} mission actions, ${data.elearningGroups.length} e-learning, ${data.missionsToInvoice.length} missions invoice, ${data.unbilledActivities.length} unbilled, ${data.missionsNoStartDate.length} no date, ${data.crmCards.length} CRM, ${data.trainingConventions.length} conventions, ${data.reviewArticles.length} reviews, ${data.blockedArticles.length} blocked, ${data.unresolvedComments.length} comments, ${data.upcomingEvents.length} events, ${data.cfpAlerts.length} CFP, ${data.cfpReminders.length} CFP reminders, ${data.pastTrainingsNoInvoice.length} past trainings, ${data.reservations.length} reservations, ${data.okrInitiatives.length} OKR, ${data.logisticsReminders.length} logistics reminders`);
}
