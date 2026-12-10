import { describe, expect, it } from "vitest";
import { cfpAlertLink, cfpAlertWindow, cfpCountdownLabel, cfpDaysUntil, cfpEventLabel, isCfpToSubmit } from "./cfp-alerts.ts";

const today = "2026-12-10";
const ev = (over: Record<string, unknown> = {}) => ({ status: "active", cfp_deadline: "2026-12-20", cfp_submitted_at: null, ...over });

describe("alerte CFP à soumettre", () => {
  it("retient la date limite d'aujourd'hui à J+21 inclus", () => {
    expect(cfpAlertWindow(today)).toEqual({ from: "2026-12-10", to: "2026-12-31" });
    expect(isCfpToSubmit(ev({ cfp_deadline: "2026-12-10" }), today)).toBe(true);
    expect(isCfpToSubmit(ev({ cfp_deadline: "2026-12-31" }), today)).toBe(true);
    expect(isCfpToSubmit(ev({ cfp_deadline: "2027-01-01" }), today)).toBe(false);
    expect(isCfpToSubmit(ev({ cfp_deadline: "2026-12-09" }), today)).toBe(false);
  });

  it("écarte les événements annulés, sans date limite ou déjà soumis", () => {
    expect(isCfpToSubmit(ev({ status: "cancelled" }), today)).toBe(false);
    expect(isCfpToSubmit(ev({ cfp_deadline: null }), today)).toBe(false);
    expect(isCfpToSubmit(ev({ cfp_submitted_at: "2026-12-09T10:00:00Z" }), today)).toBe(false);
  });

  it("affiche J-x et marque l'urgence à J-7 ou moins", () => {
    expect(cfpDaysUntil("2026-12-17", today)).toBe(7);
    expect(cfpCountdownLabel(8)).toBe("J-8");
    expect(cfpCountdownLabel(7)).toBe("⚠️ J-7");
    expect(cfpCountdownLabel(0)).toBe("⚠️ J-0");
  });

  it("prend le lien du CFP, sinon celui de l'événement", () => {
    expect(cfpAlertLink({ cfpUrl: "https://cfp.example", eventUrl: "https://event.example" })).toBe("https://cfp.example");
    expect(cfpAlertLink({ cfpUrl: null, eventUrl: "https://event.example" })).toBe("https://event.example");
    expect(cfpAlertLink({ cfpUrl: "javascript:alert(1)", eventUrl: null })).toBeNull();
  });

  it("donne la date et le lieu de l'événement", () => {
    expect(cfpEventLabel({ eventDate: "2027-03-12", location: "Lyon" })).toBe("12 mars 2027, Lyon");
    expect(cfpEventLabel({ eventDate: "2027-03-12", location: null })).toBe("12 mars 2027");
  });
});
