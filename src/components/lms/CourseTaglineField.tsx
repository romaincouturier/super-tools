import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { PUBLIC_TAGLINE_MAX } from "@/lib/lmsCourseMeta";

type Props = { value: string; onChange: (value: string) => void; disabled?: boolean };

export default function CourseTaglineField({ value, onChange, disabled }: Props) {
  return (
    <div>
      <Label htmlFor="course-public-tagline">Accroche publique</Label>
      <Textarea
        id="course-public-tagline"
        value={value}
        onChange={(e) => onChange(e.target.value.slice(0, PUBLIC_TAGLINE_MAX))}
        rows={3}
        maxLength={PUBLIC_TAGLINE_MAX}
        disabled={disabled}
        aria-describedby="course-public-tagline-help"
      />
      <div className="mt-1 flex items-start justify-between gap-3 text-xs text-muted-foreground">
        <p id="course-public-tagline-help">Affichée aux apprenant·es sur la page d'inscription et dans le catalogue de l'Academy.</p>
        <span className="shrink-0 tabular-nums" aria-live="polite">{value.length}/{PUBLIC_TAGLINE_MAX}</span>
      </div>
    </div>
  );
}
