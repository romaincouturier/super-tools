import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { Menu, ArrowLeft, Eye, ImageIcon, Mic, FileText, History, AudioLines, Clock } from "lucide-react";
import { LmsLesson, useCourse, useUpdateCourse } from "@/hooks/useLms";
import { useToast } from "@/hooks/use-toast";
import { useConfirm } from "@/hooks/useConfirm";
import { fetchEmptyLessonsForCourse, deleteLessonsByIds } from "@/services/lms-blocks";
import BulkImageUploadDialog from "./BulkImageUploadDialog";
import BulkAudioUploadDialog from "./BulkAudioUploadDialog";
import CourseAudiosDialog from "./CourseAudiosDialog";
import CourseDurationsDialog from "./CourseDurationsDialog";
import TranscriptImportDialog from "./TranscriptImportDialog";
import LessonVersionsDialog from "./LessonVersionsDialog";

interface Props {
  lesson?: LmsLesson;
  courseId: string;
  titleValue: string;
  onTitleChange: (value: string) => void;
  onMenuToggle: () => void;
  isHome?: boolean;
}

export default function BuilderTopbar({ lesson, courseId, titleValue, onTitleChange, onMenuToggle, isHome = false }: Props) {
  const navigate = useNavigate();
  const { data: course } = useCourse(courseId);
  const updateCourse = useUpdateCourse();
  const { toast } = useToast();
  const { confirm, ConfirmDialog } = useConfirm();
  const qc = useQueryClient();
  const [imageDialogOpen, setImageDialogOpen] = useState(false);
  const [audioDialogOpen, setAudioDialogOpen] = useState(false);
  const [audiosListOpen, setAudiosListOpen] = useState(false);
  const [durationsOpen, setDurationsOpen] = useState(false);
  const [transcriptDialogOpen, setTranscriptDialogOpen] = useState(false);
  const [versionsDialogOpen, setVersionsDialogOpen] = useState(false);

  const status = course?.status ?? "draft";
  const isPublished = status === "published";
  const isArchived = status === "archived";
  const isToReview = status === "to_review";
  const statusLabel = isPublished ? "Publié" : isArchived ? "Archivé" : isToReview ? "À vérifier" : "Brouillon";
  const statusColor = isPublished
    ? { dot: "rgb(16,185,129)", text: "rgb(4,120,87)", border: "rgba(16,185,129,0.35)" }
    : isArchived
      ? { dot: "rgb(249,115,22)", text: "rgb(194,65,12)", border: "rgba(249,115,22,0.35)" }
      : isToReview
        ? { dot: "rgb(245,158,11)", text: "rgb(180,83,9)", border: "rgba(245,158,11,0.35)" }
        : { dot: "var(--st-ink-muted)", text: "var(--st-ink-muted)", border: "rgba(16,24,32,0.15)" };

  const togglePublish = async () => {
    const next = isPublished ? "draft" : "published";

    if (next === "published") {
      try {
        const emptyLessons = await fetchEmptyLessonsForCourse(courseId);
        if (emptyLessons.length > 0) {
          const names = emptyLessons.map((l) => `• ${l.title}`).join("\n");
          const shouldDelete = await confirm({
            title: `${emptyLessons.length} leçon${emptyLessons.length > 1 ? "s" : ""} sans contenu`,
            description: `Les leçons suivantes sont vides :\n${names}\n\nVoulez-vous les supprimer avant de publier ?`,
            confirmText: "Supprimer et publier",
            cancelText: "Publier quand même",
          });
          if (shouldDelete) {
            await deleteLessonsByIds(emptyLessons.map((l) => l.id));
            qc.invalidateQueries({ queryKey: ["lms-lessons"] });
            qc.invalidateQueries({ queryKey: ["lms-course-lessons"] });
          }
        }
      } catch {
        // non-blocking — proceed to publish even if check fails
      }
    }

    try {
      await updateCourse.mutateAsync({ id: courseId, status: next });
      toast({ title: next === "published" ? "Formation publiée" : "Formation repassée en brouillon" });
    } catch (err) {
      toast({
        title: "Action impossible",
        description: err instanceof Error ? err.message : "Erreur inconnue",
        variant: "destructive",
      });
    }
  };


  return (
    <header
      className="sticky top-0 z-30 flex items-center gap-3 px-4 h-16 border-b"
      style={{ background: "var(--st-white)", borderColor: "rgba(16,24,32,0.08)" }}
    >
      {/* Hamburger (mobile) */}
      <button
        onClick={onMenuToggle}
        className="lg:hidden flex items-center justify-center w-8 h-8 rounded-lg transition-colors hover:bg-black/5"
        aria-label="Menu"
      >
        <Menu size={18} style={{ color: "var(--st-ink)" }} />
      </button>

      {/* Back → courses list */}
      <button
        onClick={() => navigate("/lms")}
        className="flex items-center gap-1.5 text-sm font-medium transition-colors hover:opacity-70 shrink-0"
        style={{ color: "var(--st-ink)", fontFamily: "inherit" }}
      >
        <ArrowLeft size={15} />
        <span className="hidden lg:inline">Retour</span>
      </button>

      {/* Divider */}
      <div
        className="hidden lg:block w-px self-stretch my-3 shrink-0"
        style={{ background: "rgba(16,24,32,0.1)" }}
      />

      {/* Title — centred, shared state */}
      <div className="flex-1 flex justify-center min-w-0 px-2">
        <input
          value={titleValue}
          onChange={(e) => onTitleChange(e.target.value)}
          readOnly={isHome}
          className="w-full max-w-md text-center outline-none truncate"
          style={{
            color: "var(--st-ink)",
            fontFamily: "inherit",
            fontSize: "1.25rem",
            fontWeight: 600,
            background: "transparent",
            border: "1px solid transparent",
            borderRadius: 8,
            padding: ".25rem .75rem",
            transition: "background 120ms, border-color 120ms",
          }}
          onMouseEnter={(e) => {
            if (document.activeElement !== e.currentTarget)
              (e.currentTarget as HTMLElement).style.background = "var(--st-ink-06)";
          }}
          onMouseLeave={(e) => {
            if (document.activeElement !== e.currentTarget)
              (e.currentTarget as HTMLElement).style.background = "transparent";
          }}
          onFocus={(e) => {
            (e.currentTarget as HTMLElement).style.background = "var(--st-white)";
            (e.currentTarget as HTMLElement).style.borderColor = "var(--st-ink-08)";
          }}
          onBlur={(e) => {
            (e.currentTarget as HTMLElement).style.background = "transparent";
            (e.currentTarget as HTMLElement).style.borderColor = "transparent";
          }}
          aria-label={isHome ? "Page d'accueil" : "Titre de la leçon"}
        />
      </div>

      {/* Status + actions */}
      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={togglePublish}
          disabled={updateCourse.isPending}
          title={isPublished ? "Repasser en brouillon" : "Publier la formation"}
          className="hidden sm:inline-flex items-center gap-1.5 text-xs font-medium px-3 py-1 rounded-full border transition-all hover:bg-black/5 disabled:opacity-60"
          style={{
            color: statusColor.text,
            borderColor: statusColor.border,
            fontFamily: "inherit",
          }}
        >
          <span className="w-1.5 h-1.5 rounded-full" style={{ background: statusColor.dot }} />
          {statusLabel}
        </button>


        {/* Bulk import buttons */}
        <button
          type="button"
          title="Importer des images dans les leçons"
          onClick={() => setImageDialogOpen(true)}
          className="hidden sm:flex items-center justify-center w-8 h-8 rounded-lg transition-colors hover:bg-black/5"
          style={{ color: "var(--st-ink)" }}
        >
          <ImageIcon size={16} />
        </button>
        <button
          type="button"
          title="Importer des audios dans les leçons"
          onClick={() => setAudioDialogOpen(true)}
          className="hidden sm:flex items-center justify-center w-8 h-8 rounded-lg transition-colors hover:bg-black/5"
          style={{ color: "var(--st-ink)" }}
        >
          <Mic size={16} />
        </button>
        <button
          type="button"
          title="Audios du cours (statuts et transcriptions)"
          onClick={() => setAudiosListOpen(true)}
          className="hidden sm:flex items-center justify-center w-8 h-8 rounded-lg transition-colors hover:bg-black/5"
          style={{ color: "var(--st-ink)" }}
        >
          <AudioLines size={16} />
        </button>
        <button
          type="button"
          title="Relever les durées de toutes les leçons du cours"
          aria-label="Relever les durées de toutes les leçons du cours"
          onClick={() => setDurationsOpen(true)}
          className="hidden sm:flex items-center justify-center w-8 h-8 rounded-lg transition-colors hover:bg-black/5"
          style={{ color: "var(--st-ink)" }}
        >
          <Clock size={16} />
        </button>
        <button
          type="button"
          title="Construire des leçons à partir d'un transcript"
          onClick={() => setTranscriptDialogOpen(true)}
          className="hidden sm:flex items-center justify-center w-8 h-8 rounded-lg transition-colors hover:bg-black/5"
          style={{ color: "var(--st-ink)" }}
        >
          <FileText size={16} />
        </button>
        <button
          type="button"
          title="Historique des versions de la leçon"
          onClick={() => setVersionsDialogOpen(true)}
          disabled={!lesson}
          className="hidden sm:flex items-center justify-center w-8 h-8 rounded-lg transition-colors hover:bg-black/5 disabled:opacity-40"
          style={{ color: "var(--st-ink)" }}
        >
          <History size={16} />
        </button>

        {/* Preview */}
        <a
          href={lesson ? `/lms/${courseId}/player?preview=admin&lesson=${lesson.id}` : `/lms/${courseId}/home?preview=admin`}
          target="_blank"
          rel="noopener noreferrer"
          className="hidden sm:flex items-center gap-1.5 text-sm font-medium px-3 py-1.5 rounded-full border transition-all hover:bg-black/5"
          style={{
            color: "var(--st-ink)",
            borderColor: "rgba(16,24,32,0.2)",
            fontFamily: "inherit",
            textDecoration: "none",
          }}
        >
          <Eye size={14} />
          Aperçu
        </a>


      </div>

      <BulkImageUploadDialog
        open={imageDialogOpen}
        onClose={() => setImageDialogOpen(false)}
        courseId={courseId}
      />
      <BulkAudioUploadDialog
        open={audioDialogOpen}
        onClose={() => setAudioDialogOpen(false)}
        courseId={courseId}
      />
      <CourseDurationsDialog open={durationsOpen} onClose={() => setDurationsOpen(false)} courseId={courseId} />
      <CourseAudiosDialog open={audiosListOpen} onClose={() => setAudiosListOpen(false)} courseId={courseId} />
      <TranscriptImportDialog
        open={transcriptDialogOpen}
        onClose={() => setTranscriptDialogOpen(false)}
        courseId={courseId}
      />
      {lesson && (
        <LessonVersionsDialog
          open={versionsDialogOpen}
          onClose={() => setVersionsDialogOpen(false)}
          lessonId={lesson.id}
        />
      )}
      <ConfirmDialog />
    </header>
  );
}
