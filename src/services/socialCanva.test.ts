import { describe, it, expect } from "vitest";
import { buildGroupPosts, hasMissingVisual, hasVisualToImport } from "./socialContents";

const base = { sync: true, channelIds: ["a", "b"], commonText: "t", texts: {}, commonMediaId: null, mediaIds: {}, scheduledAt: null };

describe("lien Canva des déclinaisons", () => {
  it("lien commun propagé à chaque déclinaison synchronisée", () => {
    const posts = buildGroupPosts({ ...base, commonCanvaUrl: " https://www.canva.com/design/DAH1/edit " });
    expect(posts.map((p) => p.canva_url)).toEqual(["https://www.canva.com/design/DAH1/edit", "https://www.canva.com/design/DAH1/edit"]);
  });
  it("lien effacé : null ; lien invalide ou absent : rien n'est écrit", () => {
    expect(buildGroupPosts({ ...base, commonCanvaUrl: "" })[0].canva_url).toBeNull();
    expect("canva_url" in buildGroupPosts({ ...base, commonCanvaUrl: "https://evil.com/design/DAH1" })[0]).toBe(false);
    expect("canva_url" in buildGroupPosts(base)[0]).toBe(false);
  });
  it("lien seul : à importer, pas manquant ; publiée ignorée", () => {
    const linked = [{ media_id: null, canva_url: "https://www.canva.com/d/x", publication_status: "unscheduled" as const }];
    expect(hasMissingVisual(linked)).toBe(false);
    expect(hasVisualToImport(linked)).toBe(true);
    expect(hasMissingVisual([{ media_id: null, canva_url: null, publication_status: "scheduled" as const }])).toBe(true);
    expect(hasVisualToImport([{ media_id: "m", canva_url: "https://www.canva.com/d/x", publication_status: "scheduled" as const }])).toBe(false);
    expect(hasMissingVisual([{ media_id: null, canva_url: null, publication_status: "published" as const }])).toBe(false);
  });
});
