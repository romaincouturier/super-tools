import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import AcademySignup from "./AcademySignup";
import { AcademyAccountExistsError, AcademyAccountValidationError } from "@/services/academyAccount";

const COURSE = "65592ca7-4cbb-43f1-b9f3-cc2a3134742e";
const h = vi.hoisted(() => ({ user: null as { id: string } | null, enrolled: vi.fn(), create: vi.fn(), signIn: vi.fn(), enroll: vi.fn(), reset: vi.fn(), refresh: vi.fn(), existing: vi.fn(), consent: vi.fn(), listId: null as number | null, toast: vi.fn(), duration: 0, tagline: "Un micro learning de 10 minutes." as string | null, outlineFor: vi.fn(), outline: { modules: [] as { title: string; position: number }[], lessonCount: 0 } }));
vi.mock("@/hooks/useAcademyAccount", () => ({ useAcademyAccount: () => ({ mutateAsync: h.create, isPending: false }) }));
vi.mock("@/hooks/useAcademyAuth", () => ({ useAcademyAuth: () => ({ loading: false, user: h.user, signIn: h.signIn }) }));
vi.mock("@/hooks/useAcademyCatalog", () => ({ useAcademyCatalog: () => ({ data: { courses: [{ id: "65592ca7-4cbb-43f1-b9f3-cc2a3134742e", title: "La météo intérieure", access_type: "gratuit", brevo_list_id: h.listId, public_tagline: h.tagline, description: "Note interne : cible RH, intention SEO.", estimated_duration_minutes: h.duration }] }, isLoading: false }) }));
vi.mock("@/hooks/useAcademyCourseOutline", () => ({ useAcademyCourseOutline: (id?: string) => { h.outlineFor(id); return { data: id ? h.outline : undefined }; } }));
vi.mock("@/hooks/useAcademyNewsletter", () => ({ useNewsletterConsent: () => ({ mutate: h.consent }) }));
vi.mock("@/hooks/useAcademyEnrollment", () => ({ useAcademyEnrollment: () => ({ mutateAsync: h.enroll }) }));
vi.mock("@/hooks/useEdgeFunction", () => ({ useEdgeFunction: () => ({ invoke: h.reset, loading: false }) }));
vi.mock("@/hooks/useSession", () => ({ useSession: () => ({ refresh: h.refresh }) }));
vi.mock("@/hooks/use-toast", () => ({ useToast: () => ({ toast: h.toast }) }));
vi.mock("@/services/academyAccount", async (load) => ({ ...await load<typeof import("@/services/academyAccount")>(), hasExistingAcademyEnrollment: h.existing, isEnrolledInAcademyCourse: h.enrolled }));

function Destination() { const location = useLocation(); return <div data-testid="destination">{location.pathname}{location.search}</div>; }
function open(path = "/academy/inscription") {
  render(<MemoryRouter initialEntries={[path]}><Routes><Route path="/academy/inscription" element={<AcademySignup />} /><Route path="*" element={<Destination />} /></Routes></MemoryRouter>);
}
const submitName = (path: string) => path.includes("course=") ? "Commencer la formation" : "Créer mon compte";
function start(path = "/academy/inscription") {
  open(path);
  fireEvent.change(screen.getByLabelText("Prénom"), { target: { value: "Marie" } });
  fireEvent.change(screen.getByLabelText("Nom"), { target: { value: "Leurent" } });
  fireEvent.change(screen.getByLabelText("Adresse e-mail"), { target: { value: "marie.leurent@orange.fr" } });
  fireEvent.change(screen.getByLabelText("Mot de passe"), { target: { value: "TestPassword123!" } });
  fireEvent.click(screen.getByRole("button", { name: submitName(path) }));
}

