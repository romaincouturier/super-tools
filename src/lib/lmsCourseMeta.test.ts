import { describe, it, expect } from "vitest";
import {
  courseMatchesMetaFilters,
  DEFAULT_COURSE_META_FILTERS,
  expertiseLabel,
  accessLabel,
  statusLabel,
  nextStartReminderSince,
} from "./lmsCourseMeta";

const course = (over: Partial<{ status: string; access_type: string | null; expertise: string | null }> = {}) => ({
  status: "published",
  access_type: "gratuit",
  expertise: null,
  ...over,
});

const ALL_SCOPE = { ...DEFAULT_COURSE_META_FILTERS, scope: "all" };

describe("courseMatchesMetaFilters", () => {
  it("default filters (catalogue actif): standard courses only", () => {
    expect(courseMatchesMetaFilters(course(), DEFAULT_COURSE_META_FILTERS)).toBe(true);
    expect(courseMatchesMetaFilters(course({ status: "draft" }), DEFAULT_COURSE_META_FILTERS)).toBe(true);
    expect(courseMatchesMetaFilters(course({ status: "to_review" }), DEFAULT_COURSE_META_FILTERS)).toBe(true);
    expect(courseMatchesMetaFilters(course({ access_type: "intra" }), DEFAULT_COURSE_META_FILTERS)).toBe(false);
    expect(courseMatchesMetaFilters(course({ expertise: "intra_clients" }), DEFAULT_COURSE_META_FILTERS)).toBe(false);
    expect(courseMatchesMetaFilters(course({ status: "archived" }), DEFAULT_COURSE_META_FILTERS)).toBe(false);
  });

  it("scope all brings the intra courses back", () => {
    expect(courseMatchesMetaFilters(course({ access_type: "intra" }), ALL_SCOPE)).toBe(true);
    expect(courseMatchesMetaFilters(course({ expertise: "intra_clients" }), ALL_SCOPE)).toBe(true);
    expect(courseMatchesMetaFilters(course(), ALL_SCOPE)).toBe(true);
  });

  it("scope all still hides archived courses outside the archived status filter", () => {
    expect(courseMatchesMetaFilters(course({ status: "archived" }), ALL_SCOPE)).toBe(false);
    expect(courseMatchesMetaFilters(course({ status: "archived" }), { ...ALL_SCOPE, status: "archived" })).toBe(true);
  });

  it("an explicit intra filter overrides the catalogue actif exclusion", () => {
    const intra = course({ access_type: "intra" });
    expect(courseMatchesMetaFilters(intra, { ...DEFAULT_COURSE_META_FILTERS, access: "intra" })).toBe(true);
    const tagged = course({ expertise: "intra_clients" });
    expect(courseMatchesMetaFilters(tagged, { ...DEFAULT_COURSE_META_FILTERS, expertise: "intra_clients" })).toBe(true);
  });

  it("shows archived only via the archived status filter", () => {
    const archived = course({ status: "archived" });
    expect(courseMatchesMetaFilters(archived, { ...DEFAULT_COURSE_META_FILTERS, status: "archived" })).toBe(true);
    expect(courseMatchesMetaFilters(archived, DEFAULT_COURSE_META_FILTERS)).toBe(false);
  });

  it("filters by status", () => {
    expect(courseMatchesMetaFilters(course({ status: "draft" }), { ...DEFAULT_COURSE_META_FILTERS, status: "draft" })).toBe(true);
    expect(courseMatchesMetaFilters(course({ status: "published" }), { ...DEFAULT_COURSE_META_FILTERS, status: "draft" })).toBe(false);
    expect(courseMatchesMetaFilters(course({ status: "to_review" }), { ...DEFAULT_COURSE_META_FILTERS, status: "to_review" })).toBe(true);
  });

  it("filters by access", () => {
    expect(courseMatchesMetaFilters(course({ access_type: "payant" }), { ...ALL_SCOPE, access: "payant" })).toBe(true);
    expect(courseMatchesMetaFilters(course({ access_type: "intra" }), { ...ALL_SCOPE, access: "payant" })).toBe(false);
    expect(courseMatchesMetaFilters(course({ access_type: "intra" }), { ...ALL_SCOPE, access: "intra" })).toBe(true);
  });

  it("treats missing access_type as gratuit (rows pre-migration)", () => {
    expect(courseMatchesMetaFilters(course({ access_type: null }), { ...DEFAULT_COURSE_META_FILTERS, access: "gratuit" })).toBe(true);
  });

  it("combines expertise, access and status filters", () => {
    const c = course({ expertise: "ia", access_type: "payant", status: "published" });
    expect(courseMatchesMetaFilters(c, { scope: "active", expertise: "ia", access: "payant", status: "published" })).toBe(true);
    expect(courseMatchesMetaFilters(c, { scope: "active", expertise: "agilite", access: "payant", status: "published" })).toBe(false);
    expect(courseMatchesMetaFilters(c, { scope: "active", expertise: "ia", access: "gratuit", status: "published" })).toBe(false);
    expect(courseMatchesMetaFilters(c, { scope: "active", expertise: "ia", access: "payant", status: "draft" })).toBe(false);
  });
});

describe("labels", () => {
  it("maps known values and falls back gracefully", () => {
    expect(expertiseLabel("facilitation_graphique")).toBe("Facilitation graphique");
    expect(expertiseLabel(null)).toBeNull();
    expect(accessLabel("intra")).toBe("Intra client");
    expect(accessLabel(undefined)).toBe("Gratuit");
    expect(statusLabel("to_review")).toBe("À vérifier");
    expect(statusLabel("unknown")).toBe("Brouillon");
  });
});

describe("nextStartReminderSince", () => {
  const now = new Date("2026-12-08T20:00:00.000Z");
  it("activer part de maintenant : aucune inscription antérieure n'est concernée", () => {
    expect(nextStartReminderSince(null, true, now)).toBe("2026-12-08T20:00:00.000Z");
  });
  it("laisser activé conserve la date d'origine", () => {
    expect(nextStartReminderSince("2026-11-01T00:00:00.000Z", true, now)).toBeUndefined();
  });
  it("désactiver efface la date", () => {
    expect(nextStartReminderSince("2026-11-01T00:00:00.000Z", false, now)).toBeNull();
  });
  it("laisser désactivé ne change rien", () => {
    expect(nextStartReminderSince(null, false, now)).toBeUndefined();
  });
});
