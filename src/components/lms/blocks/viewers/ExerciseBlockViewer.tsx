import { useState, type ReactNode } from "react";
import AcademyIllustration from "@/components/lms/AcademyIllustration";
import { academyIllustrations } from "@/lib/academyIllustrations";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { ChevronDown, ChevronRight, Download, FileSpreadsheet, FileText, Pencil } from "lucide-react";
import { cn } from "@/lib/utils";
import { sanitizeLmsHtml } from "@/lib/sanitizeLmsHtml";
import type { ExerciseBlockContent } from "@/types/lms-blocks";
import ActionBlockShell from "./ActionBlockShell";
import { ImageWithLightbox } from "./ImageLightbox";
import LessonVideoPlayer from "./LessonVideoPlayer";
import HtmlEmbedBlockViewer from "./HtmlEmbedBlockViewer";

interface Props {
  content: ExerciseBlockContent;
  learnerDesign?: boolean;
}

function LearnerShell({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="academy-exercise">
      <div className="academy-exercise-head">
        <div className="min-w-0">
          <p className="academy-eyebrow">Exercice</p>
          <h3 className="academy-exercise-title">{title}</h3>
        </div>
        <AcademyIllustration src={academyIllustrations.action[0]} className="academy-exercise-picto" />
      </div>
      <div className="academy-exercise-body">{children}</div>
    </section>
  );
}

