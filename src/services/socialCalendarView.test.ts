import { describe, expect, it } from "vitest";
import { collapseEmptyWeeks, monthSummary, stripChannelPrefix } from "@/services/socialContents";

describe("stripChannelPrefix", () => {
  it("retire le préfixe réseau", () => {
    expect(stripChannelPrefix("LinkedIn page : Atelier sous l'eau")).toBe("Atelier sous l'eau");
    expect(stripChannelPrefix("Instagram : Coulisses")).toBe("Coulisses");
  });
  it("garde un titre sans préfixe", () => {
    expect(stripChannelPrefix("Bilan : 2026")).toBe("Bilan : 2026");
  });
});

describe("collapseEmptyWeeks", () => {
  const week = (start: number) => Array.from({ length: 7 }, (_, i) => ({ key: `2026-12-${String(start + i).padStart(2, "0")}`, inMonth: true }));
  it("regroupe les semaines vides consécutives", () => {
    const blocks = collapseEmptyWeeks([week(1), week(8), week(15)], (k) => k === "2026-12-03");
    expect(blocks.map((b) => b.kind)).toEqual(["week", "empty"]);
    expect(blocks[1]).toEqual({ kind: "empty", from: "2026-12-08", to: "2026-12-21" });
  });
});

describe("monthSummary", () => {
  it("compte publications, alertes et dernière date du mois", () => {
    const byDay = new Map([
      ["2026-12-02", [{ alerts: [] }, { alerts: [{ channelId: "a", alerts: [] }] }]],
      ["2026-12-18", [{ alerts: [] }]],
      ["2027-01-02", [{ alerts: [] }]],
    ]);
    expect(monthSummary(byDay as never, "2026-12")).toEqual({ count: 3, alerts: 1, lastDay: "2026-12-18" });
  });
});
