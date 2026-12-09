import { CheckCircle2, Circle } from "lucide-react";

/**
 * État de complétion, identique partout (sommaire, accueil, pied de leçon) :
 * terminé = coche pleine dans la couleur de succès ; sinon cercle vide, jamais de coche.
 */
export default function LessonStatusIcon({ completed, size = 16 }: { completed: boolean; size?: number }) {
  return completed
    ? <CheckCircle2 size={size} className="academy-check" aria-hidden="true" data-lesson-status="completed" />
    : <Circle size={size} className="academy-uncheck" aria-hidden="true" data-lesson-status="todo" />;
}
