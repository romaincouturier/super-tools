import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { toastError } from "@/lib/toastError";
import { LESSON_KIND_LABELS } from "@/lib/lmsLessonEstimate";
import { useCollectLessonDurations, type DurationReadingResult } from "@/hooks/useLessonDurations";
import { UNRELIABLE_READING_MESSAGE } from "./LessonDurationPanel";

function formatTotal(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return h ? `${h} h ${String(m).padStart(2, "0")}` : `${m} min`;
}

export default function CourseDurationsDialog({ open, onClose, courseId }: { open: boolean; onClose: () => void; courseId: string }) {
  const { toast } = useToast();
  const { run, running, progress } = useCollectLessonDurations();
  const [result, setResult] = useState<DurationReadingResult | null>(null);

  const collect = async () => {
    setResult(null);
    try { setResult(await run({ courseId })); } catch (error) { toastError(toast, error); }
  };

  const rows = result?.rows ?? [];
  const missing = rows.reduce((n, r) => n + r.missingVideoCount, 0);

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o && !running) { setResult(null); onClose(); } }}>
      <DialogContent className="w-full max-w-2xl max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Durée des leçons</DialogTitle>
          <DialogDescription>
            Lit la durée des vidéos de toutes les leçons du cours depuis votre navigateur, puis enregistre la durée et le type
            de chaque leçon. Les contenus ne sont pas modifiés et les durées saisies à la main sont conservées.
          </DialogDescription>
        </DialogHeader>

        <div className="flex items-center gap-3">
          <Button type="button" onClick={collect} disabled={running}>
            {running ? "Relevé en cours…" : "Relever les durées"}
          </Button>
          {running && progress && (
            <span role="status" className="text-sm text-muted-foreground">
              {progress.total ? `Vidéo ${progress.done} sur ${progress.total}` : "Lecture des leçons…"}
            </span>
          )}
        </div>

        {result?.unreliable && <p role="alert" className="text-sm text-destructive">{UNRELIABLE_READING_MESSAGE}</p>}

        {result && !result.unreliable && (
          <div className="space-y-3" data-testid="course-durations-result">
            <p className="text-sm">
              {rows.length} leçon{rows.length > 1 ? "s" : ""} mise{rows.length > 1 ? "s" : ""} à jour, {formatTotal(rows.reduce((n, r) => n + r.minutes, 0))} au total.
              {missing > 0 && ` ${missing} vidéo${missing > 1 ? "s" : ""} sans durée lisible : forfait de 5 min par vidéo.`}
            </p>
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-muted-foreground">
                  <th className="py-1 font-medium">Leçon</th>
                  <th className="py-1 font-medium">Type</th>
                  <th className="py-1 font-medium">Durée</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id} className="border-t">
                    <td className="py-1 pr-3">{r.title}</td>
                    <td className="py-1 pr-3">{LESSON_KIND_LABELS[r.kind]}</td>
                    <td className="py-1 whitespace-nowrap">
                      {r.minutes} min
                      {r.manual && <span className="text-muted-foreground"> (saisie à la main, calcul : {r.computedMinutes} min)</span>}
                      {r.missingVideoCount > 0 && <span className="text-muted-foreground"> · {r.missingVideoCount} vidéo{r.missingVideoCount > 1 ? "s" : ""} au forfait</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
