import { getSenderEmail } from "../_shared/email-settings.ts";
import { SITE_COMMENT_CUTOFF, siteCommentRecipients } from "../_shared/site-comment-recipients.ts";
import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import {
  handleCorsPreflightIfNeeded,
  createJsonResponse,
  createErrorResponse,
} from "../_shared/mod.ts";
import { skipIfNonWorkingDay } from "../_shared/working-days.ts";
import {
  fetchAllDailyData,
  fetchUnfinalizedAuthorContracts,
  userCanSee,
  type Recipient,
} from "../_shared/daily-data-fetchers.ts";
import { getSupabaseClient } from "../_shared/supabase-client.ts";
import { buildFollowUpActions } from "../_shared/feedback-follow-ups.ts";
import { fetchPendingPrerequisiteDecisions, buildPrerequisiteDecisionActions } from "../_shared/prerequisite-decision-alerts.ts";
import { fetchTrainingFormulaIssues, trainingFormulaAlertRecipients } from "../_shared/training-formula-alerts.ts";
import { fetchMissingTrainingAccess } from "../_shared/training-access.ts";
import { fetchExpiringArchives } from "../_shared/company-archives.ts";
import { cfpAlertLink, cfpCountdownLabel, cfpEventLabel } from "../_shared/cfp-alerts.ts";
import { tenderHealthLabel } from "../_shared/tender-health.ts";
import { formatEuroHt, invoiceLineLabel } from "../_shared/post-training-actions.ts";

/**
 * Generate Daily Actions
 *
 * Called daily at 7:05 AM (after the digest email).
 * Creates action items in daily_actions table.
 *
 * Data fetching is shared with process-logistics-reminders via _shared/daily-data-fetchers.ts.
 */

const VERSION = "generate-daily-actions@2.1.0";

interface ActionRow {
  user_id: string;
  action_date: string;
  category: string;
  title: string;
  description: string | null;
  link: string;
  entity_type: string;
  entity_id: string;
}

