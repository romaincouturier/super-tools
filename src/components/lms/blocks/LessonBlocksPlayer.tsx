import type { ReactNode } from "react";
import DOMPurify from "dompurify";
import type {
  LessonBlock,
  TextBlockContent,
  TableBlockContent,
  VideoBlockContent,
  ImageBlockContent,
  GalleryBlockContent,
  FileBlockContent,
  QuizBlockContent,
  AssignmentBlockContent,
  CalloutBlockContent,
  KeyPointsBlockContent,
  ChecklistBlockContent,
  BulletListBlockContent,
  ButtonBlockContent,
  ExerciseBlockContent,
  SelfAssessmentBlockContent,
  WorkDepositBlockContent,
  SectionBlockContent,
  RowBlockContent,
  ContainerBlockContent,
  RevealBlockContent,
  DividerBlockContent,
  SpacerBlockContent,
  ShortcodeBlockContent,
  HtmlEmbedBlockContent,
  TimelineBlockContent,
  FlipCardsBlockContent,
  AccordionBlockContent,
  ImageHotspotBlockContent,
  BeforeAfterBlockContent,
  FillBlanksBlockContent,
  DragWordsBlockContent,
  SummaryBlockContent,
  CtaBlockContent,
  UpcomingSessionsBlockContent,
  CodeBlockContent,
} from "@/types/lms-blocks";
import { buildBlockTree, splitRowColumns, type BlockTreeNode } from "@/services/lms-blocks";
import { HelpCircle, ClipboardList, Upload } from "lucide-react";
import TextBlockViewer from "./viewers/TextBlockViewer";
import TableBlockViewer from "./viewers/TableBlockViewer";
import VideoBlockViewer from "./viewers/VideoBlockViewer";
import ImageBlockViewer from "./viewers/ImageBlockViewer";
import GalleryBlockViewer from "./viewers/GalleryBlockViewer";
import FileBlockViewer from "./viewers/FileBlockViewer";
import CalloutBlockViewer from "./viewers/CalloutBlockViewer";
import KeyPointsBlockViewer from "./viewers/KeyPointsBlockViewer";
import ChecklistBlockViewer from "./viewers/ChecklistBlockViewer";
import BulletListBlockViewer from "./viewers/BulletListBlockViewer";
import ButtonBlockViewer from "./viewers/ButtonBlockViewer";
import ExerciseBlockViewer from "./viewers/ExerciseBlockViewer";
import SelfAssessmentBlockViewer from "./viewers/SelfAssessmentBlockViewer";
import ActionBlockShell from "./viewers/ActionBlockShell";
import SectionBlockViewer from "./viewers/SectionBlockViewer";
import RowBlockViewer from "./viewers/RowBlockViewer";
import ContainerBlockViewer from "./viewers/ContainerBlockViewer";
import RevealBlockViewer from "./viewers/RevealBlockViewer";
import DividerBlockViewer from "./viewers/DividerBlockViewer";
import SpacerBlockViewer from "./viewers/SpacerBlockViewer";
import ShortcodeBlockViewer from "./viewers/ShortcodeBlockViewer";
import HtmlEmbedBlockViewer from "./viewers/HtmlEmbedBlockViewer";
import TimelineBlockViewer from "./viewers/TimelineBlockViewer";
import FlipCardsBlockViewer from "./viewers/FlipCardsBlockViewer";
import AccordionBlockViewer from "./viewers/AccordionBlockViewer";
import ImageHotspotBlockViewer from "./viewers/ImageHotspotBlockViewer";
import BeforeAfterBlockViewer from "./viewers/BeforeAfterBlockViewer";
import FillBlanksBlockViewer from "./viewers/FillBlanksBlockViewer";
import DragWordsBlockViewer from "./viewers/DragWordsBlockViewer";
import SummaryBlockViewer from "./viewers/SummaryBlockViewer";
import CtaBlockViewer from "./viewers/CtaBlockViewer";
import UpcomingSessionsBlockViewer from "./viewers/UpcomingSessionsBlockViewer";
import CodeBlockViewer from "./viewers/CodeBlockViewer";

interface Props {
  blocks: LessonBlock[];
  learnerDesign?: boolean;
  /** Renderer injected by the page so the QuizPlayer keeps its external context. */
  renderQuiz?: (quizId: string, lessonId: string) => ReactNode;
  /** Renderer injected by the page so the AssignmentSubmitter keeps its context. */
  renderAssignment?: (lessonId: string) => ReactNode;
  /** Renderer for work_deposit blocks — needs the learner context (email, course id, etc.). */
  renderWorkDeposit?: (lessonId: string, config: WorkDepositBlockContent) => ReactNode;
  /** Learner context propagated to embedded shortcode forms (besoins / évaluation). */
  learnerEmail?: string;
  /** Fallback LearnDash course id used by shortcode blocks when none is set on the block. */
  shortcodeCourseId?: string | null;
}

