import { describe, expect, it } from "vitest";
import {
  buildInvoiceLines,
  buildPostTrainingChecks,
  invoiceLineLabel,
  invoiceTotalHt,
  isPastTraining,
  participantIssues,
  supportsNotSent,
  type PostTrainingParticipant,
  type PostTrainingRow,
} from "./post-training-actions";
import { capacityLimit, countActiveParticipants, isSessionFull } from "./training-capacity";
import { isAwardNature } from "./tender-natures";

const TODAY = "2026-12-14";

const elearning: PostTrainingRow = {
  id: "d04c9c31", training_name: "Formation en ligne à la Facilitation graphique", client_name: "SuperTilt",
  start_date: "2026-10-01", end_date: "2026-12-08", assigned_to: null,
  format_formation: "e_learning", session_type: "inter", is_free: false, invoice_file_url: null,
  sold_price_ht: null, excluded_from_bpf_and_audit: false, supports_lms_course_id: "course-1",
};
const cimade: PostTrainingRow = {
  id: "cimade", training_name: "Formation facilitation graphique, communiquer avec le visuel", client_name: "La Cimade",
  start_date: "2026-12-09", end_date: "2026-12-10", assigned_to: null,
  format_formation: "intra", session_type: "intra", is_free: false, invoice_file_url: null,
  sold_price_ht: 3200, excluded_from_bpf_and_audit: false,
};
const participant = (over: Partial<PostTrainingParticipant>): PostTrainingParticipant => ({
  id: "p1", training_id: elearning.id, first_name: "Ada", last_name: "Lovelace", email: "ada@example.com",
  company: "Analytical", payment_mode: "invoice", invoice_file_url: null, sold_price_ht: 490,
  formula: null, formula_id: null, repositioned_to_training_id: null, ...over,
});

describe("factures à émettre après la formation", () => {
  it("donne une ligne par inscrit·e sur facture sans facture, avec nom, entreprise et montant HT", () => {
    const lines = buildInvoiceLines(elearning, [
      participant({ id: "a" }),
      participant({ id: "b", first_name: "Grace", last_name: "Hopper", company: "Navy", sold_price_ht: 790 }),
      participant({ id: "c", invoice_file_url: "https://facture.pdf" }),
      participant({ id: "d", payment_mode: "online" }),
    ]);
    expect(lines.map((l) => l.participantId)).toEqual(["a", "b"]);
    expect(invoiceLineLabel(lines[1])).toMatch(/^Grace Hopper — Navy — 790 € HT$/);
    expect(invoiceTotalHt(lines)).toBe(1280);
  });

  it("ignore les personnes repositionnées vers une autre session", () => {
    expect(buildInvoiceLines(elearning, [participant({ repositioned_to_training_id: "autre" })])).toEqual([]);
  });

  it("donne « Facture intra à émettre » avec le prix de la formation pour une intra sans facture", () => {
    const lines = buildInvoiceLines(cimade, [participant({ training_id: "cimade" })]);
    expect(lines).toEqual([{ kind: "intra", participantId: null, name: "Facture intra à émettre", company: "La Cimade", amountHt: 3200 }]);
    expect(buildInvoiceLines({ ...cimade, invoice_file_url: "https://facture.pdf" }, [])).toEqual([]);
  });

  it("ne considère une formation comme terminée que si sa fin est strictement avant aujourd'hui", () => {
    expect(isPastTraining(cimade, TODAY)).toBe(true);
    expect(isPastTraining({ start_date: "2026-12-13", end_date: TODAY }, TODAY)).toBe(false);
    expect(isPastTraining({ start_date: null, end_date: null }, TODAY)).toBe(false);
  });
});

describe("supports à envoyer", () => {
  it("demande l'envoi tant qu'aucun envoi de supports n'est tracé", () => {
    expect(supportsNotSent(cimade, undefined)).toBe(true);
    expect(supportsNotSent(cimade, new Set(["welcome"]))).toBe(true);
    expect(supportsNotSent(cimade, new Set(["thank_you"]))).toBe(false);
    expect(supportsNotSent(cimade, new Set(["elearning_available_email_sent"]))).toBe(false);
  });

  it("considère l'accès au cours comme l'envoi des supports d'une formation en ligne", () => {
    expect(supportsNotSent(elearning, new Set(["welcome"]))).toBe(false);
    expect(supportsNotSent(elearning, new Set())).toBe(true);
  });
});

