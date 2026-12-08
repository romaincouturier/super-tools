import { academyCharte } from "@/lib/academyCharte";
import AcademyIllustration from "./AcademyIllustration";
import { academyIllustration } from "@/lib/academyIllustrations";

export default function LessonMilestone({ kind, moduleTitle }: { kind: "module" | "course"; moduleTitle: string }) {
  const course = kind === "course";
  return (
    <section className={`academy-milestone${course ? " academy-milestone-course" : ""}`} aria-live="polite">
      {course && <img src={academyCharte.soleil} alt="" width={320} height={320} loading="lazy" className="academy-milestone-sun" />}
      <div className="academy-milestone-body">
        <div className="min-w-0">
          <p className="academy-eyebrow">{course ? "Parcours terminé" : "Module terminé"}</p>
          <h2>{course ? "Félicitations, vous avez terminé la formation" : `Bravo, « ${moduleTitle} » est terminé`}</h2>
        </div>
        <AcademyIllustration src={academyIllustration("felicitations", moduleTitle)} />
      </div>
    </section>
  );
}
