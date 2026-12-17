import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.4";

import { corsHeaders, createErrorResponse, handleCorsPreflightIfNeeded } from "../_shared/cors.ts";
import { formatDateFr, formatDateFr as formatDateFrench } from "../_shared/date-utils.ts";
import { resolveConventionDates } from "./convention-dates.ts";
import { canGenerateConvention } from "./access.ts";
import { resolveConventionSubrogation } from "./convention-subrogation.ts";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

// PDFMonkey template ID for Convention de Formation
const CONVENTION_TEMPLATE_ID = "A9C4C140-4854-40AF-9EFA-BDD88EEA39A4";

interface RequestBody {
  trainingId: string;
  participantId?: string; // For inter/e-learning: generate for specific participant
  /** Renvoie le récapitulatif (montant, subrogation) sans générer le PDF. */
  preview?: boolean;
  mandatairePayeur?: string; // Optional paying agent info
  pricePerParticipant?: number; // Price per participant
}

interface Schedule {
  day_date: string;
  start_time: string;
  end_time: string;
}

interface Participant {
  first_name: string | null;
  last_name: string | null;
  email: string;
}

// Format date range for display
function formatDateRange(schedules: Schedule[]): string {
  if (schedules.length === 0) return "";

  if (schedules.length === 1) {
    return formatDateFrench(schedules[0].day_date);
  }

  // Check if dates are contiguous
  const dates = schedules.map(s => new Date(s.day_date));
  dates.sort((a, b) => a.getTime() - b.getTime());

  const firstDate = dates[0];
  const lastDate = dates[dates.length - 1];

  // If all dates are in the same month
  if (firstDate.getMonth() === lastDate.getMonth() && firstDate.getFullYear() === lastDate.getFullYear()) {
    const dayFirst = firstDate.getDate();
    const dayLast = lastDate.getDate();
    const month = lastDate.toLocaleDateString("fr-FR", { month: "long" });
    const year = lastDate.getFullYear();

    if (schedules.length === 2 && dayLast - dayFirst === 1) {
      return `${dayFirst} et ${dayLast} ${month} ${year}`;
    }

    return `Du ${dayFirst} au ${dayLast} ${month} ${year}`;
  }

  // Different months
  return `Du ${formatDateFrench(schedules[0].day_date)} au ${formatDateFrench(schedules[schedules.length - 1].day_date)}`;
}

// Calculate total hours from schedules (normalized: <= 4h = 3.5h, > 4h = 7h)
function calculateTotalHours(schedules: Schedule[]): number {
  return schedules.reduce((total, schedule) => {
    const [startH, startM] = schedule.start_time.split(":").map(Number);
    const [endH, endM] = schedule.end_time.split(":").map(Number);
    const hours = (endH * 60 + endM - startH * 60 - startM) / 60;
    // Normalized: <= 4h = 3.5h (half day), > 4h = 7h (full day)
    return total + (hours <= 4 ? 3.5 : 7);
  }, 0);
}

// Calculate total days from schedules (normalized: <= 4h = 0.5 day, > 4h = 1 day)
function calculateTotalDays(schedules: Schedule[]): number {
  return schedules.reduce((total, schedule) => {
    const [startH, startM] = schedule.start_time.split(":").map(Number);
    const [endH, endM] = schedule.end_time.split(":").map(Number);
    const hours = (endH * 60 + endM - startH * 60 - startM) / 60;
    return total + (hours <= 4 ? 0.5 : 1);
  }, 0);
}

// Get time range string
function getTimeRange(schedules: Schedule[], defaultHoraires = "9h00-17h00"): string {
  if (schedules.length === 0) return defaultHoraires;

  // Check if all schedules have same times
  const firstSchedule = schedules[0];
  const allSameTimes = schedules.every(
    s => s.start_time === firstSchedule.start_time && s.end_time === firstSchedule.end_time
  );

  if (allSameTimes) {
    const startTime = firstSchedule.start_time.slice(0, 5).replace(":", "h");
    const endTime = firstSchedule.end_time.slice(0, 5).replace(":", "h");
    return `${startTime}-${endTime}`;
  }

  return "Horaires variables (voir planning)";
}

