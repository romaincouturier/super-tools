import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import AcademySignup from "./AcademySignup";
import { AcademyAccountExistsError, AcademyAccountValidationError } from "@/services/academyAccount";

const COURSE = "65592ca7-4cbb-43f1-b9f3-cc2a3134742e";
const h = vi.hoisted(() => ({ user: null as { id: string } | null, enrolled: vi.fn(), create: vi.fn(), signIn: vi.fn(), enroll: vi.fn(), refresh: vi.fn(), existing: vi.fn(), toast: vi.fn() }));
vi.mock("@/hooks/useAcademyAccount", () => ({ useAcademyAccount: () => ({ mutateAsync: h.create, isPending: false }) }));
vi.mock("@/hooks/useAcademyAuth", () => ({ useAcademyAuth: () => ({ loading: false, user: h.user, signIn: h.signIn }) }));
vi.mock("@/hooks/useAcademyCatalog", () => ({ useAcademyCatalog: () => ({ data: { courses: [] }, isLoading: false }) }));
vi.mock("@/hooks/useAcademyEnrollment", () => ({ useAcademyEnrollment: () => ({ mutateAsync: h.enroll }) }));
vi.mock("@/hooks/useSession", () => ({ useSession: () => ({ refresh: h.refresh }) }));
vi.mock("@/hooks/use-toast", () => ({ useToast: () => ({ toast: h.toast }) }));
vi.mock("@/services/academyAccount", async (load) => ({ ...await load<typeof import("@/services/academyAccount")>(), hasExistingAcademyEnrollment: h.existing, isEnrolledInAcademyCourse: h.enrolled }));

function Destination() { const location = useLocation(); return <div data-testid="destination">{location.pathname}{location.search}</div>; }
function open(path = "/academy/inscription") {
  render(<MemoryRouter initialEntries={[path]}><Routes><Route path="/academy/inscription" element={<AcademySignup />} /><Route path="*" element={<Destination />} /></Routes></MemoryRouter>);
}
function start(path = "/academy/inscription") {
  render(<MemoryRouter initialEntries={[path]}><Routes><Route path="/academy/inscription" element={<AcademySignup />} /><Route path="*" element={<Destination />} /></Routes></MemoryRouter>);
  fireEvent.change(screen.getByLabelText("Prénom"), { target: { value: "Marie" } });
  fireEvent.change(screen.getByLabelText("Nom"), { target: { value: "Leurent" } });
  fireEvent.change(screen.getByLabelText("Adresse email"), { target: { value: "marie.leurent@orange.fr" } });
  fireEvent.change(screen.getByLabelText("Mot de passe"), { target: { value: "TestPassword123!" } });
  fireEvent.click(screen.getByRole("button", { name: "Créer mon compte" }));
}

