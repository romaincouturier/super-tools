import { academyCharte } from "@/lib/academyCharte";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import LessonStatusIcon from "./LessonStatusIcon";

/** Libellé de l'action principale : valider en avançant tant que la leçon n'est pas terminée. */
export function lessonFooterPrimaryLabel(state: { completed: boolean; canComplete: boolean; isLast: boolean }): string {
  if (!state.completed && state.canComplete) return state.isLast ? "Terminer la formation" : "Terminer et continuer";
  return "Leçon suivante";
}

export default function LessonFooter({
  isFirst, isLast, completed, canComplete, pending, completedCount, totalCount,
  onPrevious, onNext, onCompleteAndNext,
}: {
  isFirst: boolean;
  isLast: boolean;
  completed: boolean;
  /** Faux pour une leçon quiz, validée par le quiz lui-même. */
  canComplete: boolean;
  pending: boolean;
  completedCount: number;
  totalCount: number;
  onPrevious: () => void;
  onNext: () => void;
  onCompleteAndNext: () => void;
}) {
  const completes = !completed && canComplete;
  return (
    <footer className="academy-lesson-footer">
      <div className="academy-footer-status">
        <span className={completed ? "academy-completed" : "academy-not-completed"}>
          <LessonStatusIcon completed={completed} />
          {completed ? "Terminée" : "Non terminée"}
        </span>
        <div className="academy-footer-progress">
          <progress className="academy-progress" value={completedCount} max={Math.max(totalCount, 1)} aria-label="Progression dans la formation" />
          <p className="academy-meta">{completedCount} sur {totalCount} leçons terminées</p>
        </div>
      </div>
      <div className="academy-footer-nav">
        {!isFirst ? (
          <Button variant="ghost" className="academy-secondary" onClick={onPrevious}>
            <img src={academyCharte.fleche} alt="" width={26} height={18} className="academy-charte-arrow-back" />
            Leçon précédente
          </Button>
        ) : <span />}
        <div className="academy-footer-next">
          <Button className="academy-primary" onClick={completes ? onCompleteAndNext : onNext} disabled={pending || (!completes && isLast)}>
            {pending && <Spinner className="mr-2" />}
            {lessonFooterPrimaryLabel({ completed, canComplete, isLast })}
            <img src={academyCharte.fleche} alt="" width={26} height={18} className="academy-charte-arrow" />
          </Button>
          {completes && !isLast && (
            <Button variant="link" className="academy-skip-link" onClick={onNext}>Passer sans valider</Button>
          )}
        </div>
      </div>
    </footer>
  );
}
