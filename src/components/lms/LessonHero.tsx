import { academyIllustration, lessonIllustrationTheme, showLessonIntro } from "@/lib/academyIllustrations";
import AcademyIllustration from "./AcademyIllustration";
import { lessonKindLabel } from "@/lib/lmsLessonEstimate";

const labels: Record<string, string> = {
  text: "Lecture", video: "Vidéo", quiz: "Quiz", assignment: "Exercice",
  image: "Illustration", file: "Document", exercise: "Exercice", work_deposit: "Mise en pratique",
};

export default function LessonHero({ id, title, description, type, kind, minutes, moduleNumber, lessonNumber, moduleLessonCount }: {
  id: string; title: string; description?: string | null; type: string; kind?: string | null; minutes?: number; moduleNumber: number; lessonNumber: number; moduleLessonCount?: number;
}) {
  const first = lessonNumber === 1;
  const theme = lessonIllustrationTheme(title, type, first);
  const intro = description?.trim();
  return (
    <header className="academy-lesson-heading">
      <p className="academy-eyebrow">Module {moduleNumber} · Leçon {lessonNumber}{moduleLessonCount ? ` sur ${moduleLessonCount}` : ""}</p>
      <h1 className="academy-title">{title}</h1>
      <p className="academy-meta">{lessonKindLabel(kind, labels[type] ?? "Leçon")}{minutes && minutes > 0 ? ` · ${minutes} min` : ""}</p>
      {intro && showLessonIntro(title, first) && (
        <div className="academy-intro">
          <p className="academy-intro-description">{intro}</p>
          <AcademyIllustration key={id} src={academyIllustration(theme, id)} />
        </div>
      )}
    </header>
  );
}