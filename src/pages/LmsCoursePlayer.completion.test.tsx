import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { MutationCache, onlineManager, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import * as Sentry from "@sentry/react";
import { reportHandledError } from "@/lib/sentry";
import LmsCoursePlayer from "./LmsCoursePlayer";

const mocks = vi.hoisted(() => ({ write: vi.fn(), upsert: vi.fn(), toast: vi.fn(), progress: [] as any[] }));
vi.mock("@sentry/react", () => ({ init: vi.fn(), captureException: vi.fn(), addBreadcrumb: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: {
  auth: { getSession: vi.fn(async () => ({ data: { session: { expires_at: Date.now() / 1000 + 3600 } } })), refreshSession: vi.fn() },
  from: vi.fn(() => ({ upsert: mocks.upsert })), rpc: vi.fn(async () => ({ data: null })),
} }));
vi.mock("@/hooks/use-toast", () => ({ useToast: () => ({ toast: mocks.toast }) }));
vi.mock("@/hooks/useLearnerIdentity", () => ({ useLearnerIdentity: () => ({ email: "learner@example.com", sessionEmail: "learner@example.com", resolved: true, isStaff: false }) }));
vi.mock("@/hooks/useCourseAccess", () => ({ useCourseAccess: () => ({ denied: false }) }));
vi.mock("@/hooks/useLmsBlocks", () => ({ useLessonBlocks: () => ({ data: [] }) }));
vi.mock("@/hooks/useLmsWorkDeposit", () => ({ useMyDeposits: () => ({ data: [], isLoading: false }) }));
vi.mock("@/hooks/useLms", async () => {
  const { useQuery } = await import("@tanstack/react-query");
  const { useMarkLessonComplete } = await import("@/hooks/useLmsMutations");
  return {
    useMarkLessonComplete,
    useCourse: () => ({ data: { id: "course", title: "Formation test", status: "published", home_config: {} } }),
    useCourseModules: () => ({ data: [{ id: "module", title: "Module test", position: 0 }] }),
    useCourseLessons: () => ({ data: ["Première leçon", "Deuxième leçon"].map((title, position) => ({ id: `lesson-${position}`, module_id: "module", title, position, lesson_type: "text" })) }),
    useLearnerProgress: () => useQuery({ queryKey: ["lms-progress"], queryFn: async () => mocks.progress }),
    useLearnerBadges: () => ({ data: [] }), useCourseLiveMeetings: () => ({ data: { meetings: [] } }),
    useTrackPageView: () => ({ mutate: vi.fn() }),
  };
});
vi.mock("@/components/lms/LmsCourseLayout", () => ({ default: ({ children }: any) => <main>{children}</main> }));
vi.mock("@/components/lms/LessonHero", () => ({ default: ({ title }: any) => <h1>{title}</h1> }));
vi.mock("@/components/lms/blocks/LessonBlocksPlayer", () => ({ default: () => null }));
vi.mock("@/components/lms/LessonComments", () => ({ default: () => null }));

function openPlayer() {
  const client = new QueryClient({ mutationCache: new MutationCache({ onError: (error) => reportHandledError(error) }), defaultOptions: { queries: { retry: false } } });
  render(<QueryClientProvider client={client}><MemoryRouter initialEntries={["/lms/course/player"]}><Routes><Route path="/lms/:courseId/player" element={<LmsCoursePlayer />} /></Routes></MemoryRouter></QueryClientProvider>);
}

describe("complétion de leçon et perte réseau", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.progress = [];
    vi.spyOn(window, "scrollTo").mockImplementation(() => {});
    mocks.upsert.mockImplementation(() => ({ select: () => ({ single: mocks.write }) }));
  });

  it("retente une coupure puis avance seulement après le succès", async () => {
    mocks.write.mockRejectedValueOnce(new TypeError("Failed to fetch")).mockImplementationOnce(async () => {
      mocks.progress = [{ lesson_id: "lesson-0", status: "completed" }];
      return { data: mocks.progress[0], error: null };
    });
    openPlayer();
    fireEvent.click(await screen.findByRole("button", { name: "Terminer et continuer" }));
    expect(screen.getByRole("heading", { name: "Première leçon" })).toBeInTheDocument();
    expect(screen.getByText("Non terminée")).toBeInTheDocument();
    await screen.findByRole("heading", { name: "Deuxième leçon" });
    await screen.findByText("1 sur 2 leçons terminées");
    expect(mocks.write).toHaveBeenCalledTimes(2);
    expect(mocks.upsert).toHaveBeenLastCalledWith(expect.objectContaining({ lesson_id: "lesson-0", status: "completed" }), { onConflict: "lesson_id,learner_email" });
    expect(Sentry.captureException).not.toHaveBeenCalled();
    expect(mocks.toast).not.toHaveBeenCalled();
  });

  it("après deux nouvelles tentatives, reste sur la leçon non terminée avec un message clair et un seul breadcrumb", async () => {
    mocks.write.mockResolvedValue({ data: null, error: { code: "", message: "TypeError: Failed to fetch", details: "", hint: "" } });
    openPlayer();
    fireEvent.click(await screen.findByRole("button", { name: "Terminer et continuer" }));
    await waitFor(() => expect(mocks.toast).toHaveBeenCalledWith({ title: "Progression non enregistrée", description: "La connexion a été coupée. Votre progression n'a pas été enregistrée, réessayez dans un instant.", variant: "destructive" }), { timeout: 4000 });
    expect(mocks.write).toHaveBeenCalledTimes(3);
    expect(screen.getByRole("heading", { name: "Première leçon" })).toBeInTheDocument();
    expect(screen.getByText("Non terminée")).toBeInTheDocument();
    expect(screen.getByText("0 sur 2 leçons terminées")).toBeInTheDocument();
    expect(Sentry.captureException).not.toHaveBeenCalled();
    expect(Sentry.addBreadcrumb).toHaveBeenCalledTimes(1);
  });

  it("ne retente pas et conserve le signalement Sentry d'une vraie erreur serveur", async () => {
    mocks.write.mockResolvedValue({ data: null, error: { code: "XX000", message: "Failed to fetch", status: 500 } });
    openPlayer();
    fireEvent.click(await screen.findByRole("button", { name: "Terminer et continuer" }));
    await waitFor(() => expect(mocks.toast).toHaveBeenCalled());
    expect(mocks.write).toHaveBeenCalledTimes(1);
    expect(Sentry.captureException).toHaveBeenCalledTimes(1);
    expect(Sentry.addBreadcrumb).not.toHaveBeenCalled();
    expect(screen.getByRole("heading", { name: "Première leçon" })).toBeInTheDocument();
    expect(screen.getByText("Non terminée")).toBeInTheDocument();
  });

  it("ne reste pas bloqué en attente lorsque le navigateur se déclare hors ligne", async () => {
    mocks.write.mockRejectedValue(new TypeError("Failed to fetch"));
    openPlayer();
    const button = await screen.findByRole("button", { name: "Terminer et continuer" });
    onlineManager.setOnline(false);
    try {
      fireEvent.click(button);
      await waitFor(() => expect(mocks.toast).toHaveBeenCalled(), { timeout: 4000 });
      expect(mocks.write).toHaveBeenCalledTimes(3);
      expect(button).not.toBeDisabled();
      expect(screen.getByText("Non terminée")).toBeInTheDocument();
    } finally {
      onlineManager.setOnline(true);
    }
  });
});