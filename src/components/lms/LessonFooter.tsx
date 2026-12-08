import type { ReactNode } from "react";
import { academyCharte } from "@/lib/academyCharte";
import { Button } from "@/components/ui/button";

export default function LessonFooter({ current, total, onPrevious, onNext, children }: {
  current: number; total: number; onPrevious: () => void; onNext: () => void; children: ReactNode;
}) {
  return (
    <footer className="academy-lesson-footer">
      <div className="academy-footer-status">
        <p className="academy-meta">Leçon {current} sur {total}</p>
        {children}
      </div>
      <div className="academy-footer-nav">
        {current > 1 ? (
          <Button variant="ghost" className="academy-secondary" onClick={onPrevious}>
            <img src={academyCharte.fleche} alt="" width={26} height={18} className="academy-charte-arrow-back" />
            Leçon précédente
          </Button>
        ) : <span />}
        <Button className="academy-primary" onClick={onNext} disabled={current >= total}>Leçon suivante <img src={academyCharte.fleche} alt="" width={26} height={18} className="academy-charte-arrow" /></Button>
      </div>
    </footer>
  );
}
