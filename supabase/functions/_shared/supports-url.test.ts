/**
 * Tests for supports-url helpers — personalization of LMS/support links in
 * emails. Course pages identify the learner from the session only, so no
 * emailed link may carry an address (rule 035).
 */
import { describe, it, expect } from "vitest";
import {
  appendEmailParam,
  personalizeSupportsLinks,
  resolveSupportsUrlBase,
} from "./supports-url.ts";

const BASE = "https://super-tools.lovable.app";

describe("appendEmailParam", () => {
  it("ne met plus jamais d'adresse dans l'URL", () => {
    expect(appendEmailParam(`${BASE}/formation-support/t1`, "a@b.fr")).toBe(`${BASE}/formation-support/t1`);
    expect(appendEmailParam(`${BASE}/lms/c1/home?lesson=l1`, "a@b.fr")).toBe(`${BASE}/lms/c1/home?lesson=l1`);
    expect(appendEmailParam("", "a@b.fr")).toBe("");
  });
});

describe("personalizeSupportsLinks", () => {
  it("laisse les liens internes sans adresse", () => {
    const html = `<a href="${BASE}/formation-support/t1">supports</a>`;
    expect(personalizeSupportsLinks(html, "a@b.fr")).toBe(html);
  });

  it("retire une adresse collée en dur dans un lien interne, en gardant le reste", () => {
    expect(personalizeSupportsLinks(`${BASE}/lms/c1/player?email=x%40y.fr&lesson=l1`, "a@b.fr"))
      .toBe(`${BASE}/lms/c1/player?lesson=l1`);
    expect(personalizeSupportsLinks(`Voici : ${BASE}/lms/c1/home?lesson=l1&email=x%40y.fr.`, "a@b.fr"))
      .toBe(`Voici : ${BASE}/lms/c1/home?lesson=l1.`);
    expect(personalizeSupportsLinks(`${BASE}/lms/c1/home?email=x%40y.fr`, null)).toBe(`${BASE}/lms/c1/home`);
  });

  it("ne touche pas aux liens externes", () => {
    const html = `<a href="https://drive.google.com/xyz?email=a@b.fr">Drive</a>`;
    expect(personalizeSupportsLinks(html, "a@b.fr")).toBe(html);
  });
});

describe("resolveSupportsUrlBase", () => {
  const mockSupabase = (supportRecord: unknown) => ({
    from: () => ({
      select: () => ({
        eq: () => ({
          maybeSingle: async () => ({ data: supportRecord }),
        }),
      }),
    }),
  });

  it("returns the explicit supports_url when set", async () => {
    const url = await resolveSupportsUrlBase(
      mockSupabase(null),
      { supports_url: "https://drive.google.com/xyz", supports_lms_course_id: "c1" },
      "t1",
      BASE,
    );
    expect(url).toBe("https://drive.google.com/xyz");
  });

  it("derives /formation-support/<id> when an LMS course is linked", async () => {
    const url = await resolveSupportsUrlBase(
      mockSupabase(null),
      { supports_url: null, supports_lms_course_id: "c1" },
      "t1",
      BASE,
    );
    expect(url).toBe(`${BASE}/formation-support/t1`);
  });

  it("derives /formation-support/<id> when an editor support exists", async () => {
    const url = await resolveSupportsUrlBase(
      mockSupabase({ id: "s1" }),
      { supports_url: null, supports_lms_course_id: null },
      "t1",
      BASE,
    );
    expect(url).toBe(`${BASE}/formation-support/t1`);
  });

  it("returns empty when nothing is configured", async () => {
    const url = await resolveSupportsUrlBase(
      mockSupabase(null),
      { supports_url: null, supports_lms_course_id: null },
      "t1",
      BASE,
    );
    expect(url).toBe("");
  });
});
