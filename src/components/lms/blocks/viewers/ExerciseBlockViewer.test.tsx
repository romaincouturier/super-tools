import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ExerciseBlockContent } from "@/types/lms-blocks";
import ExerciseBlockViewer from "./ExerciseBlockViewer";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("Exercice avec anciennes étapes sans identifiant", () => {
  it("conserve des cases indépendantes et aucune clé React dupliquée", () => {
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
    const content = {
      title: "Exercice : les connecteurs",
      prompt_html: "<p></p>",
      answer_html: "",
      checklist_title: "Voici les étapes :",
      checklist_items: [
        { label: "1. Choisissez 2 pictogrammes" },
        { label: "2. Testez différentes manières de les relier" },
      ],
    } as ExerciseBlockContent;

    render(<ExerciseBlockViewer content={content} />);
    const first = screen.getByRole("checkbox", { name: "1. Choisissez 2 pictogrammes" });
    const second = screen.getByRole("checkbox", { name: "2. Testez différentes manières de les relier" });
    fireEvent.click(first);

    expect(first).toBeChecked();
    expect(second).not.toBeChecked();
    expect(consoleError).not.toHaveBeenCalled();
  });
});

describe("Exercice dans l'espace apprenant", () => {
  it("affiche un panneau unique et « Voir la proposition » qui déplie le corrigé", () => {
    const content = {
      title: "Exercice : les connecteurs",
      prompt_html: "",
      answer_html: "<p>Une proposition de corrigé</p>",
      checklist_title: "Voici les étapes :",
      checklist_items: [{ label: "Relier deux pictogrammes" }],
    } as ExerciseBlockContent;
    render(<ExerciseBlockViewer content={content} learnerDesign />);
    expect(screen.getByText("Exercice")).toBeInTheDocument();
    const checkbox = screen.getByRole("checkbox", { name: "Relier deux pictogrammes" });
    fireEvent.click(checkbox);
    expect(checkbox).toBeChecked();
    expect(screen.queryByText("Une proposition de corrigé")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Voir la proposition" }));
    expect(screen.getByText("Une proposition de corrigé")).toBeInTheDocument();
  });
});