describe("Orientation Academy après inscription", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    h.user = null;
    h.enrolled.mockResolvedValue(false);
    h.enroll.mockResolvedValue({ success: true, enrolled: [COURSE] });
    h.create.mockResolvedValue({ success: true });
    h.signIn.mockResolvedValue(undefined);
    h.refresh.mockResolvedValue(undefined);
    h.existing.mockResolvedValue(true);
  });

  it.each(["weak_password", "invalid_email"] as const)("un refus %s conserve la saisie et autorise une nouvelle tentative sans connexion ni toast", async (code) => {
    h.create.mockRejectedValueOnce(new AcademyAccountValidationError(code));
    start();
    await waitFor(() => expect(screen.getByRole("button", { name: "Créer mon compte" })).toBeEnabled());
    expect(screen.queryByTestId("destination")).not.toBeInTheDocument();
    expect(screen.getByLabelText("Prénom")).toHaveValue("Marie");
    expect(screen.getByLabelText("Nom")).toHaveValue("Leurent");
    expect(screen.getByLabelText("Adresse email")).toHaveValue("marie.leurent@orange.fr");
    expect(screen.getByLabelText("Mot de passe")).toHaveValue("TestPassword123!");
    expect(h.signIn).not.toHaveBeenCalled();
    expect(h.toast).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText(code === "weak_password" ? "Mot de passe" : "Adresse email"), { target: { value: code === "weak_password" ? "AnotherTest123!" : "other@example.com" } });
    fireEvent.click(screen.getByRole("button", { name: "Créer mon compte" }));
    expect(await screen.findByTestId("destination")).toHaveTextContent("/espace-apprenant");
    expect(h.create).toHaveBeenCalledTimes(2);
  });

  it("une inscription existante ouvre l'espace sans ajout d'une formation gratuite", async () => {
    start();
    expect(await screen.findByTestId("destination")).toHaveTextContent("/espace-apprenant");
    expect(h.refresh).toHaveBeenCalledOnce();
    expect(h.enroll).not.toHaveBeenCalled();
  });

  it("un nouveau compte sans inscription garde le choix des formations", async () => {
    h.existing.mockResolvedValue(false);
    start();
    expect(await screen.findByTestId("destination")).toHaveTextContent("/academy/choisir-mes-formations");
  });

  it("un doublon ne tente pas de connexion ni d'envoi et permet la récupération avec l'adresse", async () => {
    h.create.mockRejectedValue(new AcademyAccountExistsError());
    start();
    const link = await screen.findByRole("link", { name: "Mot de passe oublié / créer mon mot de passe" });
    fireEvent.click(link);
    expect(await screen.findByTestId("destination")).toHaveTextContent("/connexion/mot-de-passe-oublie?email=marie.leurent%40orange.fr");
    expect(h.signIn).not.toHaveBeenCalled();
    expect(h.enroll).not.toHaveBeenCalled();
  });

  it("verrouille la soumission pendant la connexion, après la création", async () => {
    h.signIn.mockReturnValue(new Promise(() => {}));
    start();
    await waitFor(() => expect(h.signIn).toHaveBeenCalledOnce());
    expect(screen.getByRole("button", { name: "" })).toBeDisabled();
    expect(h.create).toHaveBeenCalledOnce();
  });

  describe("lien d'inscription à une formation (?course=)", () => {
    const link = `/academy/inscription?course=${COURSE}`;

    it("utilisateur connecté : inscription directe, session rafraîchie, puis ouverture du cours", async () => {
      h.user = { id: "u1" };
      open(link);
      expect(await screen.findByTestId("destination")).toHaveTextContent(`/lms/${COURSE}/home`);
      expect(h.enroll).toHaveBeenCalledExactlyOnceWith([COURSE]);
      expect(h.refresh).toHaveBeenCalledOnce();
    });

    it("utilisateur connecté déjà inscrit : ouvre le cours sans nouvelle inscription", async () => {
      h.user = { id: "u1" };
      h.enrolled.mockResolvedValue(true);
      open(link);
      expect(await screen.findByTestId("destination")).toHaveTextContent(`/lms/${COURSE}/home`);
      expect(h.enroll).not.toHaveBeenCalled();
    });

    it("utilisateur connecté, formation non gratuite ou non publiée : repli sur le choix des formations", async () => {
      h.user = { id: "u1" };
      h.enroll.mockRejectedValue(new Error("Aucune de ces formations n'est disponible"));
      open(link);
      expect(await screen.findByTestId("destination")).toHaveTextContent(`/academy/choisir-mes-formations?course=${COURSE}`);
    });

    it("utilisateur connecté sans formation dans le lien : espace apprenant, aucune inscription", async () => {
      h.user = { id: "u1" };
      open();
      expect(await screen.findByTestId("destination")).toHaveTextContent("/espace-apprenant");
      expect(h.enroll).not.toHaveBeenCalled();
    });

    it("utilisateur connecté : le retour de consentement reste prioritaire sur la formation", async () => {
      h.user = { id: "u1" };
      open(`${link}&next=${encodeURIComponent("/.lovable/oauth/consent?x=1")}`);
      expect(await screen.findByTestId("destination")).toHaveTextContent("/.lovable/oauth/consent?x=1");
      expect(h.enroll).not.toHaveBeenCalled();
    });

    it("compte existant non connecté : la formation suit vers la connexion et le mot de passe oublié", async () => {
      h.create.mockRejectedValue(new AcademyAccountExistsError());
      start(link);
      expect(await screen.findByRole("link", { name: "Se connecter" })).toHaveAttribute("href", `/connexion?email=marie.leurent%40orange.fr&course=${COURSE}`);
      expect(screen.getByRole("link", { name: "Mot de passe oublié / créer mon mot de passe" })).toHaveAttribute("href", `/connexion/mot-de-passe-oublie?email=marie.leurent%40orange.fr&course=${COURSE}`);
      expect(h.enroll).not.toHaveBeenCalled();
    });

    it("nouveau compte : inscrit à la formation puis ouvre l'espace apprenant", async () => {
      h.existing.mockResolvedValue(false);
      start(link);
      expect(await screen.findByTestId("destination")).toHaveTextContent("/espace-apprenant");
      expect(h.enroll).toHaveBeenCalledExactlyOnceWith([COURSE]);
      expect(h.refresh).toHaveBeenCalledTimes(2);
    });

    it("nouveau compte dont l'adresse a déjà une inscription : inscrit quand même à la formation du lien", async () => {
      h.existing.mockResolvedValue(true);
      start(link);
      expect(await screen.findByTestId("destination")).toHaveTextContent("/espace-apprenant");
      expect(h.enroll).toHaveBeenCalledExactlyOnceWith([COURSE]);
    });

    it("un identifiant de formation mal formé est ignoré", async () => {
      h.user = { id: "u1" };
      open("/academy/inscription?course=../../dashboard");
      expect(await screen.findByTestId("destination")).toHaveTextContent("/espace-apprenant");
      expect(h.enroll).not.toHaveBeenCalled();
    });

    it("annonce un démarrage immédiat quand une formation est présélectionnée", () => {
      open(link);
      expect(screen.getByText("Créez votre compte et commencez tout de suite.")).toBeInTheDocument();
      expect(screen.queryByText(/vous choisirez vos formations juste après/)).toBeNull();
    });
  });

  it("exige 8 caractères avec majuscule, minuscule, chiffre et symbole", () => {
    open();
    const button = screen.getByRole("button", { name: "Créer mon compte" });
    for (const weak of ["abcdefgh", "Abcdefg1", "abcdefg1!", "ABCDEFG1!", "Abc1!xy", "Crème2026", "Formation2026€", "Bonjour 2026"]) {
      fireEvent.change(screen.getByLabelText("Mot de passe"), { target: { value: weak } });
      expect(button).toBeDisabled();
    }
    fireEvent.change(screen.getByLabelText("Mot de passe"), { target: { value: "Abcdefg1!" } });
    expect(button).toBeEnabled();
    expect(screen.getByText(/avec une majuscule, une minuscule, un chiffre et un symbole/)).toBeInTheDocument();
  });
});
