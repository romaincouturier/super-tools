import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import Connexion from "./Connexion";
import ConnexionMotDePasseOublie from "./ConnexionMotDePasseOublie";

const h = vi.hoisted(() => ({ resolve: vi.fn(), invoke: vi.fn(), signIn: vi.fn(), checkAttempt: vi.fn() }));

vi.mock("@/hooks/useAuthActions", () => ({ useAuthActions: () => ({ signIn: h.signIn }) }));
vi.mock("@/hooks/useIdentityResolution", () => ({ useIdentityResolution: () => ({ resolve: h.resolve, resolving: false }) }));
vi.mock("@/hooks/useSession", () => ({ useSession: () => ({ status: "anon" }) }));
vi.mock("@/hooks/useContactEmail", () => ({ useContactEmail: () => "support@example.com" }));
vi.mock("@/hooks/useEdgeFunction", () => ({ useEdgeFunction: () => ({ loading: false, invoke: h.invoke }) }));
vi.mock("@/components/auth/MaintenanceBanner", () => ({ default: () => null }));
vi.mock("@/hooks/useLoginAttempts", () => ({
  useLoginAttempts: () => ({
    status: { isBlocked: false, delaySeconds: 0, remainingAttempts: 5 },
    countdown: 0, checkAttempt: h.checkAttempt, logAttempt: vi.fn(), formatTimeRemaining: () => "",
  }),
}));

const open = (path: string, page: JSX.Element) => render(<MemoryRouter initialEntries={[path]}>{page}</MemoryRouter>);

describe("Boutons toujours actifs des écrans de connexion", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    h.resolve.mockResolvedValue("password");
    h.invoke.mockResolvedValue({});
  });

  it("connexion : adresse vide, le bouton reste cliquable et explique ce qui manque", () => {
    open("/connexion", <Connexion />);
    const button = screen.getByRole("button", { name: "Continuer" });
    expect(button).toBeEnabled();
    fireEvent.click(button);
    expect(screen.getByRole("alert")).toHaveTextContent("Indiquez votre adresse e-mail.");
    expect(h.resolve).not.toHaveBeenCalled();
  });

  it("connexion : adresse mal formée, message de vérification sans interroger le serveur", () => {
    open("/connexion", <Connexion />);
    fireEvent.change(screen.getByLabelText("Adresse e-mail"), { target: { value: "marie@exemple" } });
    fireEvent.click(screen.getByRole("button", { name: "Continuer" }));
    expect(screen.getByRole("alert")).toHaveTextContent("Vérifiez votre adresse e-mail.");
    expect(h.resolve).not.toHaveBeenCalled();
  });

  it("connexion : mot de passe vide, aucun essai de connexion n'est compté", async () => {
    open("/connexion?email=marie%40example.fr", <Connexion />);
    fireEvent.click(await screen.findByRole("button", { name: "Se connecter" }));
    expect(screen.getByRole("alert")).toHaveTextContent("Saisissez votre mot de passe.");
    expect(h.checkAttempt).not.toHaveBeenCalled();
    expect(h.signIn).not.toHaveBeenCalled();
  });

  it("mot de passe oublié : adresse invalide, rien n'est envoyé ; adresse valide, la formation suit", async () => {
    const course = "65592ca7-4cbb-43f1-b9f3-cc2a3134742e";
    open(`/connexion/mot-de-passe-oublie?course=${course}`, <ConnexionMotDePasseOublie />);
    const button = screen.getByRole("button", { name: "Recevoir le lien" });
    fireEvent.click(button);
    expect(screen.getByRole("alert")).toHaveTextContent("Indiquez votre adresse e-mail.");
    expect(h.invoke).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText("Adresse e-mail"), { target: { value: "Marie@Example.fr" } });
    fireEvent.click(button);
    expect(await screen.findByRole("status")).toHaveTextContent("E-mail envoyé. Pensez à regarder vos indésirables.");
    expect(h.invoke).toHaveBeenCalledWith({ email: "marie@example.fr", course });
    expect(screen.getByRole("link", { name: "Revenir à la connexion" })).toHaveAttribute("href", `/connexion?course=${course}`);
  });

  it("filet de sécurité : sans compte reconnu, la personne peut demander son lien de création de mot de passe", async () => {
    h.resolve.mockResolvedValue("unknown");
    open("/connexion?email=Nadia%40Example.org", <Connexion />);
    expect(await screen.findByRole("link", { name: "Recevoir un lien pour créer mon mot de passe" }))
      .toHaveAttribute("href", "/connexion/mot-de-passe-oublie?email=nadia%40example.org");
  });

  it("filet de sécurité : compte sans mot de passe, le lien « Créer mon mot de passe » reprend l'adresse", async () => {
    open("/connexion?email=paul%40example.org", <Connexion />);
    expect(await screen.findByRole("link", { name: "Créer mon mot de passe" }))
      .toHaveAttribute("href", "/connexion/mot-de-passe-oublie?email=paul%40example.org");
  });

  it("la demande de lien répond la même chose que l'adresse existe ou non", async () => {
    h.invoke.mockResolvedValue(null);
    open("/connexion/mot-de-passe-oublie?email=inconnu%40example.org", <ConnexionMotDePasseOublie />);
    fireEvent.click(screen.getByRole("button", { name: "Recevoir le lien" }));
    expect(await screen.findByRole("status")).toHaveTextContent("E-mail envoyé. Pensez à regarder vos indésirables.");
    expect(h.invoke).toHaveBeenCalledWith({ email: "inconnu@example.org" });
  });
});
