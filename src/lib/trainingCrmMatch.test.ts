import { describe, expect, it } from "vitest";
import { isCompanyParticipant, isMultiClientFormat, suggestCrmLink, suggestParticipantCrmLink, type MatchCard, type MatchQuote, type MatchTraining } from "./trainingCrmMatch";

const training: MatchTraining = { id: "t", client_name: "Aésio Mutuelle", sponsor_email: "rh@aesio.fr", sponsor_first_name: "Claire", sponsor_last_name: "Martin", start_date: "2026-10-12" };
const card = (over: Partial<MatchCard>): MatchCard => ({ id: "c", title: "Formation", company: null, email: null, sales_status: "WON", won_at: "2026-09-01T00:00:00Z", ...over });

describe("proposition de carte CRM pour une formation", () => {
  it("retrouve la carte par le client, sans tenir compte des accents ni de la forme juridique", () => {
    expect(suggestCrmLink(training, [card({ company: "AESIO MUTUELLE SAS" })], [])?.cardId).toBe("c");
  });

  it("retrouve la carte par l'email du commanditaire", () => {
    const result = suggestCrmLink(training, [card({ email: "RH@aesio.fr " })], []);
    expect(result?.reasons).toContain("même email que le commanditaire");
  });

  it("préfère la carte qui porte le devis", () => {
    const quotes: MatchQuote[] = [{ id: "d", crm_card_id: "c2", recipient_email: "rh@aesio.fr", client_name: "Aésio Mutuelle", status: "signed" }];
    const result = suggestCrmLink(training, [card({ company: "Aésio Mutuelle" }), card({ id: "c2", company: "Aésio Mutuelle" })], quotes);
    expect(result).toMatchObject({ cardId: "c2", quoteId: "d" });
  });

  it("à égalité, préfère la carte gagnée la plus proche de la session", () => {
    const result = suggestCrmLink(training, [card({ id: "old", company: "Aésio Mutuelle", won_at: "2024-01-10T00:00:00Z" }), card({ id: "near", company: "Aésio Mutuelle", won_at: "2026-09-20T00:00:00Z" })], []);
    expect(result?.cardId).toBe("near");
  });

  it("ne propose jamais une carte perdue, annulée ou en cours", () => {
    for (const sales_status of ["LOST", "CANCELED", "OPEN"]) {
      expect(suggestCrmLink(training, [card({ company: "Aésio Mutuelle", sales_status })], [])).toBeNull();
    }
  });

  it("ne propose rien pour une session inter-entreprises sans commanditaire, ni sur un simple nom de contact", () => {
    expect(suggestCrmLink({ ...training, client_name: "Inter-entreprises", sponsor_email: null }, [card({ company: "Inter-entreprises" })], [])).toBeNull();
    expect(suggestCrmLink({ ...training, client_name: "Autre", sponsor_email: null }, [card({ first_name: "Claire", last_name: "Martin" })], [])).toBeNull();
  });
});

describe("rattachement par participant d'une session inter-entreprises", () => {
  const participant = { id: "p", email: "lea@veolia.com", company: "Veolia", sponsor_email: "rh@veolia.com", payment_mode: "invoice" };

  it("propose la carte de l'entreprise du participant, pas celle de la session", () => {
    const result = suggestParticipantCrmLink(participant, "2026-11-16", [card({ id: "aesio", company: "Aésio Mutuelle" }), card({ id: "veolia", company: "VEOLIA SAS" })], []);
    expect(result?.cardId).toBe("veolia");
  });

  it("utilise l'email du participant quand aucun commanditaire n'est renseigné", () => {
    const result = suggestParticipantCrmLink({ ...participant, company: null, sponsor_email: null }, null, [card({ email: "lea@veolia.com" })], []);
    expect(result?.cardId).toBe("c");
  });

  it("n'attend une carte que pour les inscriptions facturées ou financées, dans les sessions multi-clients", () => {
    expect(isCompanyParticipant({ payment_mode: "invoice", financeur_name: null })).toBe(true);
    expect(isCompanyParticipant({ payment_mode: "online", financeur_name: "AKTO" })).toBe(true);
    expect(isCompanyParticipant({ payment_mode: "online", financeur_name: " " })).toBe(false);
    expect(isMultiClientFormat("inter-entreprises")).toBe(true);
    expect(isMultiClientFormat("intra")).toBe(false);
  });
});
