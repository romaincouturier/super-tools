import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import NewsletterOptInCard from "./NewsletterOptInCard";

const h = vi.hoisted(() => ({ due: true as boolean | undefined, consent: vi.fn(), asked: vi.fn() }));
vi.mock("@/hooks/useAcademyNewsletter", () => ({
  useNewsletterConsent: () => ({ mutate: h.consent }),
  useNewsletterPromptDue: (...args: unknown[]) => { h.asked(...args); return { data: h.due }; },
}));
const CASE = /Je souhaite recevoir des conseils pour progresser et la newsletter de SuperTilt/;
const show = (enabled = true) => render(<NewsletterOptInCard courseId="c1" email="lea@example.com" enabled={enabled} />);

describe("Encart newsletter de l'accueil du cours", () => {
  beforeEach(() => { vi.clearAllMocks(); h.due = true; });

  it("propose la case décochée et ne transmet rien sans action", () => {
    show();
    expect(screen.getByLabelText(CASE)).not.toBeChecked();
    expect(screen.getByRole("button", { name: "Valider" })).toBeDisabled();
    expect(h.consent).not.toHaveBeenCalled();
  });

  it("case cochée puis validée : un seul consentement, et l'encart disparaît", () => {
    show();
    fireEvent.click(screen.getByLabelText(CASE));
    fireEvent.click(screen.getByRole("button", { name: "Valider" }));
    expect(h.consent).toHaveBeenCalledTimes(1);
    expect(h.consent).toHaveBeenCalledWith({ courseId: "c1", granted: true, origin: "course_home" });
    expect(screen.queryByLabelText(CASE)).not.toBeInTheDocument();
  });

  it("fermé : enregistré comme refus, même si la case était cochée", () => {
    show();
    fireEvent.click(screen.getByLabelText(CASE));
    fireEvent.click(screen.getByRole("button", { name: "Fermer" }));
    expect(h.consent).toHaveBeenCalledWith({ courseId: "c1", granted: false, origin: "course_home" });
    expect(screen.queryByLabelText(CASE)).not.toBeInTheDocument();
  });

  it("n'apparaît pas si la personne a déjà répondu ou si le cours n'a pas de liste", () => {
    h.due = false;
    show();
    expect(screen.queryByLabelText(CASE)).not.toBeInTheDocument();
    h.due = true;
    show(false);
    expect(screen.queryByLabelText(CASE)).not.toBeInTheDocument();
  });
});
