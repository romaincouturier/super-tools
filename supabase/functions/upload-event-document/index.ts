import { handleFileUpload } from "../_shared/upload-handler.ts";
import { sanitizeFileName, resolveContentType } from "../_shared/file-utils.ts";

/**
 * Dépôt d'un document (programme, support, compte rendu…) sur un événement.
 * Parcours partagé `handleFileUpload` : appelant staff, dépôt, puis ligne en
 * base, avec retrait du fichier si la ligne échoue. Bucket privé : le
 * gestionnaire de documents resigne l'URL au téléchargement.
 */
Deno.serve((req) =>
  handleFileUpload<{ eventId: string }>(req, {
    bucket: "event-documents",
    name: "upload-event-document",
    validateParams: (form) => {
      const eventId = String(form.get("eventId") || "");
      if (!/^[0-9a-f-]{36}$/i.test(eventId)) throw new Error("Événement invalide");
      return { eventId };
    },
    buildPath: ({ eventId }, file) => `${eventId}/${Date.now()}_${sanitizeFileName(file.name || "document")}`,
    persist: async (admin, { eventId }, fileUrl, filePath, file, userId) => {
      const { data: document, error } = await admin
        .from("event_documents")
        .insert({
          event_id: eventId,
          file_name: file.name,
          file_url: fileUrl,
          storage_path: filePath,
          file_size: file.size,
          mime_type: resolveContentType(file),
          uploaded_by: userId,
        })
        .select("*")
        .single();
      if (error) throw new Error(error.code === "23503" ? "Événement introuvable" : error.message);
      return { document };
    },
  }),
);
