import fs from "node:fs";
import { describe, expect, it } from "vitest";
import { resolveConventionSubrogation } from "../functions/generate-convention-formation/convention-subrogation.ts";
import { isConventionSubrogationOutdated, participantPaymentSubrogation } from "../functions/_shared/payment-subrogation.ts";

const anne = { first_name: "Anne", last_name: "Durand", email: "anne@example.org", payment_mode: "invoice" };
const paul = { first_name: "Paul", last_name: "Martin", email: "paul@example.org", payment_mode: "invoice" };
const lea = { first_name: null, last_name: null, email: "lea@example.org", payment_mode: "invoice" };
const read = (path: string) => fs.readFileSync(path, "utf8");

describe("Subrogation de paiement reprise dans la convention", () => {
  it("participant avec subrogation : la convention est avec subrogation", () => {
    expect(resolveConventionSubrogation("participants", {}, [{ ...anne, payment_subrogation: true }]))
      .toEqual({ ok: true, subrogation: true });
  });

  it("participant sans subrogation : la convention est sans subrogation", () => {
    expect(resolveConventionSubrogation("participants", {}, [{ ...anne, payment_subrogation: false }]))
      .toEqual({ ok: true, subrogation: false });
    expect(resolveConventionSubrogation("participants", {}, [{ ...anne }])).toEqual({ ok: true, subrogation: false });
  });

  it("groupe homogène : une seule convention avec le réglage commun", () => {
    expect(resolveConventionSubrogation("participants", {}, [
      { ...anne, payment_subrogation: true }, { ...paul, payment_subrogation: true },
    ])).toEqual({ ok: true, subrogation: true });
    expect(resolveConventionSubrogation("participants", {}, [
      { ...anne, payment_subrogation: false }, { ...paul, payment_subrogation: false },
    ])).toEqual({ ok: true, subrogation: false });
  });

  it("groupe aux réglages différents : refus qui nomme les personnes de chaque côté", () => {
    const result = resolveConventionSubrogation("participants", {}, [
      { ...anne, payment_subrogation: true }, { ...paul, payment_subrogation: false }, { ...lea, payment_subrogation: false },
    ]);
    expect(result.ok).toBe(false);
    if (result.ok === false) {
      expect(result.error).toContain("Convention non générée");
      expect(result.error).toContain("Avec subrogation : Anne Durand.");
      expect(result.error).toContain("Sans subrogation : Paul Martin, lea@example.org.");
    }
  });

  it("un paiement en ligne ne porte jamais de subrogation, même enregistrée par erreur", () => {
    expect(resolveConventionSubrogation("participants", {}, [{ ...anne, payment_mode: "online", payment_subrogation: true }]))
      .toEqual({ ok: true, subrogation: false });
  });

  it("convention de session (intra) : lit le réglage de la session, pas celui des participants", () => {
    expect(resolveConventionSubrogation("session", { payment_subrogation: true }, [{ ...anne, payment_subrogation: false }]))
      .toEqual({ ok: true, subrogation: true });
    expect(resolveConventionSubrogation("session", {}, [{ ...anne, payment_subrogation: true }]))
      .toEqual({ ok: true, subrogation: false });
  });

  it("inscription automatique depuis la boutique : payée en ligne, donc sans subrogation", () => {
    expect(participantPaymentSubrogation({ paymentMode: "online" })).toBe(false);
    expect(participantPaymentSubrogation({ paymentMode: "online", requested: true })).toBe(false);
    const source = read("supabase/functions/add-training-participant/index.ts");
    expect(source).toContain("payment_subrogation: participantPaymentSubrogation({ paymentMode, requested: paymentSubrogation === true })");
    expect(source).toContain('{ body: { trainingId, participantId } }');
  });

  it("inscription issue d'un devis SuperTools : préremplie à oui seulement pour un devis avec subrogation", () => {
    expect(participantPaymentSubrogation({ paymentMode: "invoice", devisType: "avec_subrogation" })).toBe(true);
    expect(participantPaymentSubrogation({ paymentMode: "invoice", devisType: "sans_subrogation" })).toBe(false);
    expect(participantPaymentSubrogation({ paymentMode: "invoice", devisType: "avec_subrogation", requested: false })).toBe(false);
    expect(participantPaymentSubrogation({ paymentMode: "invoice" })).toBe(false);
  });

  it("rafraîchissement du lien d'une convention avec subrogation : la régénération relit le réglage enregistré", () => {
    const refresh = read("supabase/functions/refresh-training-convention-url/index.ts");
    expect(refresh).toContain("const regenBody: Record<string, unknown> = { trainingId: trainingForPath };");
    expect(refresh).not.toMatch(/subrogation\s*:/);
    expect(resolveConventionSubrogation("participants", {}, [{ ...anne, payment_subrogation: true }]))
      .toEqual({ ok: true, subrogation: true });
  });

  it("aucun appelant ne transmet la subrogation : la génération la lit en base", () => {
    const generator = read("supabase/functions/generate-convention-formation/index.ts");
    expect(generator).not.toMatch(/subrogation\s*=\s*(false|true)/);
    expect(generator).not.toMatch(/body\.subrogation/);
    expect(generator).toContain("resolveConventionSubrogation(");
    for (const caller of [
      "src/components/formations/participants/useDocumentActions.ts",
      "src/components/formations/documents/ConventionSection.tsx",
      "supabase/functions/add-training-participant/index.ts",
      "supabase/functions/refresh-training-convention-url/index.ts",
    ]) {
      const calls = read(caller).split('"generate-convention-formation"').slice(1);
      expect(calls.length).toBeGreaterThan(0);
      for (const call of calls) expect(call.slice(0, 200)).not.toMatch(/subrogation\s*:/);
    }
  });

  it("signale une convention qui n'est plus à jour après un changement de subrogation", () => {
    expect(isConventionSubrogationOutdated({ convention_file_url: null, payment_subrogation: true })).toBe(false);
    expect(isConventionSubrogationOutdated({ convention_file_url: "x.pdf", payment_subrogation: false, convention_subrogation: null })).toBe(false);
    expect(isConventionSubrogationOutdated({ convention_file_url: "x.pdf", payment_subrogation: true, convention_subrogation: null })).toBe(true);
    expect(isConventionSubrogationOutdated({ convention_file_url: "x.pdf", payment_subrogation: true, convention_subrogation: true })).toBe(false);
    expect(isConventionSubrogationOutdated({ convention_file_url: "x.pdf", payment_subrogation: false, convention_subrogation: true })).toBe(true);
  });
});