/**
 * Renders the visible blocks of a lesson as a nested tree (ST-2026-0060).
 * Hidden blocks and their entire subtree are skipped. Quiz and assignment
 * blocks are deferred to the parent page via render props so they receive
 * the learner email and completion callbacks.
 */
export default function LessonBlocksPlayer({ blocks, learnerDesign = false, renderQuiz, renderAssignment, renderWorkDeposit, learnerEmail, shortcodeCourseId }: Props) {
  const tree = buildBlockTree(blocks).filter((n) => !n.block.hidden);
  if (tree.length === 0) return null;
  return (
    <div className="lms-lesson-content space-y-6">
      {tree.map((node) => (
        <NodeRenderer
          key={node.block.id}
          node={node}
          learnerDesign={learnerDesign}
          renderQuiz={renderQuiz}
          renderAssignment={renderAssignment}
          renderWorkDeposit={renderWorkDeposit}
          learnerEmail={learnerEmail}
          shortcodeCourseId={shortcodeCourseId}
        />
      ))}
    </div>
  );
}

interface RenderProps {
  node: BlockTreeNode;
  learnerDesign?: boolean;
  renderQuiz?: (quizId: string, lessonId: string) => ReactNode;
  renderAssignment?: (lessonId: string) => ReactNode;
  renderWorkDeposit?: (lessonId: string, config: WorkDepositBlockContent) => ReactNode;
  learnerEmail?: string;
  shortcodeCourseId?: string | null;
}

function NodeRenderer(props: RenderProps) {
  if (!props.learnerDesign) return <NodeContent {...props} />;
  return <div data-lms-block={props.node.block.type}><NodeContent {...props} /></div>;
}

