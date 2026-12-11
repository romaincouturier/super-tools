import { describe, expect, it } from "vitest";
import { resolveConventionDates } from "../functions/generate-convention-formation/convention-dates.ts";

describe("Dates des conventions de formation", () => {
  it("autorise une convention e-learning permanente sans inventer de dates", () => {
    const training = { format_formation: "e_learning", start_date: null, end_date: null };
    expect(resolveConventionDates(training, "")).toBe("Accès permanent");
    expect(training).toEqual({ format_formation: "e_learning", start_date: null, end_date: null });
  });

  it("conserve la période des formations e-learning datées", () => {
    expect(resolveConventionDates({ format_formation: "e_learning", start_date: "2026-12-16", end_date: "2026-12-18" }, ""))
      .toBe("Du 16 décembre 2026 au 18 décembre 2026");
  });

  it("conserve le repli sur la date de début quand la fin n'est pas renseignée", () => {
    expect(resolveConventionDates({ format_formation: "e_learning", start_date: "2026-12-16", end_date: null }, ""))
      .toBe("Du 16 décembre 2026 au 16 décembre 2026");
  });

  it("ne lève pas l'exigence du planning pour les autres formats", () => {
    for (const format_formation of ["intra", "inter-entreprises", "classe_virtuelle"]) {
      const training = { format_formation, start_date: "2026-12-16", end_date: null };
      expect(resolveConventionDates(training, "")).toBe("");
      expect(resolveConventionDates(training, "16 décembre 2026")).toBe("16 décembre 2026");
    }
  });
});