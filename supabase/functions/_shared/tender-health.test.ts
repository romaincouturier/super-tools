import { describe, expect, it } from "vitest";
import { isTenderSourceStale, tenderHealthLabel, workingDaysSince } from "./tender-health.ts";

describe("santé veille AO", () => {
  it("n'alerte pas à trois jours ouvrés", () => {
    expect(isTenderSourceStale("2026-11-12T10:00:00Z", new Date("2026-11-17T06:43:00Z"))).toBe(false);
  });
  it("alerte au quatrième jour ouvré", () => {
    expect(isTenderSourceStale("2026-11-11T10:00:00Z", new Date("2026-11-17T06:43:00Z"))).toBe(true);
  });
  it("ignore samedi et dimanche", () => {
    expect(workingDaysSince("2026-11-13T10:00:00Z", new Date("2026-11-16T06:00:00Z"))).toBe(1);
  });
  it("compare les dates à Paris", () => {
    expect(workingDaysSince("2026-11-15T23:30:00Z", new Date("2026-11-17T06:00:00Z"))).toBe(1);
  });
  it("signale une source sans aucun import", () => {
    expect(isTenderSourceStale(null)).toBe(true);
  });
  it("distingue aucun mail reçu, mails non traités et mails traités sans avis retenu", () => {
    const base = { source: "marches", lastImport: "2026-12-01T19:37:00Z", workingDays: 4 };
    expect(tenderHealthLabel({ ...base, mail: { received: 0, unprocessed: 0 } }))
      .toBe("Veille AO : aucun mail AWS reçu depuis 4 jours ouvrés");
    expect(tenderHealthLabel({ ...base, mail: { received: 5, unprocessed: 5 } }))
      .toBe("Veille AO : 5 mails AWS reçus mais non traités depuis 4 jours ouvrés");
    expect(tenderHealthLabel({ ...base, mail: { received: 5, unprocessed: 0 } }))
      .toBe("Veille AO : 5 mails AWS traités, aucun avis retenu depuis 4 jours ouvrés");
    expect(tenderHealthLabel({ source: "boamp", lastImport: null, workingDays: null }))
      .toBe("Veille AO : aucun avis BOAMP importé à ce jour");
  });
});