serve(async (req) => {
  console.log(`[${VERSION}] Starting...`);

  const corsResponse = handleCorsPreflightIfNeeded(req);
  if (corsResponse) return corsResponse;

  try {
    const { getAppUrls } = await import("../_shared/app-urls.ts");
    const urls = await getAppUrls();
    const appUrl = urls.app_url;
    const supabase = getSupabaseClient();

    // Skip on non-working days (weekends by default, configurable in app_settings)
    const skip = await skipIfNonWorkingDay(supabase, VERSION);
    if (skip) return skip;

    const today = new Date().toISOString().split("T")[0];

    // ── Fetch all data using shared fetchers ──
    const data = await fetchAllDailyData(supabase, today);
    const { recipients } = data;

    if (recipients.length === 0) {
      return createJsonResponse({ success: true, message: "No recipients", _version: VERSION });
    }

    console.log(`[${VERSION}] ${recipients.length} recipients, building actions...`);

    // ── Build per-user and global action lists ──
    // "global" = visible to all users
    // "perUser" = filtered by assignedTo
    // "strictAssigned" = only visible to the assigned user (not even admins see others')
    interface ActionDef {
      category: string;
      title: string;
      description: string | null;
      link: string;
      entityType: string;
      entityId: string;
      assignedTo?: string | null;
      scope: "global" | "perUser" | "strictAssigned";
    }

    const actions: ActionDef[] = [];
    const archiveToday = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' }).format(new Date());
    const expiringArchives = await fetchExpiringArchives(supabase, archiveToday);
    for (const doc of expiringArchives) {
      for (const recipient of recipients.filter(r => r.isAdmin)) {
        actions.push({ category: 'archives_expiration', title: doc.file_name, description: `Document valable jusqu’au ${doc.valid_until} : archiver la version renouvelée.`, link: `${appUrl}/archives`, entityType: 'admin_document', entityId: doc.id, assignedTo: recipient.userId, scope: 'strictAssigned' });
      }
    }

    const [formulaIssues, formationAccess] = await Promise.all([
      fetchTrainingFormulaIssues(supabase, today),
      supabase.from("user_module_access").select("user_id").eq("module", "formations"),
    ]);
    if (formationAccess.error) throw formationAccess.error;
    const formationUserIds = new Set((formationAccess.data || []).map((r) => r.user_id as string));
    const accessIssues = await fetchMissingTrainingAccess(supabase, today);
    for (const t of accessIssues) {
      for (const r of recipients.filter(r => r.isAdmin || (r.userId === t.assigned_to && formationUserIds.has(r.userId)))) {
        actions.push({ category: "formations_acces_manquants", title: t.training_name || "Formation", description: "Session présentielle dans moins de 7 jours sans instructions d'accès", link: `${appUrl}/formations/${t.id}/edit#access-instructions`, entityType: "training", entityId: t.id || "", assignedTo: r.userId, scope: "strictAssigned" });
      }
    }
    for (const t of formulaIssues) {
      for (const userId of trainingFormulaAlertRecipients(t, recipients, formationUserIds)) {
        actions.push({
          category: "formations_tarifs_manquants",
          title: t.training_name,
          description: `Session du ${new Date(`${t.start_date}T12:00:00`).toLocaleDateString("fr-FR", { timeZone: "Europe/Paris" })} : aucun tarif boutique associé. Vérifier les formules associées à cette session.`,
          link: `${appUrl}/formations/${t.id}`,
          entityType: "training", entityId: t.id,
          assignedTo: userId, scope: "strictAssigned",
        });
      }
    }

    // 0. Missions — Actions à traiter
    for (const m of data.missionActions) {
      const label = m.clientName ? `${m.clientName} — ${m.title}` : m.title;
      const emoji = m.emoji ? `${m.emoji} ` : "";
      const dateLabel = m.actionDate === today
        ? "Aujourd'hui"
        : `En retard (${new Date(m.actionDate).toLocaleDateString("fr-FR", { day: "numeric", month: "short" })})`;
      actions.push({
        category: "missions_actions",
        title: `${emoji}${label}`,
        description: `${m.actionText}${m.isOverdue ? ` — ⚠️ ${dateLabel}` : ""}`,
        link: `${appUrl}/missions/${m.id}`,
        entityType: "mission", entityId: m.id,
        assignedTo: m.assignedTo, scope: "perUser",
      });
    }

    // 0b. E-learning groupes privés
    for (const t of data.elearningGroups) {
      actions.push({
        category: "elearning_groupe",
        title: `💬 ${t.trainingName}`,
        description: "Répondre aux messages du groupe privé",
        link: t.privateGroupUrl,
        entityType: "training", entityId: t.id,
        assignedTo: t.assignedTo, scope: "perUser",
      });
    }

    // 1. Missions à facturer
    for (const m of data.missionsToInvoice) {
      const label = m.clientName ? `${m.clientName} — ${m.title}` : m.title;
      const emoji = m.emoji ? `${m.emoji} ` : "";
      actions.push({
        category: "missions_a_facturer",
        title: `${emoji}${label}`,
        description: `${m.remaining.toLocaleString("fr-FR")} € à facturer`,
        link: `${appUrl}/missions/${m.id}`,
        entityType: "mission", entityId: m.id,
        assignedTo: m.assignedTo, scope: "perUser",
      });
    }

    // 1c. Activités non facturées
    for (const m of data.unbilledActivities) {
      const label = m.clientName ? `${m.clientName} — ${m.title}` : m.title;
      const emoji = m.emoji ? `${m.emoji} ` : "";
      actions.push({
        category: "missions_activites_non_facturees",
        title: `${emoji}${label}`,
        description: `${m.activityCount} activité(s) non facturée(s) — ${m.totalUnbilled.toLocaleString("fr-FR")} €`,
        link: `${appUrl}/missions/${m.missionId}`,
        entityType: "mission", entityId: m.missionId,
        assignedTo: m.assignedTo, scope: "perUser",
      });
    }

    // 1b. Missions sans date
    for (const m of data.missionsNoStartDate) {
      const label = m.clientName ? `${m.clientName} — ${m.title}` : m.title;
      const emoji = m.emoji ? `${m.emoji} ` : "";
      actions.push({
        category: "missions_sans_date",
        title: `${emoji}${label}`,
        description: "Date de début à définir",
        link: `${appUrl}/missions/${m.id}`,
        entityType: "mission", entityId: m.id,
        assignedTo: m.assignedTo, scope: "perUser",
      });
    }

    // 2-4. CRM cards
    for (const card of data.crmCards) {
      const label = card.company ? `${card.company} — ${card.title}` : card.title;
      const emoji = card.emoji ? `${card.emoji} ` : "";
      const value = card.estimatedValue && card.estimatedValue > 0
        ? `${card.estimatedValue.toLocaleString("fr-FR")} €` : null;
      actions.push({
        category: card.category,
        title: `${emoji}${label}`,
        description: value,
        link: `${appUrl}/crm`,
        entityType: "crm_card", entityId: card.id,
        assignedTo: card.assignedTo, scope: "perUser",
      });
    }

    // 5. Training conventions
    for (const t of data.trainingConventions) {
      const dateStr = new Date(t.startDate).toLocaleDateString("fr-FR", { day: "numeric", month: "long" });
      const issueLabels: Record<string, string> = {
        not_generated: "Convention non générée",
        not_signed: "Convention non signée",
        pending_signature: "Signature électronique en attente",
      };
      const label = issueLabels[t.issue];
      const names = t.participantNames?.length ? ` pour : ${t.participantNames.join(", ")}` : "";
      actions.push({
        category: "formations_conventions",
        title: t.trainingName,
        description: `${label}${names} (${dateStr})`,
        link: `${appUrl}/formations/${t.trainingId}`,
        entityType: "training", entityId: t.trainingId,
        assignedTo: t.assignedTo, scope: "perUser",
      });
    }

    // 6. Articles en relecture (strictAssigned, one per assigned user)
    for (const card of data.reviewArticles) {
      for (const userId of card.assignedUserIds) {
        actions.push({
          category: "articles_relire",
          title: card.title,
          description: `En relecture — ${card.columnName}`,
          link: `${appUrl}/supertilt-fr/newsletter?card=${card.id}`,
          entityType: "content_card", entityId: card.id,
          assignedTo: userId, scope: "strictAssigned",
        });
      }
    }

    // 6bis. Commentaires non résolus — groupés par article (strictAssigned, one per target user)
    for (const c of data.unresolvedComments) {
      for (const uid of c.targetUserIds) {
        actions.push({
          category: "commentaires_contenu",
          title: `💬 ${c.cardTitle}`,
          description: `${c.commentCount} commentaire${c.commentCount > 1 ? "s" : ""} non résolu${c.commentCount > 1 ? "s" : ""}`,
          link: `${appUrl}/supertilt-fr/newsletter?card=${c.cardId}`,
          entityType: "card_comments", entityId: c.cardId,
          assignedTo: uid, scope: "strictAssigned",
        });
      }
    }

    // 6b. Articles bloqués (global)
    for (const card of data.blockedArticles) {
      actions.push({
        category: "articles_bloques",
        title: card.title,
        description: `Colonne : ${card.columnName}`,
        link: `${appUrl}/supertilt-fr/newsletter?card=${card.id}`,
        entityType: "content_card", entityId: card.id,
        scope: "global",
      });
    }

    // 7. Événements approchant
    for (const ev of data.upcomingEvents) {
      const eventDate = new Date(ev.eventDate).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" });
      const daysLabel = ev.daysUntil === 0 ? "Aujourd'hui" : ev.daysUntil === 1 ? "Demain" : `J-${ev.daysUntil}`;
      actions.push({
        category: "evenements",
        title: ev.title,
        description: `${eventDate}${ev.location ? ` — ${ev.location}` : ""} (${daysLabel})`,
        link: `${appUrl}/events/${ev.id}`,
        entityType: "event", entityId: ev.id,
        assignedTo: ev.assignedTo, scope: "perUser",
      });
    }

    // 8. CFP à soumettre
    for (const ev of data.cfpAlerts) {
      const deadlineDate = new Date(ev.cfpDeadline).toLocaleDateString("fr-FR", { day: "numeric", month: "long" });
      actions.push({
        category: "cfp_soumettre",
        title: ev.title,
        description: `Date limite CFP : ${deadlineDate} (${cfpCountdownLabel(ev.daysUntil)}) — événement le ${cfpEventLabel(ev)}${cfpAlertLink(ev) ? ` — ${cfpAlertLink(ev)}` : ""}`,
        link: `${appUrl}/events/${ev.id}`,
        entityType: "event", entityId: ev.id,
        assignedTo: ev.assignedTo, scope: "perUser",
      });
    }

    // 9. CFP année suivante
    for (const ev of data.cfpReminders) {
      actions.push({
        category: "cfp_surveiller",
        title: ev.title,
        description: "Vérifier le CFP de cette année",
        link: `${appUrl}/events/${ev.id}`,
        entityType: "event", entityId: ev.id,
        assignedTo: ev.assignedTo, scope: "perUser",
      });
    }

    // 10. Formations terminées : factures à émettre (une ligne par inscrit·e sur facture, ou la facture de l'intra)
    for (const t of data.pastTrainingsNoInvoice) {
      const formattedDate = new Date(t.endDate).toLocaleDateString("fr-FR", { day: "numeric", month: "long" });
      const ended = `Terminée le ${formattedDate} (il y a ${t.daysAgo}j)`;
      if (t.lines.length === 0) {
        actions.push({
          category: "formations_facture",
          title: t.trainingName,
          description: ended,
          link: `${appUrl}/formations/${t.trainingId}`,
          entityType: "training", entityId: t.trainingId,
          assignedTo: t.assignedTo, scope: "perUser",
        });
        continue;
      }
      for (const line of t.lines) {
        actions.push({
          category: "formations_facture",
          title: line.kind === "intra"
            ? `Facture intra à émettre — ${t.trainingName} (${formatEuroHt(line.amountHt)})`
            : invoiceLineLabel(line),
          description: line.kind === "intra"
            ? [line.company, ended].filter(Boolean).join(" — ")
            : `${t.trainingName} — ${ended}`,
          link: `${appUrl}/formations/${t.trainingId}`,
          entityType: line.kind === "intra" ? "training" : "training_participant",
          entityId: line.participantId || t.trainingId,
          assignedTo: t.assignedTo, scope: "perUser",
        });
      }
    }

    // 10a. Formations terminées : supports dont aucun envoi n'est tracé
    for (const t of data.postTrainingChecks.supportsToSend) {
      const formattedDate = new Date(t.endDate).toLocaleDateString("fr-FR", { day: "numeric", month: "long" });
      actions.push({
        category: "formations_supports",
        title: `Supports à envoyer — ${t.trainingName}`,
        description: `Terminée le ${formattedDate} : aucun envoi de supports tracé${t.hasSupport ? "" : " (aucun support rattaché à la formation)"}`,
        link: `${appUrl}/formations/${t.trainingId}`,
        entityType: "training", entityId: t.trainingId,
        assignedTo: t.assignedTo, scope: "perUser",
      });
    }

    // 10a bis. Formations terminées : prix incohérents et identités manquantes
    for (const p of data.postTrainingChecks.participantIssues) {
      actions.push({
        category: "formations_inscriptions_a_verifier",
        title: `${p.name} — ${p.issues.join(", ")}`,
        description: `${p.trainingName} — terminée le ${new Date(p.endDate).toLocaleDateString("fr-FR", { day: "numeric", month: "long" })}`,
        link: `${appUrl}/formations/${p.trainingId}`,
        entityType: "training_participant", entityId: p.participantId,
        assignedTo: p.assignedTo, scope: "perUser",
      });
    }

    // 10b. Missions signalées « Facture à émettre »
    for (const m of data.missionInvoiceFlags || []) {
      const label = m.clientName ? `${m.clientName} — ${m.title}` : m.title;
      const emoji = m.emoji ? `${m.emoji} ` : "";
      const details = [m.note, m.amount !== null ? `${m.amount.toLocaleString("fr-FR")} €` : null].filter(Boolean).join(" — ");
      actions.push({
        category: "formations_facture",
        title: `${emoji}${label}`,
        description: details || "Facture à émettre",
        link: `${appUrl}/missions/${m.id}`,
        entityType: "mission", entityId: m.id,
        assignedTo: m.assignedTo, scope: "perUser",
      });
    }

    // 11. OKR Initiatives (global)
    for (const init of data.okrInitiatives) {
      actions.push({
        category: "okr_initiatives",
        title: init.title,
        description: `${init.objectiveTitle} → ${init.keyResultTitle} (${init.progressPercentage}%)`,
        link: `${appUrl}/okr`,
        entityType: "okr_initiative", entityId: init.id,
        scope: "global",
      });
    }

    // 12. Réservations
    for (const r of data.reservations) {
      const items = r.pendingItems || [];
      if (items.length === 0) continue;
      const startFormatted = new Date(r.startDate).toLocaleDateString("fr-FR", { day: "numeric", month: "long" });
      const pathMap = { mission: "missions", training: "formations", event: "events" };
      const categoryMap = { mission: "reservations_mission", training: "reservations_formation", event: "reservations_evenement" };
      actions.push({
        category: categoryMap[r.entityType],
        title: `${r.emoji || "📋"} ${r.title}`,
        description: `${items.join(" + ")} à réserver — ${r.location} (${startFormatted})`,
        link: `${appUrl}/${pathMap[r.entityType]}/${r.entityId}`,
        entityType: r.entityType, entityId: r.entityId,
        assignedTo: r.assignedTo, scope: "perUser",
      });
    }

    // 13. Événements passés sans note de synthèse
    for (const ev of data.pastEventsNoSummary) {
      const eventDate = new Date(ev.eventDate).toLocaleDateString("fr-FR", { day: "numeric", month: "long" });
      actions.push({
        category: "evenements_synthese",
        title: ev.title,
        description: `Événement du ${eventDate} — note de synthèse à rédiger`,
        link: `${appUrl}/events/${ev.id}`,
        entityType: "event", entityId: ev.id,
        assignedTo: ev.assignedTo, scope: "perUser",
      });
    }

    // Marchés publics — santé du flux de détection
    // Une seule ligne, pas une par avis : c'est un symptôme, pas une liste de
    // tâches. Sans elle, une chaîne cassée reste invisible jusqu'à l'échéance
    // ratée.
    if (data.tenderBacklog) {
      actions.push({
        category: "marches_publics",
        title: `⚠️ ${data.tenderBacklog.count} avis non analysés`,
        description: `Le plus ancien attend depuis ${data.tenderBacklog.oldestDays} jours — vérifier la chaîne de détection`,
        link: `${appUrl}/crm/marches-publics`,
        entityType: "tender_backlog", entityId: "flux",
        scope: "global",
      });
    }

    for (const state of data.tenderSourceHealth) {
      actions.push({
        category: "marches_publics", title: `⚠️ ${tenderHealthLabel(state)}`,
        description: "Vérifier la réception et la synchronisation de cette source ; absence d'avis ne signifie pas forcément panne.",
        link: `${appUrl}/crm/marches-publics`, entityType: "tender_source_health",
        entityId: state.source, scope: "global",
      });
    }

    // Marchés publics — appels d'offres à décider
    // Priorisés par l'échéance : c'est elle qui commande, pas la date d'arrivée.
    for (const t of data.tendersToDecide) {
      const urgence =
        t.daysLeft === null
          ? "date limite non publiée"
          : t.daysLeft <= 12
            ? `⚠️ J-${t.daysLeft}`
            : `J-${t.daysLeft}`;
      actions.push({
        category: "marches_publics",
        title: `⚖️ ${t.objet.slice(0, 120)}`,
        description: `${t.acheteur ?? "Acheteur non précisé"} — ${urgence} — Go / No Go`,
        link: `${appUrl}/crm/marches-publics`,
        entityType: "tender_opportunity", entityId: t.id,
        scope: "global",
      });
    }

    // 14. Tickets support en attente (global — visible par tous)
    const priorityEmojis: Record<string, string> = { critical: "🔴", high: "🟠", medium: "🟡", low: "🟢" };
    const statusLabels: Record<string, string> = { nouveau: "Nouveau", qualification: "Qualification", vibe_coding: "Vibe Coding" };
    for (const t of data.supportTickets) {
      const emoji = priorityEmojis[t.priority] || "🎫";
      const statusLabel = statusLabels[t.status] || t.status;
      const typeLabel = t.type === "bug" ? "Bug" : "Évolution";
      const daysLabel = t.daysOpen === 0 ? "Aujourd'hui" : `Ouvert depuis ${t.daysOpen}j`;
      actions.push({
        category: "support_tickets",
        title: `${emoji} ${t.ticketNumber} — ${t.title}`,
        description: `${typeLabel} · ${statusLabel} · ${daysLabel}`,
        link: `${appUrl}/support`,
        entityType: "support_ticket", entityId: t.id,
        scope: "global",
      });
    }

    // 15. Testimonial requests to write by hand (assigned to comms manager)
    if (data.pendingEmailDrafts.length > 0) {
      const { data: settingRow } = await supabase
        .from("app_settings")
        .select("setting_value")
        .eq("setting_key", "communication_manager_user_id")
        .maybeSingle();
      const commsManagerId = settingRow?.setting_value || null;

      for (const draft of data.pendingEmailDrafts) {
        actions.push({
          category: "avis_a_demander",
          title: `🌟 Demander un avis / témoignage à ${draft.contactName || draft.contactEmail}`,
          description: `Mission ${draft.missionTitle} · ${draft.contactEmail || ""}`,
          link: `${appUrl}/missions/${draft.missionId}`,
          entityType: "testimonial_request", entityId: draft.id,
          assignedTo: commsManagerId, scope: "perUser",
        });
      }
    }

    // 16. Logistics checklist reminders (items with due_date + notify_days_before)
    const pathMapLogistics: Record<"mission" | "training" | "event", string> = {
      mission: "missions",
      training: "formations",
      event: "events",
    };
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
    for (const item of data.logisticsReminders) {
      const path = pathMapLogistics[item.entityType];
      const dueLabel = item.daysUntilDue <= 0
        ? "échéance dépassée"
        : item.daysUntilDue === 1
          ? "demain"
          : `dans ${item.daysUntilDue} j`;
      const dateLabel = item.startDate ? ` (${fmtLogisticsDate(item.startDate, item.endDate)})` : "";
      actions.push({
        category: ({
          mission: "reservations_mission",
          training: "reservations_formation",
          event: "reservations_evenement",
        } as const)[item.entityType],
        title: `✅ ${item.entityTitle}${dateLabel} — ${item.label}`,
        description: `Logistique à traiter (${dueLabel})`,
        link: `${appUrl}/${path}/${item.entityId}`,
        entityType: "logistics_item", entityId: item.id,
        assignedTo: item.assignedTo, scope: "perUser",
      });
    }

    // 16b. Déplacements : une action par déplacement (ou par bloc en présentiel sans déplacement),
    // close automatiquement dès que l'alerte disparaît (check-daily-actions-completion).
    for (const line of data.travelAlerts) {
      actions.push({
        category: "deplacements",
        title: `🧳 ${line.title}${line.location ? ` (${line.location})` : ""}`,
        description: line.text.charAt(0).toUpperCase() + line.text.slice(1),
        link: `${appUrl}/${pathMapLogistics[line.entityType]}/${line.entityId}?deplacement=${line.tripId ?? line.start}#deplacements`,
        entityType: "travel_alert", entityId: line.key,
        assignedTo: line.assignedTo, scope: "perUser",
      });
    }

    // 17. SuperTilt — order_items à valider / reçues / dropshipping
    for (const v of data.supertiltAlerts) {
      const ageDays = Math.max(0, Math.floor((new Date(today).getTime() - new Date(v.createdAt).getTime()) / 86400000));
      const ageLabel = ageDays === 0 ? "aujourd'hui" : ageDays === 1 ? "depuis hier" : `depuis ${ageDays} j`;
      const orderRef = `Commande ${v.orderNumber ?? v.wcOrderId}`;
      const productLabel = v.productName ?? `Produit #${v.wcOrderId}`;

      // Les formations ne passent pas par le kanban jeux : une formation routée
      // (received) est déjà affectée → aucune action ; une formation bloquée
      // (to_validate) doit être affectée manuellement côté module formations.
      if (v.gameType === "formation") {
        if (v.kanbanStatus !== "to_validate") continue;
        const reason = (v.blockReason ?? "").replace(/^\[Formation\]\s*/, "").trim();
        actions.push({
          category: "supertilt_formation_a_router",
          title: `🎓 ${productLabel} — ${orderRef}`,
          description: `Formation à affecter — ${reason || "routage manuel"} (${ageLabel})${v.customerEmail ? ` — ${v.customerEmail}` : ""}`,
          link: `${appUrl}/formations`,
          entityType: "supertilt_order_item", entityId: v.id,
          scope: "global",
        });
        continue;
      }

      let category: string;
      let title: string;
      let description: string;
      if (v.kanbanStatus === "to_validate") {
        category = "supertilt_a_valider";
        title = `🎲 ${productLabel} — ${orderRef}`;
        description = `Ligne SuperTilt à rattacher au catalogue (${ageLabel})${v.customerEmail ? ` — ${v.customerEmail}` : ""}`;
      } else if (v.kanbanStatus === "received") {
        category = "supertilt_recues";
        title = `📦 ${productLabel} — ${orderRef}`;
        description = `Commande reçue à traiter (${ageLabel})${v.customerEmail ? ` — ${v.customerEmail}` : ""}`;
      } else {
        // dropshipping — red card if a shipment follow-up has already been sent
        category = v.relanceSent ? "supertilt_dropshipping_relance" : "supertilt_dropshipping";
        const prefix = v.relanceSent ? "🔴" : "🚚";
        const stateLabel = v.relanceSent ? "Relance envoyée — toujours pas confirmé" : "Dropshipping en attente d'expédition";
        title = `${prefix} ${productLabel} — ${orderRef}`;
        description = `${stateLabel} (${ageLabel})${v.customerEmail ? ` — ${v.customerEmail}` : ""}`;
      }

      actions.push({
        category,
        title,
        description,
        link: `${appUrl}/commandes-jeux`,
        entityType: "supertilt_order_item", entityId: v.id,
        scope: "global",
      });
    }

    // 17bis. Contrats auteurs signés mais non finalisés (PDF signé manquant depuis plus d'une heure)
    for (const c of await fetchUnfinalizedAuthorContracts(supabase)) {
      const signed = new Date(c.signedAt).toLocaleDateString("fr-FR", { day: "2-digit", month: "2-digit", timeZone: "Europe/Paris" });
      actions.push({
        category: "dropshipping_contrat_non_finalise",
        title: `🔴 ${c.contratReference} — ${c.gameName} : contrat signé non finalisé`,
        description: `Signé le ${signed}, mais le PDF signé, la preuve et la copie par email manquent. Relancer la finalisation depuis la fiche de l'auteur.`,
        link: `${appUrl}/dropshipping/auteurs/${c.invitationId}`,
        entityType: "author_contract", entityId: c.id,
        scope: "global",
      });
    }

    // 17ter. Locations : le statut du contrat pilote la préparation du colis
    for (const r of data.rentalShipping ?? []) {
      const signed = r.signedAt ? new Date(r.signedAt).toLocaleDateString("fr-FR", { day: "2-digit", month: "2-digit", timeZone: "Europe/Paris" }) : "";
      actions.push(r.kind === "prepare" ? {
        category: "location_a_preparer",
        title: `📦 ${r.contratReference} signé${signed ? ` le ${signed}` : ""} : colis à préparer`,
        description: `${r.client} — ${r.gameName}${r.address ? ` — ${r.address}` : ""}`,
        link: `${appUrl}/commandes-jeux`,
        entityType: "supertilt_order_item", entityId: r.id,
        scope: "global",
      } : {
        category: "location_attente_signature",
        title: `⏳ ${r.contratReference} en attente de signature : ne pas expédier`,
        description: `${r.client} — ${r.gameName} — envoyé il y a ${r.ageDays} j, ${r.reminders} relance${r.reminders > 1 ? "s" : ""}`,
        link: `${appUrl}/commandes-jeux`,
        entityType: "supertilt_order_item", entityId: r.id,
        scope: "global",
      });
    }

    // 17bis. Communautés LMS — publications à traiter (travaux sans retour staff)
    for (const c of data.lmsCommunityPending) {
      actions.push({
        category: "lms_communaute",
        title: `💬 ${c.courseTitle}`,
        description: `${c.pendingCount} publication${c.pendingCount > 1 ? "s" : ""} sans retour staff`,
        link: `${appUrl}/lms/communautes/${c.courseId}`,
        entityType: "lms_community", entityId: c.courseId,
        scope: "global",
      });
    }

    // 17ter. E-learning — intégration supertilt.fr incomplète
    for (const i of data.elearningIntegrationIssues) {
      actions.push({
        category: "elearning_integration",
        title: `🔌 ${i.courseTitle} — ${i.statusLabel}`,
        description: i.action,
        link: `${appUrl}/lms/integrations`,
        entityType: "lms_course_integration", entityId: i.courseId,
        scope: "global",
      });
    }

    // 17quater. Transcripts à affecter
    for (const t of data.unassignedTranscripts) {
      actions.push({
        category: "transcripts_a_affecter",
        title: `🎙️ ${t.title}`,
        description: `Transcript du ${new Date(t.createdAt).toLocaleDateString("fr-FR", { day: "numeric", month: "short", timeZone: "Europe/Paris" })} à affecter à une mission, une opportunité ou un événement`,
        link: `${appUrl}/supertilt-fr/transcripts?affectation=non`,
        entityType: "transcript", entityId: t.id,
        scope: "global",
      });
    }

    // 17quinquies. Évaluations à froid bloquées (envoi en échec, ex. email commanditaire manquant)
    const { data: blockedCold } = await supabase
      .from("scheduled_emails")
      .select("id, training_id, email_type, error_message, scheduled_for, trainings(training_name)")
      .eq("status", "pending")
      .in("email_type", ["cold_evaluation", "cold_evaluation_reminder", "participant_cold_evaluation", "participant_cold_evaluation_reminder"])
      .not("error_message", "is", null)
      .lte("scheduled_for", new Date().toISOString());
    for (const e of blockedCold || []) {
      const who = e.email_type.startsWith("participant") ? "participant" : "commanditaire";
      actions.push({
        category: "evaluations_froid_bloquees",
        title: `🧊 ${(e as any).trainings?.training_name || "Formation"} — évaluation à froid ${who} non envoyée`,
        description: e.error_message,
        link: `${appUrl}/formations/${e.training_id}`,
        entityType: "scheduled_email", entityId: e.id,
        scope: "global",
      });
    }

    // 17sexies. Suites à donner aux retours après formation (besoins du questionnaire à froid, suites saisies sur un retour libre)
    const [{ data: coldNeeds }, { data: feedbackFollowUps }] = await Promise.all([
      supabase
        .from("participant_cold_evaluations")
        .select("id, training_id, first_name, last_name, email, besoins_complementaires, trainings(training_name)")
        .eq("etat", "soumis")
        .is("follow_up_done_at", null)
        .neq("besoins_complementaires", "{}"),
      supabase
        .from("training_feedbacks")
        .select("id, training_id, author_name, follow_up, trainings(training_name)")
        .not("follow_up", "is", null)
        .is("follow_up_done_at", null),
    ]);
    actions.push(...buildFollowUpActions(coldNeeds || [], feedbackFollowUps || [], appUrl));

    // 17sexies bis. Prérequis non rempli dans un questionnaire complété : décision à prendre par le formateur
    actions.push(...buildPrerequisiteDecisionActions(await fetchPendingPrerequisiteDecisions(supabase), appUrl));

    // 17septies. Risques qualité : revue arrivée à échéance, risque élevé sans amélioration liée
    const { data: qualityRisks } = await supabase
      .from("quality_risks")
      .select("id, label, criticality, review_date, status, quality_risk_improvements(improvement_id)")
      .neq("status", "closed");
    for (const r of qualityRisks || []) {
      if (r.review_date && r.review_date <= today) {
        actions.push({
          category: "risques_revue",
          title: `🛡️ Revue du risque : ${r.label}`,
          description: `Criticité ${r.criticality} — revue prévue le ${new Date(r.review_date).toLocaleDateString("fr-FR", { day: "numeric", month: "short" })} : réévaluer puis cliquer sur « Revu »`,
          link: `${appUrl}/risques`,
          entityType: "quality_risk", entityId: r.id,
          scope: "global",
        });
      }
      if ((r.criticality ?? 0) >= 8 && !((r as any).quality_risk_improvements?.length)) {
        actions.push({
          category: "risques_sans_amelioration",
          title: `🛡️ Risque coté ${r.criticality} sans amélioration : ${r.label}`,
          description: "Lier ou créer une action d'amélioration qui met en œuvre la mesure",
          link: `${appUrl}/risques`,
          entityType: "quality_risk", entityId: r.id,
          scope: "global",
        });
      }
    }

    // 17octies. Commentaires à créer sur le site : évaluations publiables non encore traitées
    {
      const [{ data: siteEvals }, { data: notifSetting }] = await Promise.all([
        supabase
          .from("training_evaluations")
          .select("id, first_name, last_name, company, appreciation_generale, message_recommandation, date_soumission, trainings(training_name)")
          .eq("etat", "soumis")
          .eq("consent_publication", true)
          .is("site_comment_published_at", null)
          .gte("date_soumission", SITE_COMMENT_CUTOFF),
        supabase.from("app_settings").select("setting_value").eq("setting_key", "evaluation_notification_email").maybeSingle(),
      ]);
      const wanted = new Set(siteCommentRecipients(notifSetting?.setting_value, await getSenderEmail()));
      const assignees = recipients.filter((r) => wanted.has((r.email || "").toLowerCase()));
      for (const ev of siteEvals || []) {
        const who = [ev.first_name, ev.last_name ? `${ev.last_name.charAt(0)}.` : null].filter(Boolean).join(" ") || "Participant";
        const verbatim = (ev.message_recommandation || "").replace(/\s+/g, " ").trim();
        for (const r of assignees) {
          actions.push({
            category: "commentaires_site",
            title: `⭐ ${(ev as any).trainings?.training_name || "Formation"} — ${who}${ev.company ? ` (${ev.company})` : ""}, ${ev.appreciation_generale ?? "?"}/5`,
            description: verbatim ? `« ${verbatim.slice(0, 280)}${verbatim.length > 280 ? "…" : ""} » — cocher une fois le commentaire publié` : "Aucun verbatim — cocher une fois traité",
            link: `${appUrl}/evaluations?evaluation=${ev.id}`,
            entityType: "training_evaluation", entityId: ev.id,
            assignedTo: r.userId, scope: "strictAssigned",
          });
        }
      }
    }

    // 18. Projets (transverses et supertilt.fr) — toutes les actions en attente
    for (const a of data.supertiltActions) {
      const dateLabel = !a.deadline
        ? "En attente"
        : a.deadline === today
          ? "Aujourd'hui"
          : a.isOverdue
            ? `En retard (${new Date(a.deadline).toLocaleDateString("fr-FR", { day: "numeric", month: "short" })})`
            : `Échéance le ${new Date(a.deadline).toLocaleDateString("fr-FR", { day: "numeric", month: "short" })}`;
      for (const targetUserId of a.targetUserIds) actions.push({
        category: "supertilt",
        title: `⚡ ${a.title}`,
        description: [a.assignmentWarning, a.isOverdue
          ? `⚠️ ${dateLabel}${a.description ? ` — ${a.description}` : ""}`
          : (a.description ? `${dateLabel} — ${a.description}` : dateLabel)].filter(Boolean).join(" — "),
        link: a.board === "site" ? `${appUrl}/supertilt-fr/projets` : `${appUrl}/projets-transverses`,
        entityType: "supertilt_action", entityId: a.id,
        assignedTo: targetUserId, scope: "strictAssigned",
      });
    }

    const STRICT_ASSIGNED_CATEGORIES = ["articles_relire", "commentaires_contenu"];

    for (const recipient of recipients) {
      // Delete non-completed actions (will be regenerated)
      await supabase
        .from("daily_actions")
        .delete()
        .eq("user_id", recipient.userId)
        .eq("action_date", today)
        .not('category', 'in', '(qualiopi,watch_sources_validate,watch_sources_subscribe)')
        .eq("is_completed", false);

      // Delete completed strict-assigned actions (may have been reassigned)
      await supabase
        .from("daily_actions")
        .delete()
        .eq("user_id", recipient.userId)
        .eq("action_date", today)
        .in("category", STRICT_ASSIGNED_CATEGORIES)
        .eq("is_completed", true);
    }

    let totalInserted = 0;

    for (const recipient of recipients) {
      const userActions: ActionRow[] = [];

      for (const action of actions) {
        let visible = false;
        if (action.scope === "global") {
          visible = true;
        } else if (action.scope === "strictAssigned") {
          visible = action.assignedTo === recipient.userId;
        } else {
          // perUser: admin sees all, non-admin only sees assigned
          visible = userCanSee(recipient, action.assignedTo ?? null);
        }
        if (!visible) continue;

        userActions.push({
          user_id: recipient.userId,
          action_date: today,
          category: action.category,
          title: action.title,
          description: action.description,
          link: action.link,
          entity_type: action.entityType,
          entity_id: action.entityId,
        });
      }

      if (userActions.length === 0) continue;

      // Deduplicate
      const seen = new Set<string>();
      const deduped = userActions.filter(a => {
        const key = `${a.category}|${a.entity_type}|${a.entity_id}`;
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      });

      const { error } = await supabase
        .from("daily_actions")
        .upsert(deduped, { onConflict: "user_id,action_date,category,entity_type,entity_id" });

      if (error) {
        console.error(`[${VERSION}] Error inserting for user ${recipient.userId}:`, error.message);
      } else {
        totalInserted += deduped.length;
      }
    }

    console.log(`[${VERSION}] Done: ${totalInserted} actions for ${recipients.length} users`);

    return createJsonResponse({
      success: true,
      recipientCount: recipients.length,
      totalActions: totalInserted,
      _version: VERSION,
    });
  } catch (error) {
    console.error(`[${VERSION}] Error:`, error);
    const msg = error instanceof Error ? error.message : "Unknown error";
    return createErrorResponse(msg, 500, { cause: error, fn: "generate-daily-actions" });
  }
});
