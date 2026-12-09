import { describe, expect, it, vi } from "vitest";
import { ingestTenderEmailNotices, parseFrenchDeadline, parseTenderEmailNotices } from "./tender-email-notices.ts";
import { routeTenderEmail } from "./tender-inbound.ts";

const body = `Référence Avis Rectificatif : 20260130S2638
Acheteur : ALTEMED
Objet : Déploiement de la stratégie d'intelligence artificielle du groupe ALTEMED
Date limite : 18/11/2026 à 12h00
https://www.marches-publics.info/Annonces/AAPC_1889284.htm
--------------------------------------------------------------------------------
Référence Avis : hors-sujet
Acheteur : Autre
Objet : Nettoyage d'un bâtiment
Date limite : 15/12/2026 à 12h00
https://example.com/2`;

describe("alertes AWS", () => {
  it("lit la date de novembre à midi Paris sans décalage d'été", () => {
    expect(parseFrenchDeadline("18/11/2026 à 12h00")).toBe("2026-11-18T11:00:00.000Z");
  });
  it("conserve l'heure d'été pour septembre", () => {
    expect(parseFrenchDeadline("18/09/2026 à 12h00")).toBe("2026-09-18T10:00:00.000Z");
  });
  it("lit les avis rectificatifs séparément", () => {
    const notices = parseTenderEmailNotices(body);
    expect(notices).toHaveLength(2);
    expect(notices[0].reference).toBe("20260130S2638");
  });
  it("une exclusion du second avis ne supprime pas ALTEMED", async () => {
    const rows = [
      { setting_key: "tender_keywords", setting_value: "stratégie d'intelligence artificielle" },
      { setting_key: "tender_exclusions", setting_value: "nettoyage,bâtiment" },
    ];
    const rpc = vi.fn().mockResolvedValue({ data: "id", error: null });
    const client = { rpc, from: (table: string) => ({ select: () => ({
      eq: () => table === "app_settings" ? { maybeSingle: async () => ({ data: { setting_value: "@inbound.supertilt.fr" } }) } : Promise.resolve({ data: [] }),
      in: async () => ({ data: rows }),
    }) }) };
    const result = await routeTenderEmail(client, { id: "email", messageId: "message", subject: "ALERTE", from: "courrier@aws-france.com", body, recipients: ["marches@inbound.supertilt.fr"] });
    expect(result.created).toBe(true);
    // Les deux avis sont conservés : le premier à décider, le second écarté avec son motif.
    expect(rpc).toHaveBeenCalledTimes(2);
    expect(rpc.mock.calls[0][1].p_source).toBe("marches");
    expect(rpc.mock.calls[0][1].p_source_ref).toBe("20260130S2638");
    expect(rpc.mock.calls[0][1].p_initial_status).toBe("to_review");
    expect(rpc.mock.calls[1][1].p_initial_status).toBe("filtered_out");
    expect(rpc.mock.calls[1][1].p_payload.filter_reason).toMatch(/^Mot d'exclusion : « (nettoyage|bâtiment) »$/);
    expect(result.reason).toBe("1 avis retenus sur 2, 1 écarté par le filtre (à repêcher dans Marchés publics)");
  });
  it("conserve aussi l'avis unique d'une alerte rejouée sans fiche d'arrivée", async () => {
    const rpc = vi.fn().mockResolvedValue({ data: "id", error: null });
    const client = { rpc, from: (table: string) => ({ select: () => ({
      eq: () => Promise.resolve({ data: [] }),
      in: async () => ({ data: [{ setting_key: "tender_keywords", setting_value: "facilitation" }] }),
    }) }) };
    const single = "VOS APPELS D'OFFRES AWS\n\n" + "-".repeat(80) + "\n\nRéférence Avis : C_26001\nAcheteur : Association\nCP : 74940 - Ville : ANNECY\nObjet : AMI - Agences officielles\nDate limite : 11/12/2026 à 12h00\nhttp://www.marches-publics.info/Annonces/AAPC_1906917.htm\n\n" + "-".repeat(80) + "\n\nPied de mail";
    const result = await ingestTenderEmailNotices(client, { id: "email", messageId: "m", subject: "AW Solutions - ALERTE SUR APPEL D'OFFRE", from: "courrier@aws-france.com", body: single });
    expect(result).toMatchObject({ notices: 1, created: 0, skipped: 1 });
    expect(rpc.mock.calls[0][1]).toMatchObject({ p_source: "marches", p_source_ref: "C_26001", p_initial_status: "filtered_out" });
    expect(rpc.mock.calls[0][1].p_payload.filter_reason).toBe("Aucun mot-clé suivi dans l'objet");
  });
});