describe("prix incohérents et identités manquantes", () => {
  const formulas = new Map([["free", { id: "free", name: "Découverte", prix: 0 }], ["solo", { id: "solo", name: "Solo", prix: 490 }]]);

  it("signale un paiement en ligne sans prix ou à 0 €", () => {
    expect(participantIssues(elearning, participant({ payment_mode: "online", sold_price_ht: null }), formulas)).toEqual(["paiement en ligne sans prix de vente"]);
    expect(participantIssues(elearning, participant({ payment_mode: "online", sold_price_ht: 0, formula_id: "solo" }), formulas)).toEqual(["paiement en ligne à 0 € sans formule gratuite"]);
    expect(participantIssues(elearning, participant({ payment_mode: "online", sold_price_ht: 490 }), formulas)).toEqual([]);
    expect(participantIssues(elearning, participant({ payment_mode: "invoice", sold_price_ht: null }), formulas)).toEqual([]);
  });

  it("laisse passer une formule gratuite explicite", () => {
    expect(participantIssues(elearning, participant({ payment_mode: "online", sold_price_ht: 0, formula_id: "free" }), formulas)).toEqual([]);
    expect(participantIssues(elearning, participant({ payment_mode: "online", sold_price_ht: 0, formula: "Formation offerte (carte cadeau)" }), formulas)).toEqual([]);
    expect(participantIssues({ ...elearning, is_free: true }, participant({ payment_mode: "online", sold_price_ht: null }), formulas)).toEqual([]);
  });

  it("signale une inscription sans prénom ni nom, sauf formation exclue du BPF et de l'audit", () => {
    const anonymous = participant({ first_name: " ", last_name: null });
    expect(participantIssues(elearning, anonymous, formulas)).toEqual(["prénom et nom manquants"]);
    expect(participantIssues(elearning, participant({ first_name: null }), formulas)).toEqual([]);
    expect(participantIssues({ ...elearning, excluded_from_bpf_and_audit: true }, anonymous, formulas)).toEqual([]);
  });

  it("garde le contrôle du prix mais pas les supports pour une formation exclue du BPF et de l'audit", () => {
    const excluded = { ...elearning, excluded_from_bpf_and_audit: true };
    const checks = buildPostTrainingChecks({
      trainings: [excluded, cimade, { ...cimade, id: "futur", end_date: TODAY }],
      participants: [
        participant({ id: "x", payment_mode: "online", sold_price_ht: null }),
        participant({ id: "y", training_id: "cimade" }),
        participant({ id: "z", training_id: "futur" }),
      ],
      sentEmailTypes: new Map(), trainingsWithEditorSupport: new Set(), formulas, today: TODAY,
    });
    expect(checks.supportsToSend.map((s) => s.trainingId)).toEqual(["cimade"]);
    expect(checks.participantIssues.map((p) => p.participantId)).toEqual(["x"]);
  });
});

describe("capacité et décompte", () => {
  it("n'a pas de capacité pour une formation en ligne ou permanente", () => {
    const online = { session_type: "inter", format_formation: "e_learning", start_date: "2026-10-01", max_participants: 20 };
    expect(capacityLimit(online)).toBeNull();
    expect(isSessionFull(online, 26)).toBe(false);
    expect(capacityLimit({ session_type: "inter", format_formation: "inter-entreprises", start_date: null, max_participants: 20 })).toBeNull();
  });

  it("garde la capacité d'une session inter datée", () => {
    const inter = { session_type: "inter", format_formation: "inter-entreprises", start_date: "2026-12-01", max_participants: 12 };
    expect(capacityLimit(inter)).toBe(12);
    expect(isSessionFull(inter, 11)).toBe(false);
    expect(isSessionFull(inter, 12)).toBe(true);
  });

  it("ne compte pas les personnes repositionnées", () => {
    expect(countActiveParticipants([{}, { repositioned_to_training_id: null }, { repositioned_to_training_id: "autre" }])).toBe(2);
  });
});

describe("avis d'attribution TED", () => {
  it("reconnaît tous les types can-* et laisse passer les appels d'offres", () => {
    for (const nature of ["can-standard", "can-social", "can-modif", "can-desg", "can-tran", "CAN-STANDARD", "can-autre"]) expect(isAwardNature(nature)).toBe(true);
    for (const nature of ["cn-standard", "cn-social", "pin-only", "candidature", null]) expect(isAwardNature(nature)).toBe(false);
  });
});
