import { useEffect, useState } from "react";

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
    return <CheckCircle2 size={36} style={{ color: "#69C3C4", flexShrink: 0 }} />;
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

function authorName(email: string, firstName?: string | null, lastName?: string | null): string {
  if (firstName && lastName) return `${firstName} ${lastName}`;
  if (firstName) return firstName;
  return email.split("@")[0];
}
function authorInitials(email: string, firstName?: string | null, lastName?: string | null): string {
  if (firstName && lastName) return `${firstName[0]}${lastName[0]}`.toUpperCase();
  if (firstName) return firstName.slice(0, 2).toUpperCase();
  return email.slice(0, 2).toUpperCase();
}

export function communityUrlWithContext(courseId?: string | null, lessonId?: string | null, previewEmail?: string | null): string {
  const params = new URLSearchParams();
  if (courseId) params.set("fromCourse", courseId);
  if (lessonId) params.set("fromLesson", lessonId);
  if (previewEmail) params.set("preview_email", previewEmail);
  const qs = params.toString();
  return `/espace-apprenant/communaute${qs ? `?${qs}` : ""}`;
}

async function resolvePreviewEmail(email: string): Promise<string> {
  if (email) return email;
  const { data: { user } } = await supabase.auth.getUser();
  return user?.email ?? "";
}

export function CommunityCtaButton({ email, courseId, lessonId, isPreview = false }: { email: string; courseId?: string | null; lessonId?: string | null; isPreview?: boolean }) {
  const goToCommunity = async () => {
    const resolvedEmail = await resolvePreviewEmail(email);
    if (resolvedEmail) sessionStorage.setItem("learner_email", resolvedEmail);
    // Always pass preview_email so LearnerPortal loads with the correct learner
    // context regardless of whether the ?preview=admin flag was set in the player URL.
    window.location.href = communityUrlWithContext(courseId, lessonId, resolvedEmail || null);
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
  const goToCommunity = async () => {
    const resolvedEmail = await resolvePreviewEmail(email);
    if (resolvedEmail) sessionStorage.setItem("learner_email", resolvedEmail);
    window.location.href = communityUrlWithContext(courseId, lessonId, resolvedEmail || null);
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
                <button
                  onClick={goToCommunity}
                  className="w-full flex items-start gap-2.5 text-left rounded-lg p-1 -m-1 transition-colors hover:bg-black/[0.03]"
                >
                  <div
                    className="w-7 h-7 rounded-full overflow-hidden flex items-center justify-center text-[10px] font-bold shrink-0"
                    style={{ background: post.author_photo_url ? "transparent" : "var(--st-yellow)", color: "#101820" }}
                  >
                    {post.author_photo_url
                      ? <img src={post.author_photo_url} alt={name} className="w-full h-full object-cover" />
                      : initials}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-semibold truncate" style={{ color: "var(--st-ink)" }}>{name}</p>
                    {post.content && (
                      <p className="text-xs line-clamp-2 mt-0.5" style={{ color: "var(--st-ink-muted)" }}>
                        {post.content}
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
                </button>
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
  useEffect(() => {
    if (activeModuleId) setExpanded((prev) => (prev[activeModuleId] ? prev : { ...prev, [activeModuleId]: true }));
  }, [activeModuleId]);
  const toggleModule = (id: string) => setExpanded((prev) => ({ ...prev, [id]: !prev[id] }));

  const total = modules.reduce((n, m) => n + (lessonCountByModule[m.id] ?? 0), 0);
  const done = modules.reduce((n, m) => n + (lessonsDoneByModule[m.id] ?? 0), 0);
  const next = [...meetings].filter(m => new Date(m.scheduled_at).getTime() >= Date.now())
    .sort((a, b) => new Date(a.scheduled_at).getTime() - new Date(b.scheduled_at).getTime())[0];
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
                  {showProgress && status === "completed" && <span className="academy-module-complete"><CheckCircle2 size={16} /> Module terminé</span>}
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
                      {finished ? <CheckCircle2 size={16} className="academy-check" /> : <Circle size={16} />}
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
  );
}
