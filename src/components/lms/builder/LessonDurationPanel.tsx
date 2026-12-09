import { useEffect, useMemo, useState } from "react";
import { Clock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { toastError } from "@/lib/toastError";
import { computeLessonEstimate, LESSON_KIND_LABELS, type EstimateBlock } from "@/lib/lmsLessonEstimate";
import { useCollectLessonDurations, useSaveLessonMinutes } from "@/hooks/useLessonDurations";
import type { LmsLesson } from "@/hooks/useLms";

export const UNRELIABLE_READING_MESSAGE =
  "YouTube a renvoyé la même durée pour toutes les vidéos : le relevé n'est pas fiable, rien n'a été enregistré. Réessayez dans quelques minutes.";

export function missingVideoNote(count: number): string {
  return count > 1
    ? `${count} vidéos sans durée connue : forfait de 5 min par vidéo.`
    : "1 vidéo sans durée connue : forfait de 5 min.";
}

export default function LessonDurationPanel({ lesson, blocks }: { lesson: LmsLesson; blocks: EstimateBlock[] }) {
  const { toast } = useToast();
  const { run, running } = useCollectLessonDurations();
  const saveMinutes = useSaveLessonMinutes();
  const manual = lesson.duration_is_manual === true;
  const estimate = useMemo(() => computeLessonEstimate(blocks, lesson.video_durations ?? {}), [blocks, lesson.video_durations]);
  const [manualValue, setManualValue] = useState("");

  useEffect(() => { setManualValue(manual ? String(lesson.estimated_minutes ?? "") : ""); }, [manual, lesson.estimated_minutes, lesson.id]);

  const outdated = !manual && !!lesson.duration_computed_at
    && (estimate.minutes !== lesson.estimated_minutes || estimate.kind !== lesson.computed_kind);

  const collect = async () => {
    try {
      const { rows, unreliable } = await run({ lessonId: lesson.id });
      if (unreliable) { toast({ title: "Relevé non enregistré", description: UNRELIABLE_READING_MESSAGE, variant: "destructive" }); return; }
      const row = rows[0];
      if (row) toast({
        title: `Durée enregistrée : ${row.minutes} min`,
        description: row.missingVideoCount > 0 ? missingVideoNote(row.missingVideoCount) : row.manual ? "Durée saisie à la main conservée." : undefined,
      });
    } catch (error) { toastError(toast, error); }
  };

  const saveManual = async () => {
    const minutes = Math.round(Number(manualValue));
    if (!(minutes > 0)) { toast({ title: "Indiquez une durée en minutes", variant: "destructive" }); return; }
    try {
      await saveMinutes.mutateAsync({ lessonId: lesson.id, minutes, manual: true });
      toast({ title: `Durée saisie à la main : ${minutes} min` });
    } catch (error) { toastError(toast, error); }
  };

  const backToComputed = async () => {
    try {
      await saveMinutes.mutateAsync({ lessonId: lesson.id, minutes: estimate.minutes, manual: false });
      toast({ title: `Retour au calcul : ${estimate.minutes} min` });
    } catch (error) { toastError(toast, error); }
  };

  return (
    <section
      data-testid="lesson-duration-panel"
      aria-label="Durée de la leçon"
      className="flex flex-col gap-2 rounded-xl px-4 py-3 text-sm"
      style={{ background: "var(--st-surface)", color: "var(--st-ink)" }}
    >
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <Clock size={14} aria-hidden="true" />
        <span data-testid="lesson-duration-computed">
          <strong>{LESSON_KIND_LABELS[estimate.kind]} · {estimate.minutes} min</strong> (calcul)
        </span>
        <span data-testid="lesson-duration-shown" style={{ color: "var(--st-ink-muted)" }}>
          Affiché aux apprenants : {lesson.estimated_minutes ?? 5} min{manual ? " (saisie à la main)" : ""}
        </span>
        <Button type="button" size="sm" variant="outline" className="ml-auto" onClick={collect} disabled={running}>
          {running ? "Relevé en cours…" : "Relever les durées"}
        </Button>
      </div>
      {estimate.unknownVideoCount > 0 && (
        <p data-testid="lesson-duration-missing" className="text-xs" style={{ color: "var(--st-ink-muted)" }}>
          {missingVideoNote(estimate.unknownVideoCount)} Cliquez sur « Relever les durées » pour lire la durée réelle.
        </p>
      )}
      {outdated && (
        <p className="text-xs" style={{ color: "var(--st-ink-muted)" }}>
          Le contenu a changé depuis le dernier relevé : cliquez sur « Relever les durées » pour mettre à jour.
        </p>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <label htmlFor={`manual-duration-${lesson.id}`} className="text-xs" style={{ color: "var(--st-ink-muted)" }}>
          Durée saisie à la main (min)
        </label>
        <Input
          id={`manual-duration-${lesson.id}`}
          type="number" min={1} inputMode="numeric"
          value={manualValue}
          onChange={(e) => setManualValue(e.target.value)}
          className="h-8 w-20"
        />
        <Button type="button" size="sm" variant="ghost" onClick={saveManual} disabled={saveMinutes.isPending || !manualValue}>
          Enregistrer
        </Button>
        {manual && (
          <Button type="button" size="sm" variant="ghost" onClick={backToComputed} disabled={saveMinutes.isPending}>
            Revenir au calcul
          </Button>
        )}
      </div>
    </section>
  );
}