// Format participant list with placeholders for remaining slots
function formatParticipants(participants: Participant[], maxParticipants: number): string[] {
  const formatted = participants.map(p => {
    const name = `${p.first_name || ""} ${p.last_name || ""}`.trim() || "Participant";
    return `${name} ${p.email}`;
  });

  // Fill remaining slots with placeholder text
  if (maxParticipants > 0) {
    const remaining = maxParticipants - participants.length;
    for (let i = 0; i < remaining; i++) {
      formatted.push("Prénom, nom, e-mail");
    }
  }

  return formatted;
}

// Sanitize string for use in filename
function sanitizeForFilename(str: string): string {
  return str
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "") // remove accents
    .replace(/[^a-zA-Z0-9_\- ]/g, "") // remove special chars
    .replace(/\s+/g, "_") // spaces to underscores
    .replace(/_+/g, "_") // collapse multiple underscores
    .trim();
}

// Get format label
function getFormatLabel(formatFormation: string | null, location: string): string {
  if (formatFormation === "e_learning") return "E-learning";

  const isOnline = location?.toLowerCase().includes("visio") ||
    location?.toLowerCase().includes("en ligne") ||
    location?.toLowerCase().includes("distanciel");

  if (isOnline) return "Distanciel (classe virtuelle)";

  return "Presentiel";
}

