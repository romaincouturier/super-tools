import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import Connexion from "./Connexion";

const COURSE = "65592ca7-4cbb-43f1-b9f3-cc2a3134742e";
const h = vi.hoisted(() => ({ session: vi.fn(), signIn: vi.fn(), resolve: vi.fn(), checkAttempt: vi.fn(), logAttempt: vi.fn() }));

vi.mock("@/hooks/useAuthActions", () => ({ useAuthActions: () => ({ signIn: h.signIn }) }));
vi.mock("@/hooks/useIdentityResolution", () => ({ useIdentityResolution: () => ({ resolve: h.resolve, resolving: false }) }));
vi.mock("@/hooks/useSession", () => ({ useSession: () => h.session() }));
vi.mock("@/hooks/useContactEmail", () => ({ useContactEmail: () => "support@example.com" }));
vi.mock("@/components/auth/MaintenanceBanner", () => ({ default: () => null }));
vi.mock("@/hooks/useLoginAttempts", () => ({
  useLoginAttempts: () => ({
    status: { isBlocked: false, delaySeconds: 0, remainingAttempts: 5 },
    countdown: 0, checkAttempt: h.checkAttempt, logAttempt: h.logAttempt, formatTimeRemaining: () => "",
  }),
}));

function Destination() { const location = useLocation(); return <div data-testid="destination">{location.pathname}{location.search}</div>; }
function open(path: string) {
  render(<MemoryRouter initialEntries={[path]}><Routes><Route path="/connexion" element={<Connexion />} /><Route path="*" element={<Destination />} /></Routes></MemoryRouter>);
}
async function logIn() {
  fireEvent.change(await screen.findByLabelText("Mot de passe"), { target: { value: "motdepasse" } });
  fireEvent.click(screen.getByRole("button", { name: "Se connecter" }));
}

describe("Connexion depuis un lien d'inscription à une formation", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    h.session.mockReturnValue({ status: "anon" });
    h.resolve.mockResolvedValue("password");
    h.checkAttempt.mockResolvedValue(true);
    h.logAttempt.mockResolvedValue(undefined);
    h.signIn.mockResolvedValue({ ok: true, isStaff: false, mustChangePassword: false, hasAccess: false });
  });

  it("après une connexion réussie, rejoint la page qui inscrit puis ouvre le cours, même pour un compte encore sans accès", async () => {
    open(`/connexion?email=marie%40example.fr&course=${COURSE}`);
    await logIn();
    expect(await screen.findByTestId("destination")).toHaveTextContent(`/academy/inscription?course=${COURSE}`);
    expect(h.signIn).toHaveBeenCalledWith("marie@example.fr", "motdepasse");
  });

  it("une session déjà ouverte rejoint directement l'inscription à la formation", () => {
    h.session.mockReturnValue({ status: "learner" });
    open(`/connexion?course=${COURSE}`);
    expect(screen.getByTestId("destination")).toHaveTextContent(`/academy/inscription?course=${COURSE}`);
  });

  it("transmet la formation au parcours mot de passe oublié", async () => {
    open(`/connexion?email=marie%40example.fr&course=${COURSE}`);
    expect(await screen.findByRole("link", { name: /Mot de passe oublié/ })).toHaveAttribute("href", `/connexion/mot-de-passe-oublie?course=${COURSE}`);
  });

  it("le changement de mot de passe obligatoire reste prioritaire et garde la formation pour la suite", async () => {
    h.signIn.mockResolvedValue({ ok: true, isStaff: false, mustChangePassword: true, hasAccess: true });
    open(`/connexion?email=marie%40example.fr&course=${COURSE}`);
    await logIn();
    expect(await screen.findByTestId("destination")).toHaveTextContent(
      `/force-password-change?next=${encodeURIComponent(`/academy/inscription?course=${COURSE}`)}`,
    );
  });

  it("sans formation dans le lien, la destination habituelle est inchangée", async () => {
    h.signIn.mockResolvedValue({ ok: true, isStaff: false, mustChangePassword: false, hasAccess: true });
    open("/connexion?email=marie%40example.fr");
    await logIn();
    expect(await screen.findByTestId("destination")).toHaveTextContent("/espace-apprenant/tableau-de-bord");
  });
});
