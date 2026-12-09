import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import LessonFooter from "./LessonFooter";

afterEach(cleanup);

const base = {
  isFirst: false, isLast: false, completed: false, canComplete: true, pending: false,
  completedCount: 0, totalCount: 47, onPrevious: vi.fn(), onNext: vi.fn(), onCompleteAndNext: vi.fn(),
};

describe("pied de leçon", () => {
  it("valide la leçon par le bouton principal et laisse passer sans valider", () => {
    const onNext = vi.fn();
    const onCompleteAndNext = vi.fn();
    const { container } = render(<LessonFooter {...base} onNext={onNext} onCompleteAndNext={onCompleteAndNext} />);
    fireEvent.click(screen.getByRole("button", { name: "Terminer et continuer" }));
    expect(onCompleteAndNext).toHaveBeenCalledTimes(1);
    expect(onNext).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Passer sans valider" }));
    expect(onNext).toHaveBeenCalledTimes(1);
    // Non validée : aucune coche nulle part.
    expect(container.querySelector('[data-lesson-status="completed"]')).toBeNull();
    expect(screen.getByText("Non terminée")).toBeInTheDocument();
  });

  it("affiche la coche et « Terminée » une fois la leçon validée", () => {
    const { container } = render(<LessonFooter {...base} completed completedCount={1} />);
    expect(container.querySelector('[data-lesson-status="completed"]')).not.toBeNull();
    expect(screen.getByText("Terminée")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Leçon suivante" })).toBeEnabled();
    expect(screen.queryByRole("button", { name: "Passer sans valider" })).toBeNull();
  });

  it("termine la formation sur la dernière leçon et ne valide pas un quiz à la place du quiz", () => {
    render(<LessonFooter {...base} isLast />);
    expect(screen.getByRole("button", { name: "Terminer la formation" })).toBeEnabled();
    cleanup();
    render(<LessonFooter {...base} canComplete={false} />);
    expect(screen.getByRole("button", { name: "Leçon suivante" })).toBeEnabled();
    expect(screen.queryByRole("button", { name: "Terminer et continuer" })).toBeNull();
  });
});