export default function ExerciseBlockViewer({ content, learnerDesign = false }: Props) {
  const [revealed, setRevealed] = useState(false);
  const [checked, setChecked] = useState<Record<string, boolean>>({});

  const imageUrls = content.image_urls?.length
    ? content.image_urls
    : content.image_url
      ? [content.image_url]
      : [];

  if (!content.prompt_html && !content.answer_html && !content.checklist_items?.length && !content.video_url && !imageUrls.length && !content.pdf_url && !content.interactive_html?.trim()) return null;

  const checklistItems = (content.checklist_items || []).filter((i) => i.label.trim());

  const toggle = (id: string) =>
    setChecked((prev) => ({ ...prev, [id]: !prev[id] }));

  const videoUrl = content.video_url;

  const body = (
    <>
      {imageUrls.length === 1 && (
        <div className="mb-3">
          <ImageWithLightbox
            src={imageUrls[0]}
            alt="Image de consigne"
            imgStyle={{ maxHeight: 480 }}
          />
        </div>
      )}
      {imageUrls.length > 1 && (
        <div className={`grid gap-2 mb-3 ${imageUrls.length === 2 ? "grid-cols-2" : "grid-cols-2 sm:grid-cols-3"}`}>
          {imageUrls.map((url, i) => (
            <ImageWithLightbox
              key={i}
              src={url}
              alt={`Image de consigne ${i + 1}`}
              imgStyle={{ maxHeight: 280 }}
            />
          ))}
        </div>
      )}
      {content.pdf_url && (() => {
        const ext = (content.file_name || content.pdf_url).split(".").pop()?.toLowerCase() ?? "";
        const isSpreadsheet = ["xls", "xlsx", "csv"].includes(ext);
        const Icon = isSpreadsheet ? FileSpreadsheet : FileText;
        return (
          <a
            href={content.pdf_url}
            target="_blank"
            rel="noopener noreferrer"
            download={content.file_name || undefined}
            className="flex items-center gap-3 rounded-lg border px-3 py-2.5 bg-muted/40 hover:bg-muted/70 transition-colors mb-3 no-underline"
          >
            <Icon size={16} className="shrink-0 text-muted-foreground" />
            <span className="flex-1 min-w-0 truncate text-sm font-medium">
              {content.file_name || "Télécharger la consigne en PDF"}
            </span>
            <Download size={16} className="shrink-0 text-muted-foreground" />
          </a>
        );
      })()}
      {videoUrl && (
        <div className="mb-3">
          <LessonVideoPlayer url={videoUrl} radius={8} />
        </div>
      )}
      {content.prompt_html && (
        <div
          className="prose prose-base sm:prose-lg max-w-none break-words [&_iframe]:max-w-full"
          dangerouslySetInnerHTML={{ __html: sanitizeLmsHtml(content.prompt_html) }}
        />
      )}

      {content.interactive_html?.trim() && (
        <div className="mt-3">
          <HtmlEmbedBlockViewer content={{ html: content.interactive_html }} />
        </div>
      )}

      {checklistItems.length > 0 && (
        <div className={learnerDesign ? "academy-exercise-steps" : "mt-3 rounded-lg border bg-card px-4 py-3"}>
          {content.checklist_title && (
            <p className={learnerDesign ? "academy-exercise-instruction" : "font-semibold mb-2 break-words"}>{content.checklist_title}</p>
          )}
          <ul className="space-y-2">
            {checklistItems.map((item, index) => {
              const itemId = item.id || `item-${index}`;
              return (
                <li key={itemId} className={cn("flex items-start gap-2", learnerDesign && "academy-check-row")}>
                  <Checkbox
                    id={`ex-check-${itemId}`}
                    checked={!!checked[itemId]}
                    onCheckedChange={() => toggle(itemId)}
                    className={learnerDesign ? "academy-checkbox" : "mt-0.5 shrink-0"}
                  />
                  <label
                    htmlFor={`ex-check-${itemId}`}
                    className={cn(
                      "cursor-pointer flex-1 min-w-0 break-words",
                      checked[itemId] && (learnerDesign ? "academy-check-done" : "line-through text-muted-foreground"),
                    )}
                  >
                    {item.label}
                  </label>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {(content.answer_html || content.answer_video_url || content.answer_image_urls?.length) && (
        <div className={learnerDesign ? "academy-exercise-answer" : "border-t pt-3 mt-3"}>
          <Button
            variant={learnerDesign ? "secondary" : "ghost"}
            size="sm"
            className={learnerDesign ? "academy-secondary" : undefined}
            onClick={() => setRevealed((v) => !v)}
            aria-expanded={revealed}
          >
            {revealed ? <ChevronDown className="h-4 w-4 mr-1" /> : <ChevronRight className="h-4 w-4 mr-1" />}
            {learnerDesign ? (revealed ? "Masquer la proposition" : "Voir la proposition") : (revealed ? "Masquer le corrigé" : "Voir le corrigé")}
          </Button>
          {revealed && (
            <div className="mt-2 space-y-3">
              {content.answer_video_url && (
                <LessonVideoPlayer url={content.answer_video_url} radius={8} />
              )}
              {content.answer_image_urls && content.answer_image_urls.length === 1 && (
                <ImageWithLightbox src={content.answer_image_urls[0]} alt="Image du corrigé" imgStyle={{ maxHeight: 480 }} />
              )}
              {content.answer_image_urls && content.answer_image_urls.length > 1 && (
                <div className={`grid gap-2 ${content.answer_image_urls.length === 2 ? "grid-cols-2" : "grid-cols-2 sm:grid-cols-3"}`}>
                  {content.answer_image_urls.map((url, i) => (
                    <ImageWithLightbox key={i} src={url} alt={`Image du corrigé ${i + 1}`} imgStyle={{ maxHeight: 280 }} />
                  ))}
                </div>
              )}
              {content.answer_html && (
                <div
                  className="prose prose-base sm:prose-lg max-w-none break-words [&_iframe]:max-w-full"
                  dangerouslySetInnerHTML={{ __html: sanitizeLmsHtml(content.answer_html) }}
                />
              )}
            </div>
          )}
        </div>
      )}
    </>
  );

  return learnerDesign
    ? <LearnerShell title={content.title || "Exercice"}>{body}</LearnerShell>
    : <ActionBlockShell icon={Pencil} label={content.title || "Exercice"}>{body}</ActionBlockShell>;
}
