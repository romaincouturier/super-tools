import { communityHref } from "@/lib/learnerLinks";
import LessonStatusIcon from "@/components/lms/LessonStatusIcon";
import { upcomingLive } from "@/lib/lmsCourseHome";
import { renderPostContent } from "@/components/learner/community/postContent";
import { authorDisplayName, authorInitialsFromPost } from "@/components/learner/community/authorDisplay";
import { useEffect, useRef, useState } from "react";

import {
  CheckCircle2,
  ChevronRight,
  ChevronDown,
  Calendar,
  Play,
  Video,
  Users,
  Home,
  Circle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { usePracticePosts } from "@/hooks/usePracticeFeed";
import type { CourseLiveMeeting } from "@/hooks/useLmsQueries";
import { supabase } from "@/integrations/supabase/client";

export type ModuleStatus = "completed" | "in_progress" | "not_started";

export function ModuleStatusIcon({ status, num, active = false }: { status: ModuleStatus; num: number; active?: boolean }) {
  if (status === "completed") {
    return <CheckCircle2 size={36} className="academy-check" style={{ flexShrink: 0 }} aria-hidden="true" />;
  }
  const borderColor = active ? "#FFD100" : status === "in_progress" ? "#101820" : "#CCCCCC";
  const bg = "transparent";
  const textColor = active ? "#101820" : status === "in_progress" ? "#101820" : "#AAAAAA";
  return (
    <div
      className="w-9 h-9 rounded-full border-2 flex items-center justify-center shrink-0"
      style={{ borderColor, background: bg }}
    >
      <span style={{ fontSize: 12, fontWeight: 700, color: textColor, lineHeight: 1, letterSpacing: 0 }}>
        M{num}
      </span>
    </div>
  );
}

const authorName = authorDisplayName;
const authorInitials = authorInitialsFromPost;

export function communityUrlWithContext(courseId?: string | null, lessonId?: string | null): string {
  return communityHref({ fromCourse: courseId, fromLesson: lessonId });
}

export function CommunityCtaButton({ email, courseId, lessonId, isPreview = false }: { email: string; courseId?: string | null; lessonId?: string | null; isPreview?: boolean }) {
  const goToCommunity = () => {
    window.location.href = communityUrlWithContext(courseId, lessonId);
  };

  return (
    <Button variant="ghost" onClick={goToCommunity} className="academy-community-link">
      <Users size={16} /> Communauté
    </Button>
  );
}

export function CommunitySidebarPreview({ email, courseId, lessonId, isPreview }: { email: string; courseId?: string | null; lessonId?: string | null; isPreview: boolean }) {
  const postsFilter = courseId ? { courseId } : undefined;
  const { data: posts = [] } = usePracticePosts(email || null, 2, postsFilter);
  const goToCommunity = () => {
    window.location.href = communityUrlWithContext(courseId, lessonId);
  };

  return (
    <div className="p-5 border-b" style={{ borderColor: "rgba(16,24,32,0.08)" }}>
      <div className="flex items-center justify-between mb-3">
        <p className="text-xs font-semibold uppercase tracking-wider" style={{ color: "var(--st-ink-muted)" }}>
          Communauté
        </p>
        <button
          onClick={goToCommunity}
          className="text-[10px] font-semibold uppercase tracking-wider hover:underline"
          style={{ color: "var(--st-ink-muted)" }}
        >
          Voir tout
        </button>
      </div>

      {posts.length === 0 ? (
        <div className="py-2">
          <p className="text-xs" style={{ color: "var(--st-ink-muted)" }}>Aucun post pour l'instant.</p>
          <button
            onClick={goToCommunity}
            className="mt-2 text-xs font-semibold underline"
            style={{ color: "var(--st-ink-muted)", fontFamily: "inherit" }}
          >
            Soyez le premier à publier →
          </button>
        </div>
      ) : (
        <ul className="space-y-3">
          {posts.map((post) => {
            const name = authorName(post.author_email, post.author_first_name, post.author_last_name);
            const initials = authorInitials(post.author_email, post.author_first_name, post.author_last_name);
            return (
              <li key={post.id}>
                <div className="w-full flex items-start gap-2.5 text-left">
                  <div
                    className="w-7 h-7 rounded-full overflow-hidden flex items-center justify-center text-[10px] font-bold shrink-0"
                    style={{ background: post.author_photo_url ? "transparent" : "var(--st-yellow)", color: "#101820" }}
                  >
                    {post.author_photo_url
                      ? <img src={post.author_photo_url} alt={name} className="w-full h-full object-cover" />
                      : initials}
                  </div>
                  <div className="flex-1 min-w-0">
                    <button type="button" onClick={goToCommunity} className="text-xs font-semibold truncate hover:underline" style={{ color: "var(--st-ink)", fontFamily: "inherit" }}>{name}</button>
                    {post.content && (
                      <p className="text-xs line-clamp-2 mt-0.5 break-words" style={{ color: "var(--st-ink-muted)" }}>
                        {renderPostContent(post.content)}
                      </p>
                    )}
                    {!post.content && post.file_url && !post.file_mime?.startsWith("image/") && (
                      <p className="text-xs mt-0.5 italic" style={{ color: "var(--st-ink-muted)" }}>A partagé un fichier</p>
                    )}
                    {post.file_url && post.file_mime?.startsWith("image/") && (
                      <div className="mt-1.5 rounded-md overflow-hidden" style={{ maxWidth: 160 }}>
                        <img
                          src={post.file_url}
                          alt=""
                          loading="lazy"
                          className="w-full h-auto object-cover"
                          style={{ maxHeight: 120, display: "block" }}
                        />
                      </div>
                    )}

                    <div className="flex items-center gap-2 mt-1 text-[10px]" style={{ color: "var(--st-ink-muted)" }}>
                      <span>{post.reaction_count} j'aime</span>
                      <span>·</span>
                      <span>{post.comment_count} comm.</span>
                    </div>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <div className="mt-3">
        <CommunityCtaButton email={email} courseId={courseId} lessonId={lessonId} isPreview={isPreview} />
      </div>
    </div>
  );
}

export interface CourseHomeSidebarProps {
  courseTitle: string;
  courseId: string;
  email: string;
  isPreview: boolean;
  modules: Array<{ id: string; title: string; position: number }>;
  moduleStatuses: Record<string, ModuleStatus>;
  lessonCountByModule: Record<string, number>;
  lessonsDoneByModule: Record<string, number>;
  communityPreviewCount: number;
  meetings: CourseLiveMeeting[];
  showNextLive?: boolean;
  showCommunity?: boolean;
  /** ST-2026-0260 — masque la barre et le compteur de séquences par module. */
  showProgress?: boolean;
  activeView: string;
  onModuleClick: (moduleId: string) => void;
  onViewChange: (view: string) => void;
  // Optional: when provided, the module containing activeLessonId expands with its lessons listed.
  lessonsByModule?: Record<string, Array<{ id: string; title: string }>>;
  activeLessonId?: string | null;
  completedLessonIds?: Set<string>;
  onLessonClick?: (lessonId: string) => void;
}

export default function CourseHomeSidebar({
  courseTitle,
  courseId,
  email,
  isPreview,
  modules,
  moduleStatuses,
  lessonCountByModule,
  lessonsDoneByModule,
  communityPreviewCount,
  meetings,
  showNextLive = true,
  showCommunity = true,
  showProgress = true,
  activeView,
  onModuleClick,
  onViewChange,
  lessonsByModule,
  activeLessonId,
  completedLessonIds,
  onLessonClick,
}: CourseHomeSidebarProps) {
  const activeModuleId = activeLessonId && lessonsByModule
    ? modules.find((m) => (lessonsByModule[m.id] || []).some((l) => l.id === activeLessonId))?.id ?? null
    : null;

  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const listRef = useRef<HTMLDivElement>(null);
  const activeModuleExpanded = activeModuleId ? !!expanded[activeModuleId] : false;
  useEffect(() => {
    if (activeModuleId) setExpanded((prev) => (prev[activeModuleId] ? prev : { ...prev, [activeModuleId]: true }));
  }, [activeModuleId]);
  useEffect(() => {
    const list = listRef.current;
    if (!activeLessonId || !activeModuleExpanded || !list?.closest(".academy-mobile-sidebar")) return;
    const frame = requestAnimationFrame(() => {
      const active = list.querySelector<HTMLElement>('[aria-current="step"]');
      if (!active) return;
      const offset = active.getBoundingClientRect().top - list.getBoundingClientRect().top;
      list.scrollTo({ top: list.scrollTop + offset - (list.clientHeight - active.offsetHeight) / 2, behavior: "instant" });
    });
    return () => cancelAnimationFrame(frame);
  }, [activeLessonId, activeModuleExpanded]);
  const toggleModule = (id: string) => setExpanded((prev) => ({ ...prev, [id]: !prev[id] }));

  const total = modules.reduce((n, m) => n + (lessonCountByModule[m.id] ?? 0), 0);
  const done = modules.reduce((n, m) => n + (lessonsDoneByModule[m.id] ?? 0), 0);
  const next = upcomingLive(meetings, new Date());
  return (
    <div className="academy-path">
      <div className="academy-path-heading">
        <p className="academy-eyebrow">Votre parcours</p>
        <p className="academy-path-title">{courseTitle}</p>
        {showProgress && <>
          <progress className="academy-progress" value={done} max={Math.max(total, 1)} aria-label="Progression des leçons" />
          <p className="academy-meta">{done} sur {total} leçons terminées</p>
        </>}
      </div>
      <div className="academy-path-scroll" ref={listRef}>
      <Button variant="ghost" onClick={() => onViewChange("home")}
        className={cn("academy-home-link", activeView === "home" && !activeLessonId && "academy-home-selected")}>
        <Home size={18} /> Accueil du cours
      </Button>
      <ul className="academy-modules">
        {modules.map((m, idx) => {
          const status = moduleStatuses[m.id] ?? "not_started";
          const moduleLessons = lessonsByModule?.[m.id] ?? [];
          const isOpen = !!expanded[m.id];
          return (
            <li key={m.id}>
              <div className="academy-module-heading">
                <Button variant="ghost" onClick={() => onModuleClick(m.id)} className="academy-module-link">
                  <span className="academy-eyebrow">Module {String(idx + 1).padStart(2, "0")}</span>
                  <span className="academy-module-title">{m.title}</span>
                  {showProgress && status === "completed" && <span className="academy-module-complete"><LessonStatusIcon completed /> Module terminé</span>}
                </Button>
                {moduleLessons.length > 0 && <Button variant="ghost" size="icon" onClick={() => toggleModule(m.id)}
                  aria-expanded={isOpen} aria-label={`${isOpen ? "Replier" : "Déplier"} ${m.title}`}>
                  <ChevronDown size={18} className={cn("transition-transform", isOpen && "rotate-180")} />
                </Button>}
              </div>
              {isOpen && moduleLessons.length > 0 && <ul className="academy-lessons">
                {moduleLessons.map(lesson => {
                  const active = lesson.id === activeLessonId;
                  const finished = completedLessonIds?.has(lesson.id) ?? false;
                  return <li key={lesson.id}>
                    <Button variant="ghost" onClick={() => onLessonClick ? onLessonClick(lesson.id) : onModuleClick(m.id)}
                      className={cn("academy-lesson-link", active && "academy-lesson-active")}
                      aria-current={active ? "step" : undefined}>
                      <LessonStatusIcon completed={finished} />
                      <span>{lesson.title}</span>
                      <span className="sr-only">{finished ? "Terminée" : active ? "En cours" : "À venir"}</span>
                    </Button>
                  </li>;
                })}
              </ul>}
            </li>
          );
        })}
      </ul>
      <div className="academy-path-secondary">
        {showNextLive && meetings.length > 0 && <div className="academy-live-link">
          <p className="academy-eyebrow">Lives et replays</p>
          {next && <p className="academy-meta">Prochain live · {new Date(next.scheduled_at).toLocaleString("fr-FR", {
            day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Paris",
          })}</p>}
          <Button variant="ghost" onClick={() => onViewChange("calendar")}><Calendar size={16} /> Calendrier des lives</Button>
        </div>}
        {showCommunity && <CommunityCtaButton email={email} courseId={courseId} lessonId={activeLessonId} isPreview={isPreview} />}
      </div>
      </div>
    </div>
  );
}
