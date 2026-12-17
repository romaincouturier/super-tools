import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import {
  handleCorsPreflightIfNeeded,
  createJsonResponse,
  createErrorResponse,
  verifyAuth,
} from "../_shared/mod.ts";
import { getSupabaseClient } from "../_shared/supabase-client.ts";
import { loadProjectAssignees, projectAssignmentTargets } from "../_shared/project-assignee.ts";
import { fetchTrainingFormulaIssues } from "../_shared/training-formula-alerts.ts";
import { fetchMissingTrainingAccess } from "../_shared/training-access.ts";
import { fetchPostTrainingChecks } from "../_shared/post-training-actions.ts";
import { fetchTenderSourceHealth } from "../_shared/tender-health.ts";
import { isConventionRequired } from "../_shared/convention-requirement.ts";
import { isConventionTask } from "../_shared/logistics-convention.ts";
import { travelOverview } from "../_shared/travel-trips.ts";

/**
 * Check Daily Actions Completion (auto-detection)
 *
 * Called from the frontend when the dashboard loads.
 * Re-evaluates pending actions and auto-marks resolved ones.
 */

const VERSION = "check-daily-actions-completion@1.0.0";

serve(async (req) => {
  const corsResponse = handleCorsPreflightIfNeeded(req);
  if (corsResponse) return corsResponse;

  const cronSecret = Deno.env.get("CRON_SECRET");
  if (cronSecret && req.headers.get("x-cron-secret") !== cronSecret) {
    return new Response("Forbidden", { status: 403 });
  }

  try {
    const supabase = getSupabaseClient();

    // Authenticate user
    const authHeader = req.headers.get("Authorization");
    const user = await verifyAuth(authHeader);
    if (!user) {
      return createErrorResponse("Non autorisé", 401);
    }

    const today = new Date().toISOString().split("T")[0];
    const staleTenderSources = new Set((await fetchTenderSourceHealth(supabase)).map(state => state.source));

    // Fetch uncompleted actions for today
    const { data: pendingActions, error: fetchError } = await supabase
      .from("daily_actions")
      .select("*")
      .eq("user_id", user.id)
      .eq("action_date", today)
      .eq("is_completed", false);

    if (fetchError) throw fetchError;
    if (!pendingActions || pendingActions.length === 0) {
      return createJsonResponse({ updated: 0, _version: VERSION });
    }

    // Group by entity type for batch checking
    const missionIds = pendingActions
      .filter((a) => a.entity_type === "mission")
      .map((a) => a.entity_id);

    const crmCardIds = pendingActions
      .filter((a) => a.entity_type === "crm_card")
      .map((a) => a.entity_id);

    const tenderIds = pendingActions
      .filter((a) => a.entity_type === "tender_opportunity")
      .map((a) => a.entity_id);

    const trainingIds = pendingActions
      .filter((a) => a.entity_type === "training")
      .map((a) => a.entity_id);

    const reviewIds = pendingActions
      .filter((a) => a.entity_type === "content_review")
      .map((a) => a.entity_id);

    const commentIds = pendingActions
      .filter((a) => a.entity_type === "review_comment")
      .map((a) => a.entity_id);

    const cardCommentCardIds = pendingActions
      .filter((a) => a.entity_type === "card_comments")
      .map((a) => a.entity_id);

    // Fetch current states
    const [missionsResult, cardsResult, trainingsResult, reviewsResult, commentsResult, cardCommentsResult] = await Promise.all([
      missionIds.length > 0
        ? supabase.from("missions").select("id, consumed_amount, billed_amount, status, start_date").in("id", missionIds)
        : { data: [] },
      crmCardIds.length > 0
        ? supabase.from("crm_cards").select("id, sales_status, column_id").in("id", crmCardIds)
        : { data: [] },
      trainingIds.length > 0
        ? supabase.from("trainings").select("id, convention_file_url, signed_convention_urls, invoice_file_url, train_booked, hotel_booked, restaurant_booked, room_rental_booked, equipment_ready, is_free, excluded_from_bpf_and_audit").in("id", trainingIds)
        : { data: [] },
      reviewIds.length > 0
        ? supabase.from("content_reviews").select("id, status").in("id", reviewIds)
        : { data: [] },
      commentIds.length > 0
        ? supabase.from("review_comments").select("id, status").in("id", commentIds)
        : { data: [] },
      cardCommentCardIds.length > 0
        ? supabase.from("review_comments").select("card_id, status").in("card_id", cardCommentCardIds).eq("status", "pending").is("parent_comment_id", null)
        : { data: [] },
    ]);

    const missions = new Map((missionsResult.data || []).map((m: any) => [m.id, m]));
    const cards = new Map((cardsResult.data || []).map((c: any) => [c.id, c]));
    const trainingsMap = new Map((trainingsResult.data || []).map((t: any) => [t.id, t]));
    const reviewComments = new Map((commentsResult.data || []).map((c: any) => [c.id, c]));
    const reviews = new Map((reviewsResult.data || []).map((r: any) => [r.id, r]));
    // Cards that still have pending comments (card_comments entity type)
    const cardsWithPendingComments = new Set((cardCommentsResult.data || []).map((c: any) => c.card_id));

    // Alertes de déplacement encore d'actualité (null si la lecture échoue : rien n'est clos à tort).
    let activeTravelKeys: Set<string> | null = null;
    if (pendingActions.some((a) => a.entity_type === "travel_alert")) {
      try {
        activeTravelKeys = new Set((await travelOverview(supabase)).map((l) => l.key));
      } catch (e) {
        console.error(`[${VERSION}] travelOverview:`, e instanceof Error ? e.message : e);
      }
    }

    // Tâches convention de la liste logistique : sans objet dès que la
    // formation est exclue du BPF et de l'audit.
    const hiddenConventionItemIds = new Set<string>();
    const logisticsItemIds = pendingActions
      .filter((a) => a.entity_type === "logistics_item")
      .map((a) => a.entity_id);
    if (logisticsItemIds.length > 0) {
      const { data: logisticsItems } = await supabase
        .from("logistics_checklist_items")
        .select("id, entity_id, label")
        .eq("entity_type", "training")
        .in("id", logisticsItemIds);
      const conventionItems = (logisticsItems || []).filter((it: any) => isConventionTask(it.label));
      if (conventionItems.length > 0) {
        const { data: excludedTrainings } = await supabase
          .from("trainings")
          .select("id")
          .eq("excluded_from_bpf_and_audit", true)
          .in("id", [...new Set(conventionItems.map((it: any) => it.entity_id))]);
        const excludedIds = new Set((excludedTrainings || []).map((t: any) => t.id));
        for (const it of conventionItems as any[]) {
          if (excludedIds.has(it.entity_id)) hiddenConventionItemIds.add(it.id);
        }
      }
    }

    // CFP actions: resolve once the CFP has been submitted on the event.
    const cfpEventIds = pendingActions
      .filter((a) => a.category === "cfp_soumettre" || a.category === "cfp_surveiller")
      .map((a) => a.entity_id);
    const eventsMap = new Map<string, any>();
    if (cfpEventIds.length > 0) {
      const { data: cfpEvents } = await supabase
        .from("events")
        .select("id, cfp_submitted_at, status")
        .in("id", cfpEventIds);
      for (const e of cfpEvents || []) eventsMap.set(e.id, e);
    }

    // Also fetch CRM columns to check if cards moved
    const { data: crmColumns } = await supabase
      .from("crm_columns")
      .select("id, name, position")
      .eq("is_archived", false)
      .order("position", { ascending: true });

    const colList = crmColumns || [];
    const firstColId = colList.length > 0 ? colList[0].id : null;
    const contacteColId = colList.find((c: any) => c.name.toLowerCase().includes("contact"))?.id;
    const devisEnvoyeColId = colList.find((c: any) => c.name.toLowerCase().includes("devis envoy"))?.id;

    // Also fetch training participants for convention checks
    const trainIdsToCheck = pendingActions
      .filter((a) => a.entity_type === "training" && (a.category === "formations_conventions" || a.category === "formations_facture"))
      .map((a) => a.entity_id);

    let participantsByTraining = new Map<string, any[]>();
    if (trainIdsToCheck.length > 0) {
      const { data: participants } = await supabase
        .from("training_participants")
        .select("training_id, convention_file_url, signed_convention_url, payment_mode")
        .in("training_id", trainIdsToCheck);
      if (participants) {
        for (const p of participants) {
          const list = participantsByTraining.get(p.training_id) || [];
          list.push(p);
          participantsByTraining.set(p.training_id, list);
        }
      }
    }

    // SuperTilt order lines: resolved once the line is no longer awaiting action
    const orderItemIds = pendingActions
      .filter((a) => a.entity_type === "supertilt_order_item")
      .map((a) => a.entity_id);
    const orderItems = new Map<string, any>();
    if (orderItemIds.length > 0) {
      const { data } = await supabase
        .from("order_items")
        .select("id, kanban_status, archived_at, shipped_confirmed_at, hand_delivered_at")
        .in("id", orderItemIds);
      for (const o of data || []) orderItems.set(o.id as string, o);
    }

    // Contrats auteurs non finalisés : résolus dès que le PDF signé existe
    const authorContractIds = pendingActions.filter((a) => a.entity_type === "author_contract").map((a) => a.entity_id);
    const authorContracts = new Map<string, any>();
    if (authorContractIds.length > 0) {
      const { data } = await supabase.from("distribution_contract_signatures" as any).select("id, status, signed_pdf_url").in("id", authorContractIds);
      for (const c of (data || []) as any[]) authorContracts.set(c.id as string, c);
    }

    // Project board actions: resolved once the card is completed or deleted
    const projectActionIds = pendingActions
      .filter((a) => a.entity_type === "supertilt_action")
      .map((a) => a.entity_id);
    const projectActions = new Map<string, any>();
    const projectTargets = new Map<string, string[]>();
    if (projectActionIds.length > 0) {
      const { data, error } = await supabase
        .from("supertilt_actions")
        .select("id, is_completed, user_id, assigned_to")
        .in("id", projectActionIds);
      if (error) throw error;
      const users = await loadProjectAssignees(supabase);
      for (const p of data || []) {
        projectActions.set(p.id as string, p);
        projectTargets.set(p.id, projectAssignmentTargets(p, users).targetUserIds);
      }
    }
    const ORDER_CATEGORY_STATUS: Record<string, string> = {
      supertilt_a_valider: "to_validate",
      supertilt_formation_a_router: "to_validate",
      supertilt_recues: "received",
      supertilt_dropshipping: "dropshipping",
      supertilt_dropshipping_relance: "dropshipping",
      location_a_preparer: "location_active",
      location_attente_signature: "location_pending",
    };

    // Check each pending action
    const toComplete: string[] = [];
    const formulaIssues = pendingActions.some((a) => a.category === "formations_tarifs_manquants")
      ? new Set((await fetchTrainingFormulaIssues(supabase, today)).map((t) => t.id))
      : new Set<string>();
    const now = new Date().toISOString();
    const accessIssues = pendingActions.some(a => a.category === "formations_acces_manquants")
      ? new Set((await fetchMissingTrainingAccess(supabase, today)).map(t => t.id)) : new Set<string>();
    // Statuts des appels d'offres encore en attente de décision.
    const tenders = new Map<string, { status: string }>();
    if (tenderIds.length > 0) {
      const { data } = await supabase
        .from("tender_opportunities")
        .select("id, status")
        .in("id", tenderIds);
      for (const t of data || []) tenders.set(t.id as string, { status: t.status as string });
    }


    // Factures par inscrit·e
    const invoiceParticipantIds = pendingActions
      .filter((a) => a.category === "formations_facture" && a.entity_type === "training_participant")
      .map((a) => a.entity_id);
    const invoiceParticipants = new Map<string, any>();
    for (let i = 0; i < invoiceParticipantIds.length; i += 100) {
      const { data, error } = await supabase
        .from("training_participants")
        .select("id, invoice_file_url, payment_mode, repositioned_to_training_id")
        .in("id", invoiceParticipantIds.slice(i, i + 100));
      if (error) throw error;
      for (const p of data || []) invoiceParticipants.set(p.id as string, p);
    }

    // Supports à envoyer, prix et identités à vérifier : mêmes règles que la génération
    const postTraining = pendingActions.some((a) => a.category === "formations_supports" || a.category === "formations_inscriptions_a_verifier")
      ? await fetchPostTrainingChecks(supabase, today)
      : { supportsToSend: [], participantIssues: [] };
    const supportsPending = new Set(postTraining.supportsToSend.map((t) => t.trainingId));
    const participantsToCheck = new Set(postTraining.participantIssues.map((p) => p.participantId));

    for (const action of pendingActions) {
      let resolved = false;

      switch (action.category) {
        case "formations_acces_manquants": {
          resolved = !accessIssues.has(action.entity_id);
          break;
        }
        case "formations_tarifs_manquants": {
          resolved = !formulaIssues.has(action.entity_id);
          break;
        }
        case "missions_a_facturer": {
          const m = missions.get(action.entity_id);
          if (m) {
            const consumed = Number(m.consumed_amount) || 0;
            const billed = Number(m.billed_amount) || 0;
            if (billed >= consumed || m.status === "cancelled") resolved = true;
          }
          break;
        }

        case "missions_sans_date": {
          const m = missions.get(action.entity_id);
          if (m) {
            if (m.start_date || m.status === "cancelled") resolved = true;
          }
          break;
        }

        case "missions_activites_non_facturees": {
          // Check if all billable activities for this mission are now billed
          const { data: remaining } = await supabase
            .from("mission_activities")
            .select("id")
            .eq("mission_id", action.entity_id)
            .eq("is_billed", false)
            .gt("billable_amount", 0)
            .limit(1);
          if (!remaining || remaining.length === 0) resolved = true;
          break;
        }

        case "devis_a_faire": {
          const c = cards.get(action.entity_id);
          if (c) {
            if (c.sales_status !== "OPEN" || c.column_id !== contacteColId) resolved = true;
          } else {
            resolved = true; // card deleted
          }
          break;
        }

        // Une action de tableau projet est traitée dès que la carte est
        // terminée sur le tableau (ou supprimée).
        case "supertilt": {
          const p = projectActions.get(action.entity_id);
          if (!p || p.is_completed || !projectTargets.get(action.entity_id)?.includes(user.id)) resolved = true;
          break;
        }

        // Un appel d'offres est traité dès qu'il quitte la file de décision,
        // que ce soit par un Go, un No Go ou l'expiration automatique.
        case "marches_publics": {
          if (action.entity_type === "tender_source_health") {
            resolved = !staleTenderSources.has(action.entity_id);
            break;
          }
          const t = tenders.get(action.entity_id);
          // Ligne absente = supprimée : plus rien à décider non plus.
          if (!t || !["raw", "to_review"].includes(t.status)) resolved = true;
          break;
        }

        case "opportunites": {
          const c = cards.get(action.entity_id);
          if (c) {
            if (c.sales_status !== "OPEN" || c.column_id !== firstColId) resolved = true;
          } else {
            resolved = true;
          }
          break;
        }

        case "devis_a_relancer": {
          const c = cards.get(action.entity_id);
          if (c) {
            if (c.sales_status !== "OPEN" || c.column_id !== devisEnvoyeColId) resolved = true;
          } else {
            resolved = true;
          }
          break;
        }

        case "formations_conventions": {
          const t = trainingsMap.get(action.entity_id);
          if (t) {
            if (!isConventionRequired(t)) { resolved = true; break; }
            const desc = action.description || "";
            if (desc.includes("non générée")) {
              // Check if convention is now generated
              if (t.convention_file_url) {
                resolved = true;
              } else {
                // Check participants for inter/e-learning
                const parts = participantsByTraining.get(action.entity_id) || [];
                const missingCount = parts.filter((p: any) => !p.convention_file_url && p.payment_mode !== "online").length;
                if (missingCount === 0) resolved = true;
              }
            } else if (desc.includes("non signée") || desc.includes("en attente")) {
              if (t.signed_convention_urls && t.signed_convention_urls.length > 0) {
                resolved = true;
              } else {
                const parts = participantsByTraining.get(action.entity_id) || [];
                const unsignedCount = parts.filter((p: any) =>
                  p.convention_file_url && !p.signed_convention_url && p.payment_mode !== "online"
                ).length;
                if (unsignedCount === 0) resolved = true;
              }
            }
          }
          break;
        }

        case "formations_supports": {
          resolved = !supportsPending.has(action.entity_id);
          break;
        }

        case "formations_inscriptions_a_verifier": {
          resolved = !participantsToCheck.has(action.entity_id);
          break;
        }

        case "formations_facture": {
          if (action.entity_type === "training_participant") {
            // Ligne par inscrit·e : close dès que la facture est déposée, que le paiement
            // n'est plus sur facture, ou que la personne est repositionnée ou supprimée.
            const p = invoiceParticipants.get(action.entity_id);
            resolved = !p || !!p.invoice_file_url || p.payment_mode !== "invoice" || !!p.repositioned_to_training_id;
            break;
          }
          const t = trainingsMap.get(action.entity_id);
          if (t && (t.is_free || t.invoice_file_url)) resolved = true;
          // Also check if all participants paid online
          if (t && !t.invoice_file_url) {
            const parts = participantsByTraining.get(action.entity_id) || [];
            if (parts.length > 0 && parts.every((p: any) => p.payment_mode === "online")) {
              resolved = true;
            }
          }
          break;
        }

        case "articles_relire": {
          const r = reviews.get(action.entity_id);
          if (r && !["pending", "in_review"].includes(r.status)) resolved = true;
          if (!r) resolved = true; // review deleted
          break;
        }

        case "reservations_formation": {
          const t = trainingsMap.get(action.entity_id);
          if (t) {
            // Check all booking fields — if all relevant ones are done, resolve
            const allBooked = t.train_booked && t.hotel_booked && t.restaurant_booked !== false && t.room_rental_booked !== false && t.equipment_ready;
            if (allBooked) resolved = true;
          }
          break;
        }

        case "commentaires_contenu": {
          if (action.entity_type === "card_comments") {
            // Consolidated: resolved when no more pending comments on this card
            resolved = !cardsWithPendingComments.has(action.entity_id);
          } else {
            // Legacy: individual comment check
            const c = reviewComments.get(action.entity_id);
            if (c && c.status !== "pending") resolved = true;
            if (!c) resolved = true; // comment deleted
          }
          break;
        }

        // Events: informational, don't auto-complete.
        case "evenements":
          break;

        // CFP: resolve once submitted (cfp_submitted_at set) or event gone/cancelled.
        case "cfp_soumettre":
        case "cfp_surveiller": {
          const ev = eventsMap.get(action.entity_id);
          if (!ev || ev.cfp_submitted_at || ev.status === "cancelled") resolved = true;
          break;
        }
      }

      // Déplacements : l'action se clôt dès que le déplacement n'a plus rien à régler.
      if (action.entity_type === "travel_alert" && activeTravelKeys && !activeTravelKeys.has(action.entity_id)) {
        resolved = true;
      }

      if (action.entity_type === "logistics_item" && hiddenConventionItemIds.has(action.entity_id)) {
        resolved = true;
      }

      if (action.entity_type === "author_contract") {
        const c = authorContracts.get(action.entity_id);
        if (!c || c.status !== "signed" || c.signed_pdf_url) resolved = true;
      }

      if (action.entity_type === "supertilt_order_item") {
        const o = orderItems.get(action.entity_id);
        const expected = ORDER_CATEGORY_STATUS[action.category];
        if (!o || o.archived_at || o.shipped_confirmed_at || o.hand_delivered_at || (expected && o.kanban_status !== expected)) {
          resolved = true;
        }
      }

      if (resolved) {
        toComplete.push(action.id);
      }
    }

    // Batch update resolved actions
    let updated = 0;
    if (toComplete.length > 0) {
      const { error: updateError } = await supabase
        .from("daily_actions")
        .update({
          is_completed: true,
          completed_at: now,
          auto_completed: true,
        })
        .in("id", toComplete);

      if (updateError) {
        console.error(`[${VERSION}] Update error:`, updateError.message);
      } else {
        updated = toComplete.length;
      }
    }

    console.log(`[${VERSION}] Checked ${pendingActions.length} actions, auto-completed ${updated}`);

    return createJsonResponse({
      checked: pendingActions.length,
      updated,
      _version: VERSION,
    });
  } catch (error) {
    console.error(`[${VERSION}] Error:`, error);
    const msg = error instanceof Error ? error.message : "Unknown error";
    return createErrorResponse(msg);
  }
});