function NodeContent({ node, learnerDesign, renderQuiz, renderAssignment, renderWorkDeposit, learnerEmail, shortcodeCourseId }: RenderProps) {
  const { block, children } = node;
  const visibleChildren = children
    .filter((c) => !c.block.hidden)
    .map((c) => (
      <NodeRenderer
        key={c.block.id}
        node={c}
        learnerDesign={learnerDesign}
        renderQuiz={renderQuiz}
        renderAssignment={renderAssignment}
        renderWorkDeposit={renderWorkDeposit}
        learnerEmail={learnerEmail}
        shortcodeCourseId={shortcodeCourseId}
      />
    ));

  switch (block.type) {
    case "text":
      return <TextBlockViewer content={block.content as TextBlockContent} />;
    case "table":
      return <TableBlockViewer content={block.content as TableBlockContent} />;
    case "video":
      return <VideoBlockViewer content={block.content as VideoBlockContent} learnerDesign={learnerDesign} />;
    case "image":
      return <ImageBlockViewer content={block.content as ImageBlockContent} />;
    case "gallery":
      return <GalleryBlockViewer content={block.content as GalleryBlockContent} />;
    case "file":
      return <FileBlockViewer content={block.content as FileBlockContent} />;
    case "quiz": {
      const c = block.content as QuizBlockContent;
      if (!c.quiz_id || !renderQuiz) return null;
      return (
        <ActionBlockShell icon={HelpCircle} label="Quiz">
          {renderQuiz(c.quiz_id, block.lesson_id)}
        </ActionBlockShell>
      );
    }
    case "assignment": {
      const c = block.content as AssignmentBlockContent;
      return (
        <ActionBlockShell icon={ClipboardList} label="Devoir">
          <div className="space-y-4">
            {c.instructions_html && (
              <div
                className="prose prose-sm max-w-none break-words"
                dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(c.instructions_html) }}
              />
            )}
            {renderAssignment?.(block.lesson_id)}
          </div>
        </ActionBlockShell>
      );
    }
    case "callout":
      return <CalloutBlockViewer content={block.content as CalloutBlockContent} />;
    case "key_points":
      return <KeyPointsBlockViewer content={block.content as KeyPointsBlockContent} />;
    case "checklist":
      return <ChecklistBlockViewer content={block.content as ChecklistBlockContent} />;
    case "bullet_list":
      return <BulletListBlockViewer content={block.content as BulletListBlockContent} />;
    case "button":
      return <ButtonBlockViewer content={block.content as ButtonBlockContent} />;
    case "exercise": {
      const c = block.content as ExerciseBlockContent;
      const deposit = c.work_deposit_enabled && c.work_deposit && renderWorkDeposit
        ? renderWorkDeposit(block.lesson_id, c.work_deposit)
        : null;
      if (learnerDesign && deposit) {
        return (
          <div className="academy-exercise-group">
            <ExerciseBlockViewer content={c} learnerDesign />
            <div className="academy-exercise-deposit">{deposit}</div>
          </div>
        );
      }
      return (
        <>
          <ExerciseBlockViewer content={c} learnerDesign={learnerDesign} />
          {deposit}
        </>
      );
    }
    case "self_assessment":
      return <SelfAssessmentBlockViewer content={block.content as SelfAssessmentBlockContent} />;
    case "work_deposit": {
      const c = block.content as WorkDepositBlockContent;
      if (!renderWorkDeposit) return null;
      return (
        <ActionBlockShell icon={Upload} label="Dépôt de travail">
          {renderWorkDeposit(block.lesson_id, c)}
        </ActionBlockShell>
      );
    }
    case "section":
      return (
        <SectionBlockViewer content={block.content as SectionBlockContent}>
          {visibleChildren}
        </SectionBlockViewer>
      );
    case "row": {
      const content = block.content as RowBlockContent;
      // Columns are computed on the full child list (hidden included) so a
      // hidden block never shifts its siblings into another column.
      const columns = splitRowColumns(content, children, (c) => c.block.id).map((colNodes) =>
        colNodes
          .filter((c) => !c.block.hidden)
          .map((c) => (
            <NodeRenderer
              key={c.block.id}
              node={c}
              learnerDesign={learnerDesign}
              renderQuiz={renderQuiz}
              renderAssignment={renderAssignment}
              renderWorkDeposit={renderWorkDeposit}
              learnerEmail={learnerEmail}
              shortcodeCourseId={shortcodeCourseId}
            />
          )),
      );
      return <RowBlockViewer content={content} columns={columns} />;
    }
    case "container":
      return (
        <ContainerBlockViewer content={block.content as ContainerBlockContent}>
          {visibleChildren}
        </ContainerBlockViewer>
      );
    case "reveal": {
      const revealItems = children
        .filter((c) => !c.block.hidden)
        .map((c) => ({
          id: c.block.id,
          type: c.block.type,
          element: (
            <NodeRenderer
              node={c}
              learnerDesign={learnerDesign}
              renderQuiz={renderQuiz}
              renderAssignment={renderAssignment}
              renderWorkDeposit={renderWorkDeposit}
              learnerEmail={learnerEmail}
              shortcodeCourseId={shortcodeCourseId}
            />
          ),
        }));
      return <RevealBlockViewer content={block.content as RevealBlockContent} items={revealItems} />;
    }
    case "divider":
      return <DividerBlockViewer content={block.content as DividerBlockContent} />;
    case "spacer":
      return <SpacerBlockViewer content={block.content as SpacerBlockContent} />;
    case "shortcode":
      return (
        <ShortcodeBlockViewer
          content={block.content as ShortcodeBlockContent}
          learnerEmail={learnerEmail}
          fallbackCourseId={shortcodeCourseId}
        />
      );
    case "html_embed":
      return <HtmlEmbedBlockViewer content={block.content as HtmlEmbedBlockContent} />;
    case "timeline":
      return <TimelineBlockViewer content={block.content as TimelineBlockContent} />;
    case "flip_cards":
      return <FlipCardsBlockViewer content={block.content as FlipCardsBlockContent} />;
    case "accordion":
      return <AccordionBlockViewer content={block.content as AccordionBlockContent} />;
    case "image_hotspot":
      return <ImageHotspotBlockViewer content={block.content as ImageHotspotBlockContent} />;
    case "before_after":
      return <BeforeAfterBlockViewer content={block.content as BeforeAfterBlockContent} />;
    case "fill_blanks":
      return <FillBlanksBlockViewer content={block.content as FillBlanksBlockContent} />;
    case "drag_words":
      return <DragWordsBlockViewer content={block.content as DragWordsBlockContent} />;
    case "summary":
      return <SummaryBlockViewer content={block.content as SummaryBlockContent} />;
    case "cta":
      return <CtaBlockViewer content={block.content as CtaBlockContent} />;
    case "upcoming_sessions":
      return <UpcomingSessionsBlockViewer content={block.content as UpcomingSessionsBlockContent} />;
    case "code":
      return <CodeBlockViewer content={block.content as CodeBlockContent} />;
    default:
      return null;
  }
}
