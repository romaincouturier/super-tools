import { describe, expect, it } from "vitest";
import { awsCourierRef, foreignTenderKept, isAwsAcknowledgement, isAwsCourier, isAwsGenericAlert } from "./tender-tools";
import { isAwardNature } from "./tender-natures";

const config = { cpvCodes: ["80532000", "79311300"], keywords: ["facilitation", "co-design", "intelligence artificielle générative"] };

describe("courriers AWS", () => {
  it("reconnaît un courrier AWS et sa référence d'avis", () => {
    const s = "Courrier AWS N°52 - Avis : S-PF-1882252 - Le DCE a été modifié";
    expect(isAwsCourier(s)).toBe(true);
    expect(awsCourierRef(s)).toBe("S-PF-1882252");
  });
  it("ne prend pas une alerte ordinaire pour un courrier", () => {
    expect(isAwsCourier("Alerte AWS : 3 nouveaux avis")).toBe(false);
  });
});

describe("mails AWS hors avis", () => {
  it("reconnaît une confirmation de dépôt", () => {
    expect(isAwsAcknowledgement("AW Solutions - Confirmation de dépot.")).toBe(true);
    expect(isAwsAcknowledgement("AW Solutions - Confirmation de dépôt")).toBe(true);
  });
  it("reconnaît un accusé de réception", () => {
    expect(isAwsAcknowledgement("Accusé de réception de votre pli")).toBe(true);
  });
  it("reconnaît une alerte générique", () => {
    expect(isAwsGenericAlert("AW Solutions - ALERTE SUR APPEL D'OFFRE")).toBe(true);
  });
  it("ne prend pas un vrai avis pour un mail hors avis", () => {
    const objet = "Prestations de coaching pour les managers";
    expect(isAwsAcknowledgement(objet)).toBe(false);
    expect(isAwsGenericAlert(objet)).toBe(false);
    expect(isAwsCourier(objet)).toBe(false);
  });
});

describe("avis TED étrangers", () => {
  it("écarte un avis étranger dont le mot-clé n'est pas dans l'objet", () => {
    expect(foreignTenderKept({ country: "BEL", objet: "Services informatiques", cpvCodes: ["72000000"] }, config)).toBe(false);
  });
  it("garde un avis étranger avec le mot-clé dans l'objet", () => {
    expect(foreignTenderKept({ country: "BEL", objet: "Mission de Facilitation", cpvCodes: [] }, config)).toBe(true);
  });
  it("garde un avis étranger sur un CPV suivi", () => {
    expect(foreignTenderKept({ country: "DEU", objet: "Schulung", cpvCodes: ["80532000"] }, config)).toBe(true);
  });
  it("ne filtre jamais un avis français", () => {
    expect(foreignTenderKept({ country: "FRA", objet: "Autre", cpvCodes: [] }, config)).toBe(true);
  });
});

describe("avis d'attribution", () => {
  it("reconnaît BOAMP et TED", () => {
    expect(isAwardNature("ATTRIBUTION")).toBe(true);
    expect(isAwardNature("can-standard")).toBe(true);
    expect(isAwardNature("cn-standard")).toBe(false);
  });
});
