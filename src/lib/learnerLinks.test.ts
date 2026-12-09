import { describe, it, expect } from "vitest";
import { communityHref, lmsCourseHref, readStaffPreview, withoutIdentityParams } from "./learnerLinks";

const learner = readStaffPreview("?email=autre@exemple.fr&preview=admin&preview_email=x@y.fr", false);
const staff = readStaffPreview("?email=Apprenante@Exemple.fr&preview=admin", true);

describe("liens de l'espace apprenant", () => {
  it("ne met jamais d'adresse dans les liens d'un apprenant", () => {
    expect(learner).toEqual({ email: null, preview: false });
    expect(lmsCourseHref("c1", "home", { staff: learner })).toBe("/lms/c1/home");
    expect(lmsCourseHref("c1", "player", { lessonId: "l1", staff: learner })).toBe("/lms/c1/player?lesson=l1");
    expect(communityHref({ fromCourse: "c1", staff: learner })).toBe("/espace-apprenant/communaute?fromCourse=c1");
  });

  it("réserve la prévisualisation à l'équipe", () => {
    expect(lmsCourseHref("c1", "player", { lessonId: "l1", staff })).toBe(
      "/lms/c1/player?preview=admin&email=apprenante%40exemple.fr&lesson=l1",
    );
    expect(communityHref({ fromCourse: "c1", staff })).toContain("preview_email=apprenante%40exemple.fr");
  });

  it("retire les paramètres d'identité d'un ancien lien en gardant le reste", () => {
    expect(withoutIdentityParams("?email=a@b.fr&lesson=l1")).toBe("?lesson=l1");
    expect(withoutIdentityParams("?preview_email=a@b.fr&preview=admin")).toBe("");
    expect(withoutIdentityParams("?lesson=l1")).toBeNull();
  });
});
