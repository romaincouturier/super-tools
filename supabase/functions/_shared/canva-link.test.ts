import { describe, it, expect } from "vitest";
import { canvaSourceRef, parseCanvaLink } from "./canva-link";

describe("parseCanvaLink", () => {
  it("extrait l'ID d'un lien /design/<ID>/", () => {
    expect(parseCanvaLink("https://www.canva.com/design/DAHcYQPAEP8/abc/edit")).toEqual({
      ok: true, url: "https://www.canva.com/design/DAHcYQPAEP8/abc/edit", designId: "DAHcYQPAEP8",
    });
    expect(parseCanvaLink("  https://canva.com/design/DAHcYQPAEP8/view  ")).toMatchObject({ ok: true, designId: "DAHcYQPAEP8" });
  });
  it("accepte un lien court /d/ sans ID", () => {
    expect(parseCanvaLink("https://www.canva.com/d/xyz123")).toEqual({ ok: true, url: "https://www.canva.com/d/xyz123", designId: null });
  });
  it("vide : pas de lien", () => {
    expect(parseCanvaLink("   ")).toEqual({ ok: true, url: null, designId: null });
  });
  it.each([
    "http://www.canva.com/design/DAH/edit",
    "https://evil.com/design/DAH/edit",
    "https://canva.com.evil.com/design/DAH",
    "https://www.canva.com/templates/abc",
    "https://www.canva.com/design/",
    "pas un lien",
  ])("refuse %s", (u) => {
    expect(parseCanvaLink(u).ok).toBe(false);
  });
  it("source_ref avec ou sans page", () => {
    expect(canvaSourceRef("DAH1")).toBe("canva:DAH1");
    expect(canvaSourceRef("DAH1", 2)).toBe("canva:DAH1:2");
  });
});
