import { handleFileUpload } from "../_shared/upload-handler.ts";
import { sanitizeFileName } from "../_shared/file-utils.ts";
import { RECEIPTS_BUCKET, RECEIPTS_PREFIX } from "../_shared/travel-trips.ts";

/**
 * Justificatif (PDF ou photo) d'un frais de déplacement. Parcours partagé `handleFileUpload` :
 * appelant de l'équipe, dépôt en stockage privé, puis rattachement au frais, avec retrait du
 * fichier si le rattachement échoue. L'ancien justificatif du frais est supprimé.
 */
const ACCEPTED = /^(application\/pdf|image\/(jpeg|png|webp|heic|heif))$/;
const MAX_BYTES = 15 * 1024 * 1024;

Deno.serve((req) =>
  handleFileUpload<{ expenseId: string; tripId: string }>(req, {
    bucket: RECEIPTS_BUCKET,
    name: "upload-travel-receipt",
    validateParams: (form) => {
      const expenseId = String(form.get("expenseId") || "");
      const tripId = String(form.get("tripId") || "");
      if (!/^[0-9a-f-]{36}$/i.test(expenseId) || !/^[0-9a-f-]{36}$/i.test(tripId)) throw new Error("Frais invalide");
      const file = form.get("file");
      if (file instanceof File) {
        if (file.size > MAX_BYTES) throw new Error("Justificatif trop lourd (15 Mo maximum)");
        if (file.type && !ACCEPTED.test(file.type)) throw new Error("Justificatif refusé : PDF ou photo uniquement");
      }
      return { expenseId, tripId };
    },
    buildPath: ({ tripId }, file) => `${RECEIPTS_PREFIX}/${tripId}/${Date.now()}_${sanitizeFileName(file.name || "justificatif")}`,
    persist: async (admin, { expenseId, tripId }, _fileUrl, filePath, file, userId) => {
      const { data: before, error: readError } = await admin
        .from("travel_expenses").select("id, trip_id, receipt_path").eq("id", expenseId).eq("trip_id", tripId).maybeSingle();
      if (readError) throw new Error(readError.message);
      if (!before) throw new Error("Frais introuvable");
      const { data: expense, error } = await admin
        .from("travel_expenses").update({ receipt_path: filePath, receipt_name: file.name }).eq("id", expenseId).select("*").single();
      if (error) throw new Error(error.message);
      if (before.receipt_path && before.receipt_path !== filePath) {
        await admin.storage.from(RECEIPTS_BUCKET).remove([before.receipt_path]);
      }
      await admin.from("activity_logs").insert({
        action_type: "travel_receipt_attached", recipient_email: "interne", user_id: userId,
        details: { trip_id: tripId, expense_id: expenseId, file_name: file.name, source: "interface" },
      });
      return { expense };
    },
  }),
);
