import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ANNOUNCED_DURATION_ERROR, ANNOUNCED_DURATION_MAX, parseAnnouncedDuration } from "@/lib/lmsCourseMeta";

type Props = { value: string; onChange: (value: string) => void; disabled?: boolean };

export default function CourseDurationField({ value, onChange, disabled }: Props) {
  const invalid = parseAnnouncedDuration(value) === null;
  return (
    <div>
      <Label htmlFor="course-announced-duration">Durée annoncée (minutes)</Label>
      <Input
        id="course-announced-duration"
        type="number"
        inputMode="numeric"
        min={0}
        max={ANNOUNCED_DURATION_MAX}
        step={1}
        className="max-w-[10rem]"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        disabled={disabled}
        aria-invalid={invalid}
        aria-describedby="course-announced-duration-help"
      />
      <p id="course-announced-duration-help" className="mt-1 text-xs text-muted-foreground">
        Durée affichée aux apprenant·es (page d'inscription, catalogue, e-mails). Laisser 0 pour ne rien afficher.
      </p>
      {invalid && <p role="alert" className="mt-1 text-xs text-destructive">{ANNOUNCED_DURATION_ERROR}</p>}
    </div>
  );
}
