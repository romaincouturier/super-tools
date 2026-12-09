import { describe, it, expect } from "vitest";
import {
  courseHomePhase, finishedLiveLabel, homeStateCopy, resumeLessonId, upcomingLive,
  HOME_CTA_RESUME, HOME_CTA_REVIEW, HOME_TITLE_AFTER, HOME_TITLE_DURING,
} from "./lmsCourseHome";

const now = new Date("2026-12-09T10:00:00Z");
const live = (id: string, at: string, replay: string | null = null) => ({ id, scheduled_at: at, duration_minutes: 60, replay_url: replay });

describe("état de l'accueil du cours", () => {
  it("avant : rien commencé", () => {
    expect(courseHomePhase({ now, endDate: "2026-12-31", totalLessons: 47, completedLessons: 0, hasOpenedLesson: false })).toBe("before");
  });

  it("pendant : une leçon ouverte ou validée, session en cours", () => {
    expect(courseHomePhase({ now, endDate: "2026-12-31", totalLessons: 47, completedLessons: 0, hasOpenedLesson: true })).toBe("during");
    expect(courseHomePhase({ now, endDate: "2026-12-09", totalLessons: 47, completedLessons: 3, hasOpenedLesson: false })).toBe("during");
  });

  it("après : date de fin de session passée, même à 0 leçon validée", () => {
    expect(courseHomePhase({ now, endDate: "2026-12-08", totalLessons: 47, completedLessons: 0, hasOpenedLesson: false })).toBe("after");
  });

  it("session permanente : terminée seulement à 100 % des leçons validées", () => {
    expect(courseHomePhase({ now, endDate: null, totalLessons: 5, completedLessons: 4, hasOpenedLesson: true })).toBe("during");
    expect(courseHomePhase({ now, endDate: null, totalLessons: 5, completedLessons: 5, hasOpenedLesson: true })).toBe("after");
  });

  it("n'annonce jamais un live passé comme prochain live", () => {
    const past = live("a", "2026-12-08T18:00:00Z");
    expect(upcomingLive([past], now)).toBeNull();
    expect(upcomingLive([past, live("c", "2026-12-20T18:00:00Z"), live("b", "2026-12-15T18:00:00Z")], now)?.id).toBe("b");
    expect(upcomingLive([live("now", "2026-12-09T09:30:00Z")], now)?.id).toBe("now");
  });

  it("donne le statut d'un live terminé, avec ou sans replay", () => {
    expect(finishedLiveLabel(live("a", "2026-12-08T18:00:00Z", "https://replay"), now)).toBe("Terminé · replay disponible");
    expect(finishedLiveLabel(live("a", "2026-12-08T18:00:00Z"), now)).toBe("Terminé");
    expect(finishedLiveLabel(live("b", "2026-12-15T18:00:00Z"), now)).toBeNull();
  });

  it("adapte titre et bouton à l'état, et retire les conseils de démarrage ensuite", () => {
    expect(homeStateCopy(null, "before", 0)).toMatchObject({ title: "Bienvenue dans votre formation", cta: "Commencer la formation", showStartTips: true });
    expect(homeStateCopy(null, "during", 20)).toMatchObject({ title: HOME_TITLE_DURING, cta: HOME_CTA_RESUME, showStartTips: false });
    expect(homeStateCopy(null, "after", 100)).toMatchObject({ title: HOME_TITLE_AFTER, cta: HOME_CTA_REVIEW, note: null });
    expect(homeStateCopy(null, "after", 0)).toMatchObject({ cta: HOME_CTA_REVIEW, note: "Vos leçons restent accessibles." });
    expect(homeStateCopy({ intro_box_type: "thread" }, "during", 20).showStartTips).toBe(true);
  });

  it("reprend à la dernière leçon consultée non terminée, sinon à la première non terminée", () => {
    const ids = ["l1", "l2", "l3"];
    expect(resumeLessonId(ids, new Set(["l1"]), "l3")).toBe("l3");
    expect(resumeLessonId(ids, new Set(["l1", "l3"]), "l3")).toBe("l2");
    expect(resumeLessonId(ids, new Set(), null)).toBe("l1");
  });
});
