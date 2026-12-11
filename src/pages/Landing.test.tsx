import { act, render, cleanup, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { MemoryRouter, useLocation } from "react-router-dom";
import Landing from "./Landing";

const auth = vi.hoisted(() => ({ getSession: vi.fn() }));
const catalog = vi.hoisted(() => ({ courses: [] as Record<string, unknown>[] }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { auth } }));
vi.mock("@/hooks/useAcademyCatalog", () => ({
  useAcademyCatalog: () => ({ data: { courses: catalog.courses }, isLoading: false, isError: false }),
}));
vi.mock("@/hooks/useContactEmail", () => ({ useContactEmail: () => "contact@example.com" }));

afterEach(() => { cleanup(); catalog.courses = []; });
vi.stubGlobal("IntersectionObserver", class { observe() {} unobserve() {} disconnect() {} });

describe("accès public à l’accueil Academy", () => {
  it.each([null, { user: { id: "staff" } }, { user: { id: "learner" } }])(
    "reste sur / quelle que soit la session existante (%j)",
    async (session) => {
      auth.getSession.mockResolvedValue({ data: { session } });
      let pathname = "";
      function LocationProbe() {
        pathname = useLocation().pathname;
        return null;
      }
      render(<MemoryRouter initialEntries={["/"]}><Landing /><LocationProbe /></MemoryRouter>);
      await act(async () => { await Promise.resolve(); });
      expect(pathname).toBe("/");
    },
  );
});

describe("texte des cartes du catalogue Academy", () => {
  const course = (over: Record<string, unknown>) => ({
    id: crypto.randomUUID(), title: "Cours", public_tagline: null, description: "Note interne : cible RH, intention SEO.",
    cover_image_url: null, estimated_duration_minutes: 10, access_type: "gratuit", expertise: null, is_featured: true,
    landing_position: null, created_at: "2026-01-01T00:00:00Z", formation_config_id: null, formation_configs: null, ...over,
  });
  const card = (title: string) => screen.getByRole("heading", { name: title }).closest("article") as HTMLElement;

  async function show(courses: Record<string, unknown>[]) {
    auth.getSession.mockResolvedValue({ data: { session: null } });
    catalog.courses = courses;
    render(<MemoryRouter initialEntries={["/"]}><Landing /></MemoryRouter>);
    await act(async () => { await Promise.resolve(); });
  }

  it("affiche l'accroche publique, jamais la description interne", async () => {
    await show([
      course({ title: "Gratuit avec accroche", public_tagline: "Apprenez la météo intérieure en 10 minutes." }),
      course({ title: "Payant avec accroche", access_type: "payant", public_tagline: "Passez au niveau supérieur." }),
    ]);
    expect(within(card("Gratuit avec accroche")).getByText("Apprenez la météo intérieure en 10 minutes.")).toBeInTheDocument();
    expect(within(card("Payant avec accroche")).getByText("Passez au niveau supérieur.")).toBeInTheDocument();
    expect(screen.queryByText(/Note interne/)).not.toBeInTheDocument();
  });

  it("affiche la durée annoncée, en minutes puis en heures", async () => {
    await show([course({ title: "Court", public_tagline: "Accroche." }), course({ title: "Long", public_tagline: "Accroche.", estimated_duration_minutes: 90 })]);
    expect(within(card("Court")).getByText(/10 min de contenu/)).toBeInTheDocument();
    expect(within(card("Long")).getByText(/1 h 30 de contenu/)).toBeInTheDocument();
  });

  it("durée annoncée à 0 : aucune durée, même avec une formation catalogue liée", async () => {
    await show([course({ title: "Sans durée", public_tagline: "Accroche.", estimated_duration_minutes: 0, formation_configs: { formation_name: "F", supertilt_link: null, prix: null, duree_heures: 14 } })]);
    expect(within(card("Sans durée")).queryByText(/de contenu/)).not.toBeInTheDocument();
  });

  it("sans accroche, aucun texte sous le titre", async () => {
    await show([course({ title: "Gratuit sans accroche" }), course({ title: "Payant sans accroche", access_type: "payant", public_tagline: "  " })]);
    expect(card("Gratuit sans accroche").querySelector("p")).toBeNull();
    expect(card("Payant sans accroche").querySelector("p")).toBeNull();
    expect(screen.queryByText(/Note interne/)).not.toBeInTheDocument();
  });
});

describe("la description interne ne part pas vers les visiteurs", () => {
  it.each([
    "src/hooks/useAcademyCatalog.ts",
    "src/hooks/useRecommendedCourses.ts",
    "supabase/functions/get-academy-catalog/index.ts",
  ])("%s lit public_tagline et pas description", (file) => {
    const selects = readFileSync(file, "utf8").match(/"id, title,[^"]*"/g) ?? [];
    expect(selects.length).toBeGreaterThan(0);
    for (const select of selects) {
      expect(select).toContain("public_tagline");
      expect(select).not.toMatch(/\bdescription\b/);
    }
  });
});
