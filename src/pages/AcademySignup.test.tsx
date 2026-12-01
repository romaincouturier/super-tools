import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import AcademySignup from "./AcademySignup";
import { AcademyAccountExistsError, AcademyAccountValidationError } from "@/services/academyAccount";

const h = vi.hoisted(() => ({ create: vi.fn(), signIn: vi.fn(), enroll: vi.fn(), refresh: vi.fn(), existing: vi.fn(), toast: vi.fn() }));
vi.mock("@/hooks/useAcademyAccount", () => ({ useAcademyAccount: () => ({ mutateAsync: h.create, isPending: false }) }));
vi.mock("@/hooks/useAcademyAuth", () => ({ useAcademyAuth: () => ({ loading: false, user: null, signIn: h.signIn }) }));
vi.mock("@/hooks/useAcademyCatalog", () => ({ useAcademyCatalog: () => ({ data: { courses: [] }, isLoading: false }) }));
vi.mock("@/hooks/useAcademyEnrollment", () => ({ useAcademyEnrollment: () => ({ mutateAsync: h.enroll }) }));
vi.mock("@/hooks/useSession", () => ({ useSession: () => ({ refresh: h.refresh }) }));
vi.mock("@/hooks/use-toast", () => ({ useToast: () => ({ toast: h.toast }) }));
vi.mock("@/services/academyAccount", async (load) => ({ ...await load<typeof import("@/services/academyAccount")>(), hasExistingAcademyEnrollment: h.existing }));

function Destination() { const location = useLocation(); return <div data-testid="destination">{location.pathname}{location.search}</div>; }
function start() {
  render(<MemoryRouter initialEntries={["/academy/inscription"]}><Routes><Route path="/academy/inscription" element={<AcademySignup />} /><Route path="*" element={<Destination />} /></Routes></MemoryRouter>);
  fireEvent.change(screen.getByLabelText("Prénom"), { target: { value: "Marie" } });
  fireEvent.change(screen.getByLabelText("Nom"), { target: { value: "Leurent" } });
  fireEvent.change(screen.getByLabelText("Adresse email"), { target: { value: "marie.leurent@orange.fr" } });
  fireEvent.change(screen.getByLabelText("Mot de passe"), { target: { value: "TestPassword123!" } });
  fireEvent.click(screen.getByRole("button", { name: "Créer mon compte" }));
}

describe("Orientation Academy après inscription", () => {
  beforeEach(() => {
    vi.clearAllMocks();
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
});