describe("Orientation Academy après inscription", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    h.user = null;
    h.listId = null;
    h.duration = 0;
    h.tagline = "Un micro learning de 10 minutes.";
    h.outline = { modules: [{ title: "Vivre la météo intérieure", position: 0 }, { title: "L'animer en atelier", position: 1 }], lessonCount: 3 };
    h.enrolled.mockResolvedValue(false);
    h.enroll.mockResolvedValue({ success: true, enrolled: [COURSE] });
    h.create.mockResolvedValue({ success: true });
    h.signIn.mockResolvedValue(undefined);
    h.refresh.mockResolvedValue(undefined);
    h.existing.mockResolvedValue(true);
    h.reset.mockResolvedValue({ success: true });
  });

  it.each(["weak_password", "invalid_email"] as const)("un refus %s conserve la saisie et autorise une nouvelle tentative sans connexion ni toast", async (code) => {
    h.create.mockRejectedValueOnce(new AcademyAccountValidationError(code));
    start();
    await waitFor(() => expect(screen.getByRole("button", { name: "Créer mon compte" })).toBeEnabled());
    expect(screen.queryByTestId("destination")).not.toBeInTheDocument();
    expect(screen.getByLabelText("Prénom")).toHaveValue("Marie");
    expect(screen.getByLabelText("Nom")).toHaveValue("Leurent");
    expect(screen.getByLabelText("Adresse e-mail")).toHaveValue("marie.leurent@orange.fr");
    expect(screen.getByLabelText("Mot de passe")).toHaveValue("TestPassword123!");
    expect(h.signIn).not.toHaveBeenCalled();
    expect(h.toast).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText(code === "weak_password" ? "Mot de passe" : "Adresse e-mail"), { target: { value: code === "weak_password" ? "AnotherTest123!" : "other@example.com" } });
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

  it("adresse déjà connue : écran « Bon retour », un seul lien de mot de passe envoyé, sans connexion", async () => {
    h.create.mockRejectedValue(new AcademyAccountExistsError());
    start();
    expect(await screen.findByRole("heading", { name: "Bon retour parmi nous" })).toBeInTheDocument();
    expect(screen.getByText(/Vous avez déjà suivi une formation SuperTilt avec/)).toHaveTextContent("marie.leurent@orange.fr");
    expect(await screen.findByText("E-mail envoyé. Pensez à regarder vos indésirables.")).toBeInTheDocument();
    expect(h.reset).toHaveBeenCalledExactlyOnceWith({ email: "marie.leurent@orange.fr" });
    expect(screen.queryByLabelText("Mot de passe")).toBeNull();
    expect(screen.getByRole("link", { name: "Se connecter" })).toHaveAttribute("href", "/connexion?email=marie.leurent%40orange.fr");
    expect(h.signIn).not.toHaveBeenCalled();
    expect(h.enroll).not.toHaveBeenCalled();
  });

  it("adresse déjà connue : un envoi en échec propose de redemander le lien, sans annoncer d'e-mail envoyé", async () => {
    h.create.mockRejectedValue(new AcademyAccountExistsError());
    h.reset.mockResolvedValue(null);
    start();
    expect(await screen.findByRole("link", { name: "Demander le lien à nouveau" })).toHaveAttribute("href", "/connexion/mot-de-passe-oublie?email=marie.leurent%40orange.fr");
    expect(screen.queryByText(/E-mail envoyé/)).toBeNull();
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

    it("adresse déjà connue : le lien de mot de passe et la connexion gardent la formation", async () => {
      h.create.mockRejectedValue(new AcademyAccountExistsError());
      start(link);
      expect(await screen.findByText(/il vous ramène directement dans La météo intérieure\./)).toBeInTheDocument();
      expect(await screen.findByText("E-mail envoyé. Pensez à regarder vos indésirables.")).toBeInTheDocument();
      expect(h.reset).toHaveBeenCalledExactlyOnceWith({ email: "marie.leurent@orange.fr", course: COURSE });
      expect(screen.getByRole("link", { name: "Se connecter" })).toHaveAttribute("href", `/connexion?email=marie.leurent%40orange.fr&course=${COURSE}`);
      expect(h.enroll).not.toHaveBeenCalled();
    });

    it("nouveau compte : inscrit à la formation puis ouvre l'accueil du cours", async () => {
      h.existing.mockResolvedValue(false);
      start(link);
      expect(await screen.findByTestId("destination")).toHaveTextContent(`/lms/${COURSE}/home`);
      expect(h.enroll).toHaveBeenCalledExactlyOnceWith([COURSE]);
      expect(h.refresh).toHaveBeenCalledTimes(2);
    });

    it("nouveau compte dont l'adresse a déjà une inscription : inscrit quand même à la formation du lien", async () => {
      h.existing.mockResolvedValue(true);
      start(link);
      expect(await screen.findByTestId("destination")).toHaveTextContent(`/lms/${COURSE}/home`);
      expect(h.enroll).toHaveBeenCalledExactlyOnceWith([COURSE]);
    });

    it("nouveau compte, inscription directe refusée : repli inchangé sur le choix des formations", async () => {
      h.existing.mockResolvedValue(false);
      h.enroll.mockRejectedValue(new Error("Aucune de ces formations n'est disponible"));
      start(link);
      expect(await screen.findByTestId("destination")).toHaveTextContent(`/academy/choisir-mes-formations?course=${COURSE}`);
    });

    it("un identifiant de formation mal formé est ignoré", async () => {
      h.user = { id: "u1" };
      open("/academy/inscription?course=../../dashboard");
      expect(await screen.findByTestId("destination")).toHaveTextContent("/espace-apprenant");
      expect(h.enroll).not.toHaveBeenCalled();
    });

    it.each([
      [0, "Formation gratuite"],
      [18, "Formation gratuite · Durée : 18 min"],
      [60, "Formation gratuite · Durée : 1 h"],
      [90, "Formation gratuite · Durée : 1 h 30"],
    ])("présente la formation avec une durée de %i minutes", (duration, eyebrow) => {
      h.duration = duration;
      open(link);
      expect(screen.getByRole("heading", { level: 1, name: "La météo intérieure" })).toBeInTheDocument();
      expect(screen.getByText("Un micro learning de 10 minutes.")).toBeInTheDocument();
      expect(screen.getByText(eyebrow)).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Commencer la formation" })).toBeEnabled();
      expect(screen.queryByText(/vous choisirez vos formations juste après/)).toBeNull();
    });

    it("formation absente du catalogue : gabarit sans cours et démarrage immédiat annoncé", () => {
      open("/academy/inscription?course=11111111-1111-4111-8111-111111111111");
      expect(screen.getByRole("heading", { level: 1, name: "Créez votre compte gratuit" })).toBeInTheDocument();
      expect(screen.getByText("Créez votre compte et commencez tout de suite.")).toBeInTheDocument();
    });
  });

  it("le bouton reste actif et un clic incomplet dit ce qui manque, sans rien envoyer", () => {
    open();
    const button = screen.getByRole("button", { name: "Créer mon compte" });
    expect(button).toBeEnabled();
    fireEvent.click(button);
    expect(screen.getByRole("alert")).toHaveTextContent("Il manque : votre prénom, votre nom, votre adresse e-mail, un mot de passe.");
    fireEvent.change(screen.getByLabelText("Prénom"), { target: { value: "Marie" } });
    fireEvent.change(screen.getByLabelText("Nom"), { target: { value: "Leurent" } });
    fireEvent.change(screen.getByLabelText("Adresse e-mail"), { target: { value: "marie.leurent@orange.fr" } });
    fireEvent.change(screen.getByLabelText("Mot de passe"), { target: { value: "abcdefgh!" } });
    expect(screen.queryByRole("alert")).toBeNull();
    expect(button).toBeEnabled();
    fireEvent.click(button);
    expect(screen.getByRole("alert")).toHaveTextContent("Il manque à votre mot de passe : une majuscule, un chiffre.");
    expect(h.create).not.toHaveBeenCalled();
  });

  it("coche les quatre critères pendant la saisie", () => {
    open();
    const met = () => Array.from(document.querySelectorAll("#academy-password-criteria li")).map((item) => `${item.textContent?.split(" :")[0]}=${item.getAttribute("data-met")}`);
    expect(met()).toEqual(["8 caractères=false", "une majuscule=false", "un chiffre=false", "un symbole (! ? @ #…)=false"]);
    fireEvent.change(screen.getByLabelText("Mot de passe"), { target: { value: "Abc1" } });
    expect(met()).toEqual(["8 caractères=false", "une majuscule=true", "un chiffre=true", "un symbole (! ? @ #…)=false"]);
    fireEvent.change(screen.getByLabelText("Mot de passe"), { target: { value: "Abcdefg1!" } });
    expect(met()).toEqual(["8 caractères=true", "une majuscule=true", "un chiffre=true", "un symbole (! ? @ #…)=true"]);
    expect(screen.queryByText(/Les lettres accentuées/)).toBeNull();
  });

  it("un mot de passe refusé par le serveur affiche un message clair sous le champ", async () => {
    h.create.mockRejectedValueOnce(new AcademyAccountValidationError("weak_password"));
    start();
    expect(await screen.findByText(/trop courant ou figure dans une fuite de données connue/)).toBeInTheDocument();
    expect(screen.getByLabelText("Mot de passe")).toHaveAttribute("aria-invalid", "true");
  });

  it("exige toujours 8 caractères avec majuscule, minuscule, chiffre et symbole avant tout envoi", () => {
    open();
    fireEvent.change(screen.getByLabelText("Prénom"), { target: { value: "Marie" } });
    fireEvent.change(screen.getByLabelText("Nom"), { target: { value: "Leurent" } });
    fireEvent.change(screen.getByLabelText("Adresse e-mail"), { target: { value: "marie.leurent@orange.fr" } });
    for (const weak of ["abcdefgh", "Abcdefg1", "abcdefg1!", "ABCDEFG1!", "Abc1!xy", "Crème2026", "Formation2026€", "Bonjour 2026"]) {
      fireEvent.change(screen.getByLabelText("Mot de passe"), { target: { value: weak } });
      fireEvent.click(screen.getByRole("button", { name: "Créer mon compte" }));
      expect(screen.getByRole("alert")).toHaveTextContent("Il manque à votre mot de passe");
    }
    fireEvent.change(screen.getByLabelText("Mot de passe"), { target: { value: "ABCDEFG1!" } });
    fireEvent.click(screen.getByRole("button", { name: "Créer mon compte" }));
    expect(screen.getByRole("alert")).toHaveTextContent("Il manque à votre mot de passe : une minuscule.");
    expect(h.create).not.toHaveBeenCalled();
  });

  it("la promesse affiche l'accroche publique, jamais la description interne", () => {
    open(`/academy/inscription?course=${COURSE}`);
    expect(screen.getByText("Un micro learning de 10 minutes.")).toBeInTheDocument();
    expect(screen.queryByText(/Note interne/)).not.toBeInTheDocument();
  });

  it.each([null, "", "   "])("sans accroche (%j), la promesse est le texte générique et la description reste cachée", (tagline) => {
    h.tagline = tagline;
    open(`/academy/inscription?course=${COURSE}`);
    expect(screen.getByText("Créez votre compte et commencez tout de suite.")).toBeInTheDocument();
    expect(screen.queryByText(/Note interne/)).not.toBeInTheDocument();
  });

  describe("bloc « Au programme »", () => {
    it.each([
      [0, "3 leçons · gratuit"],
      [18, "3 leçons · Durée : 18 min · gratuit"],
      [60, "3 leçons · Durée : 1 h · gratuit"],
      [90, "3 leçons · Durée : 1 h 30 · gratuit"],
    ])("cours publié avec modules : résumé pour %i minutes, sous le formulaire", (duration, summary) => {
      h.duration = duration;
      open(`/academy/inscription?course=${COURSE}`);
      const block = screen.getByRole("region", { name: "Au programme" });
      expect(block).toHaveTextContent("Module 01Vivre la météo intérieure");
      expect(block).toHaveTextContent("Module 02L'animer en atelier");
      expect(block).toHaveTextContent(summary);
      const submit = screen.getByRole("button", { name: "Commencer la formation" });
      expect(submit.compareDocumentPosition(block) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    });

    it("au-delà de 6 modules : les 6 premiers puis « et n autres modules »", () => {
      h.outline = { modules: Array.from({ length: 8 }, (_, i) => ({ title: `Titre ${i + 1}`, position: i })), lessonCount: 20 };
      open(`/academy/inscription?course=${COURSE}`);
      const block = screen.getByRole("region", { name: "Au programme" });
      expect(block).toHaveTextContent("Titre 6");
      expect(block).not.toHaveTextContent("Titre 7");
      expect(block).toHaveTextContent("et 2 autres modules");
    });

    it("absent sans ?course=, et le sommaire n'est pas demandé", () => {
      open();
      expect(screen.queryByRole("region", { name: "Au programme" })).not.toBeInTheDocument();
      expect(h.outlineFor).not.toHaveBeenCalledWith(expect.any(String));
    });

    it("absent pour un cours sans module", () => {
      h.outline = { modules: [], lessonCount: 0 };
      open(`/academy/inscription?course=${COURSE}`);
      expect(screen.queryByRole("region", { name: "Au programme" })).not.toBeInTheDocument();
    });

    it("absent sur l'écran « Bon retour parmi nous »", async () => {
      h.create.mockRejectedValue(new AcademyAccountExistsError());
      h.reset.mockResolvedValue({ success: true });
      start(`/academy/inscription?course=${COURSE}`);
      expect(await screen.findByRole("heading", { name: "Bon retour parmi nous" })).toBeInTheDocument();
      expect(screen.queryByRole("region", { name: "Au programme" })).not.toBeInTheDocument();
    });
  });

  describe("case newsletter", () => {
    const CASE = /Je souhaite recevoir des conseils pour progresser et la newsletter de SuperTilt/;
    const path = `/academy/inscription?course=${COURSE}`;

    it("n'apparaît pas quand le cours n'est relié à aucune liste, et rien n'est transmis", async () => {
      start(path);
      expect(screen.queryByLabelText(CASE)).not.toBeInTheDocument();
      await waitFor(() => expect(screen.getByTestId("destination")).toHaveTextContent(`/lms/${COURSE}/home`));
      expect(h.consent).not.toHaveBeenCalled();
    });

    it("n'apparaît pas sans cours présélectionné", () => {
      h.listId = 103;
      open();
      expect(screen.queryByLabelText(CASE)).not.toBeInTheDocument();
    });

    it("est décochée par défaut : l'inscription aboutit et la réponse transmise est un refus", async () => {
      h.listId = 103;
      start(path);
      expect(screen.getByLabelText(CASE)).not.toBeChecked();
      await waitFor(() => expect(screen.getByTestId("destination")).toHaveTextContent(`/lms/${COURSE}/home`));
      expect(h.consent).toHaveBeenCalledTimes(1);
      expect(h.consent).toHaveBeenCalledWith({ courseId: COURSE, granted: false, origin: "signup_form" });
    });

    it("cochée : le consentement part une seule fois, après l'inscription au cours", async () => {
      h.listId = 103;
      open(path);
      fireEvent.click(screen.getByLabelText(CASE));
      fireEvent.change(screen.getByLabelText("Prénom"), { target: { value: "Marie" } });
      fireEvent.change(screen.getByLabelText("Nom"), { target: { value: "Leurent" } });
      fireEvent.change(screen.getByLabelText("Adresse e-mail"), { target: { value: "marie.leurent@orange.fr" } });
      fireEvent.change(screen.getByLabelText("Mot de passe"), { target: { value: "TestPassword123!" } });
      fireEvent.click(screen.getByRole("button", { name: "Commencer la formation" }));
      await waitFor(() => expect(screen.getByTestId("destination")).toHaveTextContent(`/lms/${COURSE}/home`));
      expect(h.consent).toHaveBeenCalledTimes(1);
      expect(h.consent).toHaveBeenCalledWith({ courseId: COURSE, granted: true, origin: "signup_form" });
      expect(h.enroll.mock.invocationCallOrder[0]).toBeLessThan(h.consent.mock.invocationCallOrder[0]);
    });

    it("personne déjà connectée : inscrite directement, sans case ni transmission", async () => {
      h.listId = 103;
      h.user = { id: "u1" };
      open(path);
      await waitFor(() => expect(screen.getByTestId("destination")).toHaveTextContent(`/lms/${COURSE}/home`));
      expect(h.enroll).toHaveBeenCalledWith([COURSE]);
      expect(h.consent).not.toHaveBeenCalled();
    });
  });
});