serve(async (req: Request): Promise<Response> => {
  // Handle CORS preflight
  const corsResponse = handleCorsPreflightIfNeeded(req);
  if (corsResponse) return corsResponse;

  try {
    if (!await canGenerateConvention(req)) {
      return createErrorResponse("Accès réservé aux personnes autorisées à gérer les formations", 403);
    }
    const body: RequestBody = await req.json();
    console.log("Received request:", JSON.stringify(body));

    const {
      trainingId,
      participantId,
      preview = false,
      mandatairePayeur,
      pricePerParticipant: inputPrice,
    } = body;

    if (!trainingId) {
      return new Response(
        JSON.stringify({ error: "trainingId est requis" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const pdfMonkeyApiKey = Deno.env.get("PDFMONKEY_API_KEY");
    if (!pdfMonkeyApiKey) {
      throw new Error("PDFMONKEY_API_KEY is not set");
    }

    const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

    // Fetch training details
    const { data: training, error: trainingError } = await supabase
      .from("trainings")
      .select("*")
      .eq("id", trainingId)
      .single();

    if (trainingError || !training) {
      console.error("Error fetching training:", trainingError);
      return new Response(
        JSON.stringify({ error: "Formation introuvable" }),
        { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }
    if (training.is_free) {
      return new Response(
        JSON.stringify({ error: "Aucune convention n'est générée pour une formation gratuite" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    // Determine convention scope.
    // - Sessions inter (session_type = "inter", ou format inter-entreprises / e-learning) :
    //   la convention est établie par entreprise cliente (commanditaire). Tous les
    //   participants partageant le même commanditaire / la même entreprise figurent
    //   sur une seule convention, et le prix est la somme de leurs inscriptions.
    // - Sessions intra / classe virtuelle intra : convention globale au niveau session.
    const isInterSession =
      training.session_type === "inter" ||
      training.format_formation === "inter-entreprises" ||
      training.format_formation === "inter" ||
      training.format_formation === "e_learning";
    const isIndividualConvention = isInterSession && !!participantId;

    // Check max_participants is set (only required for intra conventions)
    const maxParticipants: number = training.max_participants || 0;
    if (!isIndividualConvention && !isInterSession && maxParticipants < 1) {
      return new Response(
        JSON.stringify({
          error: "Le nombre maximum de participants doit être configuré (minimum 1) avant de générer la convention. Modifiez la formation pour définir ce champ.",
        }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // For inter/e-learning, participantId is required
    if (isInterSession && !participantId) {
      return new Response(
        JSON.stringify({
          error: "participantId est requis pour les formations inter-entreprises et e-learning",
        }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Fetch schedules
    const { data: schedules } = await supabase
      .from("training_schedules")
      .select("*")
      .eq("training_id", trainingId)
      .order("day_date", { ascending: true });

    // Fetch participants based on format
    let participantList: Participant[] = [];
    let singleParticipant: Participant | null = null;
    let groupParticipantIds: string[] = [];

    if (isIndividualConvention && participantId) {
      const PARTICIPANT_FIELDS =
        "id, first_name, last_name, email, company, company_address, company_zip, company_city, sponsor_email, sponsor_first_name, sponsor_last_name, sold_price_ht, formula_id, payment_mode, payment_subrogation";

      // Fetch reference participant
      const { data: participant } = await supabase
        .from("training_participants")
        .select(PARTICIPANT_FIELDS)
        .eq("id", participantId)
        .single();

      if (!participant) {
        return new Response(
          JSON.stringify({ error: "Participant introuvable" }),
          { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      // Regroupe les participants de la même entreprise bénéficiaire :
      // une seule convention pour tout le groupe, montant = somme des inscriptions.
      // Clé principale = entreprise (le bénéficiaire de la convention), repli sur
      // l'email du commanditaire si l'entreprise n'est pas renseignée.
      // Si plusieurs commanditaires coexistent dans la même entreprise, on ne
      // regroupe que ceux rattachés au même commanditaire (ou sans commanditaire).
      const norm = (v: unknown) => (typeof v === "string" ? v.trim().toLowerCase() : "");
      const refSponsor = norm((participant as any).sponsor_email);
      const refCompany = norm((participant as any).company);

      const { data: allParticipants } = await supabase
        .from("training_participants")
        .select(PARTICIPANT_FIELDS)
        .eq("training_id", trainingId)
        .order("added_at", { ascending: true });

      const candidates = refCompany
        ? (allParticipants || []).filter((p) => norm((p as any).company) === refCompany)
        : refSponsor
          ? (allParticipants || []).filter((p) => norm((p as any).sponsor_email) === refSponsor)
          : [];
      const group = refSponsor
        ? candidates.filter((p) => {
            const s = norm((p as any).sponsor_email);
            return s === refSponsor || s === "";
          })
        : candidates;
      participantList = group.length > 0 ? group : [participant];

      groupParticipantIds = participantList
        .map((p) => (p as any).id)
        .filter((id: string | undefined): id is string => !!id);
      if (groupParticipantIds.length === 0) groupParticipantIds = [participantId];

      // Résolution de la durée e-learning (priorité : formule participant → formules du catalogue → défaut global)
      let formulaDureeHeures: number | null = null;
      if ((participant as any).formula_id) {
        // 1. Formule explicitement choisie par le participant
        const { data: formula } = await supabase
          .from("formation_formulas")
          .select("duree_heures")
          .eq("id", (participant as any).formula_id)
          .single();
        formulaDureeHeures = formula?.duree_heures ?? null;
      }
      if (formulaDureeHeures == null && training.catalog_id) {
        // 2. Aucune formule participant : on prend la première durée définie
        //    dans les formules du catalogue de la session
        const { data: catalogFormulas } = await supabase
          .from("formation_formulas")
          .select("duree_heures")
          .eq("formation_config_id", training.catalog_id)
          .not("duree_heures", "is", null)
          .order("created_at", { ascending: true })
          .limit(1);
        formulaDureeHeures = catalogFormulas?.[0]?.duree_heures ?? null;
      }
      (participant as any)._formulaDureeHeures = formulaDureeHeures;

      singleParticipant = participant;
    } else {
      // Fetch all participants for intra
      const { data: participants } = await supabase
        .from("training_participants")
        .select("first_name, last_name, email")
        .eq("training_id", trainingId)
        .order("added_at", { ascending: true });

      participantList = participants || [];
    }


    // La subrogation est lue en base : aucun appelant ne peut l'oublier ni l'imposer.
    const subrogationResult = resolveConventionSubrogation(
      isIndividualConvention ? "participants" : "session",
      training,
      participantList,
    );
    if (subrogationResult.ok === false) {
      return new Response(
        JSON.stringify({ error: subrogationResult.error, code: "subrogation_mismatch" }),
        { status: 409, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }
    const subrogation = subrogationResult.subrogation;

    const scheduleList = schedules || [];

    // Fetch all convention settings from app_settings in one query
    const { data: allSettings } = await supabase
      .from("app_settings")
      .select("setting_key, setting_value")
      .in("setting_key", [
        "tva_rate",
        "convention_default_price_ht",
        "elearning_default_duration",
        "elearning_horaires_text",
        "elearning_lieu_text",
        "convention_default_horaires",
        "convention_moyen_pedagogique",
        "convention_frais_default",
        "convention_affiche_frais",
      ]);

    const settings: Record<string, string> = {};
    for (const s of allSettings || []) {
      settings[s.setting_key] = s.setting_value || "";
    }

    const tvaRate = settings["tva_rate"] ? parseFloat(settings["tva_rate"]) : 20;
    const defaultPriceHt = settings["convention_default_price_ht"] ? parseFloat(settings["convention_default_price_ht"]) : 1250;
    const elearningDefaultDuration = settings["elearning_default_duration"] || "7";
    const elearningHorairesText = settings["elearning_horaires_text"] || "Formation accessible en ligne à votre rythme";
    const elearningLieuText = settings["elearning_lieu_text"] || "En ligne (plateforme e-learning)";
    const defaultHoraires = settings["convention_default_horaires"] || "9h00-17h00";
    const moyenPedagogique = settings["convention_moyen_pedagogique"] || "SuperTilt";
    const fraisDefault = settings["convention_frais_default"] || "0";
    const afficheFrais = settings["convention_affiche_frais"] || "Non";

    // Calculate price.
    // Convention par entreprise (inter) : le montant contractuel est la SOMME des
    // inscriptions des participants figurant sur la convention.
    const fallbackUnitPrice = Number(inputPrice || training.sold_price_ht || defaultPriceHt);
    const basePriceHt = isIndividualConvention
      ? participantList.reduce((sum, p) => {
          const unit = (p as any).sold_price_ht;
          return sum + (unit != null && unit !== "" ? Number(unit) : fallbackUnitPrice);
        }, 0)
      : fallbackUnitPrice;

    // For intra (and global conventions), surface ancillary fees as FRAIS so they
    // appear as a separate line on the convention PDF and are summed into the total.
    const ancillaryFees = !isIndividualConvention && (training as any).ancillary_fees_ht
      ? Number((training as any).ancillary_fees_ht)
      : 0;
    // PRIX sent to PDFMonkey must be the total amount (sold price + ancillary fees)
    // because the convention template renders PRIX as the contractual total.
    const priceHt = basePriceHt + ancillaryFees;
    // Les frais sont systématiquement intégrés dans PRIX. On n'envoie plus jamais
    // de FRAIS séparés à PDFMonkey (FRAIS=0, AFFICHE_FRAIS=Non).
    const fraisValue = "0";
    const displayFrais = "Non";

    // Build client name and address
    let clientName = training.client_name;
    // Pour les conventions individuelles (inter/e-learning), l'adresse est celle
    // du participant — on ne replie PAS sur training.client_address qui est
    // l'adresse de l'organisme, pas du client.
    let clientAddress = isIndividualConvention ? "" : (training.client_address || "");

    // For inter-entreprises individual convention, use participant's company if available
    if (isIndividualConvention && singleParticipant) {
      const participantWithCompany = singleParticipant as Participant & {
        company?: string;
        company_address?: string | null;
        company_zip?: string | null;
        company_city?: string | null;
        sponsor_first_name?: string;
        sponsor_last_name?: string;
      };
      if (participantWithCompany.company) {
        clientName = participantWithCompany.company;
      }
      const addrParts = [
        participantWithCompany.company_address,
        [participantWithCompany.company_zip, participantWithCompany.company_city]
          .filter(Boolean).join(" "),
      ].filter((p) => p && p.trim().length > 0);
      if (addrParts.length > 0) {
        clientAddress = addrParts.join(", ");
      }
    }

    if (mandatairePayeur) {
      clientAddress += ` – Mandataire Payeur : ${mandatairePayeur}`;
    }

    // PRIX already includes ancillary fees → PRIX_TTC computed directly on it
    const prixTtc = priceHt * (1 + tvaRate / 100);


    // Build the payload for PDFMonkey

    const conventionDates = resolveConventionDates(training, formatDateRange(scheduleList));
    if (!conventionDates) {
      return new Response(JSON.stringify({
        error: "Dates de formation manquantes : renseignez la date de début (e-learning) ou le planning avant de générer la convention (mention exigée par les OPCO).",
      }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    const payload = {
      CLIENT: clientName,
      ADRESSE: clientAddress,
      TITRE_FORMATION: training.training_name,
      FORMAT: getFormatLabel(training.format_formation, training.location),
      PARTICIPANTS: isIndividualConvention
        ? Math.max(participantList.length, 1).toString()
        : (maxParticipants > 0 ? maxParticipants.toString() : "1"),

      URL_PROGRAMME_FORMATION: training.program_file_url || "",
      DATES: conventionDates,
      JOURS: training.format_formation === "e_learning"
        ? ((singleParticipant as any)?._formulaDureeHeures || elearningDefaultDuration).toString()
        : calculateTotalHours(scheduleList).toString(),
      NOMBRE_JOURS: training.format_formation === "e_learning"
        ? ((singleParticipant as any)?._formulaDureeHeures || elearningDefaultDuration).toString()
        : calculateTotalDays(scheduleList).toString(),
      HORAIRES: training.format_formation === "e_learning"
        ? elearningHorairesText
        : getTimeRange(scheduleList, defaultHoraires),
      LIEU: training.format_formation === "e_learning"
        ? elearningLieuText
        : training.location,
      STAGIAIRES: isIndividualConvention
        ? formatParticipants(participantList, participantList.length)
        : formatParticipants(participantList, maxParticipants),
      PRIX: priceHt.toString(),
      TVA: tvaRate.toString(),
      PRIX_TTC: prixTtc.toFixed(2),
      FRAIS: fraisValue,
      AFFICHE_FRAIS: displayFrais,

      SUBROGATION: subrogation ? "Oui" : "Non",
      MOYEN_PEDAGOGIQUE: moyenPedagogique,
      _date: new Date().toISOString().split("T")[0],
    };

    if (preview) {
      return new Response(
        JSON.stringify({
          preview: true,
          subrogation,
          totalPriceHt: priceHt,
          participantsCount: participantList.length,
          clientName,
          conventionType: isIndividualConvention ? "individual" : "global",
        }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    console.log("PDFMonkey payload:", JSON.stringify(payload));
    console.log("Convention type:", isIndividualConvention ? "individual (inter/e-learning)" : "global (intra)");

    // Create document
    const createResponse = await fetch("https://api.pdfmonkey.io/api/v1/documents", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${pdfMonkeyApiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        document: {
          document_template_id: CONVENTION_TEMPLATE_ID,
          payload: payload,
          status: "pending",
        },
      }),
    });

    if (!createResponse.ok) {
      const errorText = await createResponse.text();
      console.error("PDFMonkey create error:", errorText);
      throw new Error(`Erreur creation PDF: ${errorText}`);
    }

    const createData = await createResponse.json();
    const documentId = createData.document.id;
    console.log(`Document created with ID: ${documentId}`);

    // Poll for completion
    let attempts = 0;
    const maxAttempts = 30;

    while (attempts < maxAttempts) {
      await new Promise((resolve) => setTimeout(resolve, 2000));

      const statusResponse = await fetch(
        `https://api.pdfmonkey.io/api/v1/documents/${documentId}`,
        {
          headers: {
            "Authorization": `Bearer ${pdfMonkeyApiKey}`,
          },
        }
      );

      if (!statusResponse.ok) {
        throw new Error("Erreur verification statut PDF");
      }

      const statusData = await statusResponse.json();
      const status = statusData.document.status;

      console.log(`Document status: ${status}`);

      if (status === "success") {
        const pdfUrl = statusData.document.download_url;
        console.log(`PDF ready: ${pdfUrl}`);

        // Save convention URL to training (only for intra/global convention)
        if (!isIndividualConvention) {
          try {
            await supabase
              .from("trainings")
              .update({ convention_file_url: pdfUrl, convention_subrogation: subrogation })
              .eq("id", trainingId);
            console.log("Convention URL saved to training");
          } catch (saveError) {
            console.warn("Failed to save convention URL:", saveError);
          }
        }

        // Save convention URL and document ID on every participant covered by the
        // convention (tous les participants de la même entreprise / commanditaire)
        if (isIndividualConvention && groupParticipantIds.length > 0) {
          try {
            await supabase
              .from("training_participants")
              .update({
                convention_file_url: pdfUrl,
                convention_document_id: documentId,
                convention_subrogation: subrogation,
              })
              .in("id", groupParticipantIds);
            console.log(`Convention saved on ${groupParticipantIds.length} participant(s)`);
          } catch (saveError) {
            console.warn("Failed to save convention data on participant:", saveError);
          }
        }


        // Log activity
        try {
          await supabase.from("activity_logs").insert({
            action_type: "convention_formation_generated",
            recipient_email: singleParticipant?.email || training.sponsor_email || null,
            details: {
              training_id: trainingId,
              training_name: training.training_name,
              client_name: clientName,
              pdf_url: pdfUrl,
              document_id: documentId,
              subrogation: subrogation,
              nb_participants: participantList.length,
              convention_type: isIndividualConvention ? "individual" : "global",
              participant_id: participantId || null,
              participant_name: singleParticipant
                ? `${singleParticipant.first_name || ""} ${singleParticipant.last_name || ""}`.trim()
                : null,
            },
          });
        } catch (logError) {
          console.warn("Failed to log activity:", logError);
        }

        // Build filename: Convention_CLIENT_FORMATION.pdf
        const clientPart = sanitizeForFilename(clientName || "Client");
        const formationPart = sanitizeForFilename(training.training_name || "Formation");
        // Le nom du participant n'est ajouté que si la convention ne couvre qu'une personne
        const participantPart = singleParticipant && participantList.length <= 1
          ? `_${sanitizeForFilename(`${singleParticipant.first_name || ""} ${singleParticipant.last_name || ""}`.trim() || "Participant")}`
          : "";
        const fileName = `Convention_${clientPart}_${formationPart}${participantPart}.pdf`;

        return new Response(
          JSON.stringify({
            success: true,
            pdfUrl,
            documentId,
            fileName,
            conventionType: isIndividualConvention ? "individual" : "global",
            participantId: participantId || null,
            participantIds: groupParticipantIds,
            participantsCount: participantList.length,
            clientName,
            totalPriceHt: priceHt,
            subrogation,
            message: "Convention de formation generee avec succes",
          }),
          { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }

        );
      } else if (status === "failure") {
        throw new Error(`Generation PDF echouee: ${statusData.document.failure_cause}`);
      }

      attempts++;
    }

    throw new Error("Delai de generation PDF depasse");
  } catch (error: unknown) {
    console.error("Error:", error);
    const errorMessage = error instanceof Error ? error.message : "Unknown error";
    return createErrorResponse(errorMessage, 500, { cause: error, fn: "generate-convention-formation" });
  }
});
