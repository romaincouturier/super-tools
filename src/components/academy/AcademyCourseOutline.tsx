import { formatAnnouncedDuration } from "@/lib/lmsCourseMeta";
import type { AcademyCourseOutline as Outline } from "@/services/academyCourseOutline";

export const OUTLINE_MAX_MODULES = 6;

/** « 12 leçons · Durée : 10 min · gratuit » ; la durée est omise si elle est absente ou nulle. */
export function outlineSummary(lessonCount: number, durationMinutes: number | null | undefined): string {
  return [
    `${lessonCount} leçon${lessonCount > 1 ? "s" : ""}`,
    formatAnnouncedDuration(durationMinutes) ? `Durée : ${formatAnnouncedDuration(durationMinutes)}` : null,
    "gratuit",
  ].filter(Boolean).join(" · ");
}

export default function AcademyCourseOutline({ outline, durationMinutes }: { outline: Outline; durationMinutes?: number | null }) {
  if (outline.modules.length === 0) return null;
  const shown = outline.modules.slice(0, OUTLINE_MAX_MODULES);
  const hidden = outline.modules.length - shown.length;
  return (
    <section className="academy-signup-panel" aria-labelledby="academy-outline-title">
      <h2 id="academy-outline-title">Au programme</h2>
      <ol className="academy-signup-outline">
        {shown.map((module, index) => (
          <li key={`${module.position}-${module.title}`}>
            <p className="academy-eyebrow">Module {String(index + 1).padStart(2, "0")}</p>
            <p className="academy-signup-outline-title">{module.title}</p>
          </li>
        ))}
      </ol>
      {hidden > 0 && <p className="academy-signup-outline-more">et {hidden} autre{hidden > 1 ? "s" : ""} module{hidden > 1 ? "s" : ""}</p>}
      <p className="academy-meta academy-signup-outline-summary">{outlineSummary(outline.lessonCount, durationMinutes)}</p>
    </section>
  );
}
