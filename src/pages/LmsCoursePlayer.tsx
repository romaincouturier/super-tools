import { lmsCourseHref, readStaffPreview } from "@/lib/learnerLinks";
import { rememberLastLesson } from "@/lib/lmsCourseHome";
import DOMPurify from "dompurify";
import { normalizeEmail } from "@/lib/stringUtils";
import { useState, useMemo, useEffect, useRef, useCallback } from "react";
import { Link, useParams, useSearchParams, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  useCourse, useCourseModules, useCourseLessons, useModuleLessons,
  useLearnerProgress, useMarkLessonComplete,
  useSubmitAssignment, useLearnerSubmissions, uploadAssignmentFile,
  useLearnerBadges, useTrackPageView,
  useCourseForums, useForumPosts,
  useCourseLiveMeetings,
  LmsLesson, LmsModule,
} from "@/hooks/useLms";
import QuizPlayer from "@/components/lms/QuizPlayer";
import LessonComments from "@/components/lms/LessonComments";
import LessonBlocksPlayer from "@/components/lms/blocks/LessonBlocksPlayer";
import CourseHomeSidebar, { CommunityCtaButton, type ModuleStatus } from "@/components/lms/CourseHomeSidebar";
import LessonHero from "@/components/lms/LessonHero";
import LessonFooter from "@/components/lms/LessonFooter";
import LessonMilestone from "@/components/lms/LessonMilestone";
import LmsCourseLayout from "@/components/lms/LmsCourseLayout";
import { shouldShowProgress } from "@/lib/lmsCourseHome";
import { useLessonBlocks } from "@/hooks/useLmsBlocks";
import { useMyDeposits } from "@/hooks/useLmsWorkDeposit";
import type { ExerciseBlockContent, WorkDepositBlockContent } from "@/types/lms-blocks";
import {
  BookOpen, CheckCircle2, ChevronRight, ChevronLeft, ChevronDown,
  Clock, Paperclip, Download, Menu, Bell, MessageSquare, Sparkles, Home,
  User, HelpCircle, LogOut, Upload,
} from "lucide-react";
import SupertiltLogo from "@/components/SupertiltLogo";
import { useToast } from "@/hooks/use-toast";
import { toastError } from "@/lib/toastError";
import WorkDepositSection from "@/components/lms/WorkDepositSection";
import type { WorkDepositConfig } from "@/types/lms-work-deposit";
import { useConfirm } from "@/hooks/useConfirm";
import { supabase } from "@/integrations/supabase/client";
import CourseLoadState from "@/components/lms/CourseLoadState";
import { useLearnerIdentity } from "@/hooks/useLearnerIdentity";
import { useCourseAccess } from "@/hooks/useCourseAccess";

export default function LmsCoursePlayer() {
  const { courseId } = useParams<{ courseId: string }>();
  const [searchParams] = useSearchParams();
  const urlEmail = normalizeEmail(searchParams.get("email")) ?? "";
  // La session prime sur ?email= : un apprenant connecté ne peut plus lire ni
  // écrire la progression d'un tiers en changeant le paramètre (lot 1).
  const { email: learnerEmail, sessionEmail, resolved: identityResolved, isStaff } = useLearnerIdentity(urlEmail);
  // La prévisualisation est réservée à l'équipe : un apprenant n'y arrive jamais.
  const isPreview = isStaff && searchParams.get("preview") === "admin";
  // En aperçu, l'équipe lit et répond dans la discussion sous son propre nom.
  const commentsEmail = isPreview ? sessionEmail : learnerEmail;
  const initialLessonId = searchParams.get("lesson");

  const { data: course, isLoading: courseLoading, error: courseError, refetch: refetchCourse } = useCourse(courseId);
  const { denied: accessDenied } = useCourseAccess(courseId, identityResolved && !!sessionEmail);
  const { data: modules = [] } = useCourseModules(courseId);
  const { data: allLessons = [] } = useCourseLessons(courseId);
  const { data: progress = [] } = useLearnerProgress(courseId, learnerEmail || undefined);
  const { data: badges = [] } = useLearnerBadges(learnerEmail || undefined);
  const { data: liveData } = useCourseLiveMeetings(courseId);
  const markComplete = useMarkLessonComplete();
  const trackView = useTrackPageView();
  const { toast } = useToast();

  // Les blocs "questionnaire" (évaluation / besoins) attendent l'identifiant
  // numérique du cours côté boutique, pas l'UUID du cours LMS.
  const [shortcodeCourseId, setShortcodeCourseId] = useState<string | null>(null);
  useEffect(() => {
    if (!courseId || !learnerEmail) {
      setShortcodeCourseId(null);
      return;
    }
    let cancelled = false;
    (async () => {
      const { data } = await (supabase as any).rpc("learner_evaluation_course_id", {
        p_email: learnerEmail,
        p_lms_course_id: courseId,
      });
      if (!cancelled) setShortcodeCourseId(data != null ? String(data) : null);
    })();
    return () => {
      cancelled = true;
    };
  }, [courseId, learnerEmail]);

  const nextLiveAt = useMemo(() => {
    const now = Date.now();
    const upcoming = (liveData?.meetings ?? [])
      .filter((m) => new Date(m.scheduled_at).getTime() >= now)
      .sort((a, b) => new Date(a.scheduled_at).getTime() - new Date(b.scheduled_at).getTime());
    return upcoming[0]?.scheduled_at ?? null;
  }, [liveData]);

  const livesCalendarHref = useMemo(() => {
    return lmsCourseHref(courseId ?? "", "home", { view: "calendar" });
  }, [courseId, learnerEmail, isPreview]);

  const [selectedLessonId, setSelectedLessonId] = useState<string | null>(null);
  const mainRef = useRef<HTMLElement>(null);
  const navigate = useNavigate();


  const { data: lessonBlocks = [] } = useLessonBlocks(selectedLessonId);
  const { data: myDeposits = [], isLoading: myDepositLoading } = useMyDeposits(
    selectedLessonId || undefined,
    learnerEmail || undefined,
  );

  // Group lessons by module
  const lessonsByModule = useMemo(() => {
    const map: Record<string, LmsLesson[]> = {};
    for (const m of modules) {
      map[m.id] = allLessons.filter((l) => l.module_id === m.id).sort((a, b) => a.position - b.position);
    }
    return map;
  }, [modules, allLessons]);

  // Flat ordered list of lessons — special sections excluded from progression
  const orderedLessons = useMemo(() => {
    return modules
      .filter((m) => !m.is_special_section)
      .flatMap((m) => lessonsByModule[m.id] || []);
  }, [modules, lessonsByModule]);

  // Auto-select lesson: prefer ?lesson= param, else first lesson
  useEffect(() => {
    if (!selectedLessonId && orderedLessons.length > 0) {
      const target = initialLessonId && orderedLessons.find((l) => l.id === initialLessonId);
      setSelectedLessonId(target ? target.id : orderedLessons[0].id);
    }
  }, [orderedLessons, selectedLessonId]);

  // Track page view when lesson changes
  useEffect(() => {
    if (selectedLessonId && courseId && (learnerEmail || isPreview)) {
      trackView.mutate({ courseId, lessonId: selectedLessonId, learnerEmail: learnerEmail || "admin-preview" });
    }
    // Mémorise la dernière leçon consultée pour le bouton « Reprendre » de l'accueil.
    if (selectedLessonId && courseId && !isPreview) rememberLastLesson(courseId, selectedLessonId);
  }, [selectedLessonId, courseId]);

  // Scroll to top of lesson content when navigating (defer to next frame so
  // the new lesson content has mounted before we reset scroll positions).
  useEffect(() => {
    if (!selectedLessonId) return;
    const raf = requestAnimationFrame(() => {
      window.scrollTo({ top: 0, behavior: "auto" });
      if (mainRef.current) mainRef.current.scrollTop = 0;
      document.scrollingElement?.scrollTo({ top: 0 });
    });
    return () => cancelAnimationFrame(raf);
  }, [selectedLessonId]);

  // Intercept clicks on internal lesson links inside lesson HTML.
  // Internal links generated by the link picker look like:
  //   /lms/{courseId}/player?lesson={lessonId}
  // For learners we must preserve the ?email= param (lost otherwise) and,
  // for same-course links, swap the lesson in place instead of full reload.
  useEffect(() => {
    const root = mainRef.current;
    if (!root) return;
    const handler = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      const anchor = target?.closest?.("a") as HTMLAnchorElement | null;
      if (!anchor) return;
      const rawHref = anchor.getAttribute("href");
      if (!rawHref) return;
      // Normalize: accept both relative (/lms/...) and absolute URLs pointing
      // to the same app (e.g. https://super-tools.lovable.app/lms/...).
      let pathAndQuery = rawHref;
      try {
        const u = new URL(rawHref, window.location.origin);
        // Only intercept same-origin links OR links to the published LMS host
        const sameApp =
          u.origin === window.location.origin ||
          /(^|\.)lovable\.(app|dev)$/.test(u.hostname) ||
          /(^|\.)super-tools\./.test(u.hostname);
        if (!sameApp) return;
        pathAndQuery = u.pathname + u.search;
      } catch {
        return;
      }
      const playerMatch = pathAndQuery.match(/^\/lms\/([^/?#]+)\/player(?:\?(.*))?$/);
      const builderMatch = pathAndQuery.match(/^\/lms\/([^/?#]+)\/lesson\/([^/?#]+)\/builder/);
      let targetCourseId: string | null = null;
      let targetLessonId: string | null = null;
      if (playerMatch) {
        targetCourseId = playerMatch[1];
        const qp = new URLSearchParams(playerMatch[2] || "");
        targetLessonId = qp.get("lesson");
      } else if (builderMatch) {
        targetCourseId = builderMatch[1];
        targetLessonId = builderMatch[2];
      } else {
        return;
      }
      e.preventDefault();
      if (targetCourseId === courseId && targetLessonId) {
        // Same course: swap lesson without reload, preserve current URL/query state
        setSelectedLessonId(targetLessonId);
        const qp = new URLSearchParams(window.location.search);
        qp.set("lesson", targetLessonId);
        navigate(`/lms/${courseId}/player?${qp.toString()}`, { replace: false });
      } else if (targetCourseId) {
        // Cross-course: preserve email / preview flags
        navigate(lmsCourseHref(targetCourseId, "player", { lessonId: targetLessonId }));
      }
    };
    root.addEventListener("click", handler);
    return () => root.removeEventListener("click", handler);
  }, [courseId, learnerEmail, isPreview, navigate]);

  // Internal links from the picker are stored bare (/lms/{courseId}/player?lesson=...)
  // without learner identity. The click handler above re-injects ?email= for same-tab
  // left-clicks, but native resolution (new tab, middle-click, copied URL) would hit the
  // bare URL and land on the "Accès non autorisé" page. Rewrite the anchors after each
  // render so the href itself always carries the current email/preview context.
  useEffect(() => {
    const root = mainRef.current;
    if (!root) return;
    // Seule l'équipe en prévisualisation a besoin de reporter son contexte.
    const staff = readStaffPreview(window.location.search, isStaff);
    if (!staff.email && !staff.preview) return;
    root.querySelectorAll<HTMLAnchorElement>("a[href]").forEach((a) => {
      const raw = a.getAttribute("href");
      if (!raw) return;
      let u: URL;
      try {
        u = new URL(raw, window.location.origin);
      } catch {
        return;
      }
      const sameApp =
        u.origin === window.location.origin ||
        /(^|\.)lovable\.(app|dev)$/.test(u.hostname) ||
        /(^|\.)super-tools\./.test(u.hostname);
      if (!sameApp) return;
      if (!/^\/lms\/[^/?#]+\/player$/.test(u.pathname)) return;
      if (staff.email && !u.searchParams.get("email")) u.searchParams.set("email", staff.email);
      if (staff.preview && u.searchParams.get("preview") !== "admin") u.searchParams.set("preview", "admin");
      a.setAttribute("href", `${u.pathname}?${u.searchParams.toString()}`);
    });
  }, [selectedLessonId, lessonBlocks, isStaff, isPreview]);


  const selectedLesson = orderedLessons.find((l) => l.id === selectedLessonId);
  const currentIndex = orderedLessons.findIndex((l) => l.id === selectedLessonId);

  const completedIds = new Set(progress.filter((p) => p.status === "completed").map((p) => p.lesson_id));
  const completedRegularCount = orderedLessons.filter((l) => completedIds.has(l.id)).length;
  const completionPct = orderedLessons.length > 0
    ? Math.round((completedRegularCount / orderedLessons.length) * 100)
    : 0;

  // Shared home-sidebar data

  const sidebarModules = useMemo(
    () => modules.filter((m) => !m.is_special_section).map((m) => ({ id: m.id, title: m.title, position: m.position })),
    [modules],
  );
  const lessonCountByModule = useMemo(() => {
    const out: Record<string, number> = {};
    for (const m of modules) out[m.id] = (lessonsByModule[m.id] || []).length;
    return out;
  }, [modules, lessonsByModule]);
  const lessonsDoneByModule = useMemo(() => {
    const out: Record<string, number> = {};
    for (const m of modules) {
      const lessons = lessonsByModule[m.id] || [];
      out[m.id] = lessons.filter((l) => completedIds.has(l.id)).length;
    }
    return out;
  }, [modules, lessonsByModule, completedIds]);
  // ST-2026-0260 — même règle que sur l'accueil, pour ne pas afficher un
  // compteur ici quand l'accueil n'en montre pas.
  const showSidebarProgress = shouldShowProgress(
    course?.home_config,
    sidebarModules.reduce((n, m) => n + (lessonCountByModule[m.id] ?? 0), 0),
  );
  const moduleStatuses = useMemo<Record<string, ModuleStatus>>(() => {
    const out: Record<string, ModuleStatus> = {};
    for (const m of modules) {
      const total = lessonCountByModule[m.id] ?? 0;
      const done = lessonsDoneByModule[m.id] ?? 0;
      out[m.id] = total > 0 && done === total ? "completed" : done > 0 ? "in_progress" : "not_started";
    }
    return out;
  }, [modules, lessonCountByModule, lessonsDoneByModule]);
  const handleSidebarModuleClick = useCallback((moduleId: string) => {
    const first = (lessonsByModule[moduleId] || [])[0];
    if (first) setSelectedLessonId(first.id);
  }, [lessonsByModule]);
  const handleSidebarViewChange = useCallback((view: string) => {
    navigate(lmsCourseHref(courseId ?? "", "home", { view }));
  }, [courseId, learnerEmail, isPreview, navigate]);


  // Check if a module is unlocked (all lessons of prerequisite module completed)
  const isModuleUnlocked = (mod: LmsModule) => {
    if (!mod.is_prerequisite_gated || !mod.prerequisite_module_id) return true;
    const prereqLessons = lessonsByModule[mod.prerequisite_module_id] || [];
    return prereqLessons.every((l) => completedIds.has(l.id));
  };

  // Does the current lesson require a submitted deposit before completion?
  const requiresDeposit = useMemo(() => {
    return lessonBlocks.some((b) => {
      if (b.hidden) return false;
      if (b.type === "work_deposit") {
        return (b.content as WorkDepositBlockContent).require_deposit_to_complete !== false;
      }
      if (b.type === "exercise") {
        const c = b.content as ExerciseBlockContent;
        return !!(c.work_deposit_enabled && c.work_deposit && c.work_deposit.require_deposit_to_complete !== false);
      }
      return false;
    });
  }, [lessonBlocks]);

  const handleMarkComplete = async (): Promise<boolean> => {
    if (!selectedLesson || !courseId || !learnerEmail) return false;
    if (requiresDeposit && !myDepositLoading && myDeposits.length === 0) {
      toast({
        title: "Déposez d'abord votre travail",
        description: "Cette leçon ne peut être marquée comme terminée qu'après le dépôt de votre travail.",
      });
      return false;
    }
    try {
      await markComplete.mutateAsync({
        course_id: courseId,
        lesson_id: selectedLesson.id,
        learner_email: learnerEmail,
      });
      return true;
    } catch (err) {
      toast({
        title: "Progression non enregistrée",
        description: err instanceof Error ? err.message : "Réessayez dans un instant.",
        variant: "destructive",
      });
      return false;
    }
  };

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: "auto" });
    if (mainRef.current) mainRef.current.scrollTop = 0;
  };

  const goNext = () => {
    if (currentIndex < orderedLessons.length - 1) {
      setSelectedLessonId(orderedLessons[currentIndex + 1].id);
      scrollToTop();
    }
  };

  // « Terminer et continuer » : on n'avance que si la validation a réussi.
  const completeAndNext = async () => {
    if (await handleMarkComplete()) goNext();
  };

  // Un dépôt de travail fait pendant la leçon la valide (une seule fois).
  const depositCountRef = useRef<{ lessonId: string; count: number } | null>(null);
  useEffect(() => {
    if (!selectedLessonId || myDepositLoading) return;
    const previous = depositCountRef.current;
    depositCountRef.current = { lessonId: selectedLessonId, count: myDeposits.length };
    if (!previous || previous.lessonId !== selectedLessonId) return;
    if (myDeposits.length > previous.count && !completedIds.has(selectedLessonId) && courseId && learnerEmail && !isPreview) {
      markComplete.mutate({ course_id: courseId, lesson_id: selectedLessonId, learner_email: learnerEmail });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [myDeposits.length, myDepositLoading, selectedLessonId]);

  const goPrev = () => {
    if (currentIndex > 0) {
      setSelectedLessonId(orderedLessons[currentIndex - 1].id);
      scrollToTop();
    }
  };

  if (accessDenied) {
    return <CourseLoadState isLoading={false} notEnrolled onRetry={() => refetchCourse()} />;
  }

  if (!course || !identityResolved) {
    return (
      <CourseLoadState
        isLoading={courseLoading || !identityResolved}
        error={courseError}
        notFound={!courseLoading && !courseError && course === null}
        onRetry={() => refetchCourse()}
      />
    );
  }

  if (course.status !== "published" && !isPreview) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Card className="max-w-md w-full">
          <CardContent className="py-8 text-center space-y-4">
            <BookOpen className="w-12 h-12 mx-auto text-muted-foreground" />
            <h2 className="text-xl font-bold">Cours pas encore publié</h2>
            <p className="text-muted-foreground">Ce cours n'est pas encore disponible. Veuillez réessayer plus tard.</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (!learnerEmail && !isPreview) {
    // L'identité vient de la session, plus d'une adresse saisie à la main :
    // on invite à se connecter au lieu de promettre une progression qui ne
    // serait rattachée à personne (PR7).
    const next = `${window.location.pathname}${window.location.search}`;
    return (
      <div className="min-h-screen flex items-center justify-center bg-background p-4">
        <Card className="max-w-md w-full">
          <CardContent className="py-8 text-center space-y-4">
            <BookOpen className="w-12 h-12 mx-auto text-primary" />
            <h2 className="text-xl font-bold">{course.title}</h2>
            <p className="text-muted-foreground">
              Connectez-vous pour suivre cette formation et retrouver votre progression.
            </p>
            <Button asChild className="w-full">
              <Link to={`/connexion?next=${encodeURIComponent(next)}`}>Me connecter</Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <LmsCourseLayout
      courseTitle={course.title}
      learnerEmail={learnerEmail}
      isPreview={isPreview}
      mainRef={mainRef}
      scrollable
      progressLabel={showSidebarProgress ? `${completedRegularCount}/${orderedLessons.length}` : undefined}
      previewBanner={isPreview && (
        <div className="bg-amber-500 text-white text-center text-sm py-1 font-medium">
          🔍 Mode prévisualisation admin — les progressions ne sont pas enregistrées
        </div>
      )}
      sidebar={(closeSidebar) => courseId ? (
        <CourseHomeSidebar
          courseTitle={course.title}
          courseId={courseId}
          email={learnerEmail}
          isPreview={isPreview}
          modules={sidebarModules}
          moduleStatuses={moduleStatuses}
          lessonCountByModule={lessonCountByModule}
          lessonsDoneByModule={lessonsDoneByModule}
          communityPreviewCount={course.community_preview_count ?? 2}
          meetings={liveData?.meetings ?? []}
          showNextLive={course.home_config?.show_next_live !== false}
          showCommunity={course.home_config?.show_community !== false}
          showProgress={showSidebarProgress}
          activeView="home"
          onModuleClick={(id) => { handleSidebarModuleClick(id); closeSidebar(); }}
          onViewChange={(v) => { handleSidebarViewChange(v); closeSidebar(); }}
          lessonsByModule={lessonsByModule}
          activeLessonId={selectedLessonId}
          completedLessonIds={completedIds}
          onLessonClick={(id) => { setSelectedLessonId(id); closeSidebar(); }}
        />
      ) : null}
    >
          {selectedLesson ? (
            <div className="academy-content academy-player">
              <div className="flex flex-col gap-6 items-stretch">

                {/* ── Center column ──────────────────────────────────────── */}
                <div className="space-y-4 w-full">

              {/* ── Card 1 : titre + contenu pédagogique ─────────────────── */}
              <div className="academy-lesson-body">
                <LessonHero id={selectedLesson.id} title={selectedLesson.title} description={selectedLesson.description} type={selectedLesson.lesson_type} kind={selectedLesson.computed_kind}
                  minutes={selectedLesson.estimated_minutes}
                  moduleNumber={sidebarModules.findIndex(m => m.id === selectedLesson.module_id) + 1}
                  lessonNumber={(lessonsByModule[selectedLesson.module_id] ?? []).findIndex(l => l.id === selectedLesson.id) + 1}
                  moduleLessonCount={(lessonsByModule[selectedLesson.module_id] ?? []).length} />
                <LessonContent
                  lessonId={selectedLesson.id}
                  courseId={courseId}
                  shortcodeCourseId={shortcodeCourseId}
                  learnerEmail={learnerEmail}
                  renderQuiz={(quizId) => (
                    <QuizPlayer quizId={quizId} learnerEmail={learnerEmail} onComplete={handleMarkComplete} />
                  )}
                  renderAssignment={(lessonId) => (
                    <AssignmentSubmitter lessonId={lessonId} learnerEmail={learnerEmail} />
                  )}
                  renderWorkDeposit={(lessonId, config) => courseId ? (
                    <WorkDepositSection
                      lessonId={lessonId}
                      courseId={courseId}
                      moduleId={selectedLesson.module_id}
                      learnerEmail={learnerEmail}
                      rawConfig={config as unknown as WorkDepositConfig}
                      lessonTitle={selectedLesson.title}
                    />
                  ) : null}
                  legacy={
                    <>
                      {selectedLesson.lesson_type === "text" && selectedLesson.content_html && (
                        <div
                          className="academy-legacy-content prose prose-sm max-w-none prose-img:max-w-full prose-img:h-auto prose-img:rounded-lg"
                          dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(selectedLesson.content_html) }}
                        />
                      )}
                      {selectedLesson.lesson_type === "video" && selectedLesson.video_url && (
                        <div className="aspect-video rounded-lg overflow-hidden bg-muted">
                          {selectedLesson.video_url.includes("youtube") || selectedLesson.video_url.includes("youtu.be") ? (
                            <iframe
                              src={selectedLesson.video_url.replace("watch?v=", "embed/").replace("youtu.be/", "youtube.com/embed/")}
                              className="w-full h-full"
                              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                              allowFullScreen
                            />
                          ) : selectedLesson.video_url.includes("vimeo") ? (
                            <iframe
                              src={selectedLesson.video_url.replace("vimeo.com/", "player.vimeo.com/video/")}
                              className="w-full h-full"
                              allow="autoplay; fullscreen"
                              allowFullScreen
                            />
                          ) : (
                            <video src={selectedLesson.video_url} controls className="w-full h-full" />
                          )}
                        </div>
                      )}
                      {selectedLesson.lesson_type === "quiz" && selectedLesson.quiz_id && (
                        <QuizPlayer
                          quizId={selectedLesson.quiz_id}
                          learnerEmail={learnerEmail}
                          onComplete={handleMarkComplete}
                        />
                      )}
                      {selectedLesson.lesson_type === "assignment" && (
                        <div className="space-y-4">
                          {selectedLesson.content_html && (
                            <div
                              className="academy-legacy-content prose prose-sm max-w-none"
                              dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(selectedLesson.content_html) }}
                            />
                          )}
                          <AssignmentSubmitter lessonId={selectedLesson.id} learnerEmail={learnerEmail} />
                        </div>
                      )}
                      {selectedLesson.lesson_type === "image" && (
                        <div className="space-y-4">
                          {selectedLesson.image_url && (
                            <div className="rounded-lg overflow-hidden bg-muted border w-full">
                              <img
                                src={selectedLesson.image_url}
                                alt={selectedLesson.title}
                                className="w-full h-auto object-contain max-h-[70vh]"
                              />
                            </div>
                          )}
                          {selectedLesson.content_html && (
                            <div
                              className="academy-legacy-content prose prose-sm max-w-none prose-img:max-w-full prose-img:h-auto prose-img:rounded-lg"
                              dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(selectedLesson.content_html) }}
                            />
                          )}
                        </div>
                      )}
                      {selectedLesson.lesson_type === "file" && (
                        <div className="space-y-4">
                          {selectedLesson.file_url && (
                            <div className="flex items-center gap-3 p-4 bg-muted rounded-lg border">
                              <Paperclip className="w-5 h-5 text-muted-foreground shrink-0" />
                              <div className="flex-1 min-w-0">
                                <p className="font-medium truncate">{selectedLesson.file_name || "Fichier"}</p>
                                {selectedLesson.file_size && (
                                  <p className="text-sm text-muted-foreground">
                                    {selectedLesson.file_size < 1024 * 1024
                                      ? `${(selectedLesson.file_size / 1024).toFixed(1)} Ko`
                                      : `${(selectedLesson.file_size / (1024 * 1024)).toFixed(1)} Mo`}
                                  </p>
                                )}
                              </div>
                              <Button asChild>
                                <a href={selectedLesson.file_url} target="_blank" rel="noopener noreferrer" download>
                                  <Download className="w-4 h-4 mr-2" /> Télécharger
                                </a>
                              </Button>
                            </div>
                          )}
                          {selectedLesson.content_html && (
                            <div
                              className="academy-legacy-content prose prose-sm max-w-none prose-img:max-w-full prose-img:h-auto prose-img:rounded-lg"
                              dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(selectedLesson.content_html) }}
                            />
                          )}
                        </div>
                      )}
                    </>
                  }
                />
              </div>

              {/* ── Card 2 : commentaires ────────────────────────────────── */}
              {commentsEmail && (
                <div className="academy-comments">
                  <LessonComments
                    courseId={courseId ?? ""}
                    lessonId={selectedLesson.id}
                    learnerEmail={commentsEmail}
                    learnerName={commentsEmail}
                    notifyTeam={!isPreview}
                  />
                </div>
              )}

              {(() => {
                if (!completedIds.has(selectedLesson.id)) return null;
                if (orderedLessons.length > 0 && completedRegularCount === orderedLessons.length) return <LessonMilestone kind="course" moduleTitle={selectedLesson.title} />;
                const mod = modules.find((m) => m.id === selectedLesson.module_id);
                const modLessons = mod ? lessonsByModule[mod.id] || [] : [];
                if (!mod || mod.is_special_section || modLessons[modLessons.length - 1]?.id !== selectedLesson.id) return null;
                return lessonsDoneByModule[mod.id] === modLessons.length ? <LessonMilestone kind="module" moduleTitle={mod.title} /> : null;
              })()}

              {/* ── Card 3 : navigation précédent / terminé / suivant ────── */}
              <LessonFooter
                isFirst={currentIndex <= 0}
                isLast={currentIndex >= orderedLessons.length - 1}
                completed={completedIds.has(selectedLesson.id)}
                canComplete={selectedLesson.lesson_type !== "quiz"}
                pending={markComplete.isPending}
                completedCount={completedRegularCount}
                totalCount={orderedLessons.length}
                onPrevious={goPrev}
                onNext={goNext}
                onCompleteAndNext={completeAndNext}
              />

                </div>{/* end center column */}

              </div>{/* end grid */}
            </div>
          ) : (
            <div className="flex items-center justify-center h-full" style={{ color: "rgba(16,24,32,0.4)" }}>
              Sélectionnez une leçon pour commencer
            </div>
          )}
    </LmsCourseLayout>
  );
}

// ── Right panel: module progress ─────────────────────────────────────────────
function ModuleProgressWidget({
  selectedLesson,
  modules,
  lessonsByModule,
  completedIds,
}: {
  selectedLesson: LmsLesson;
  modules: LmsModule[];
  lessonsByModule: Record<string, LmsLesson[]>;
  completedIds: Set<string>;
}) {
  const modLessons = lessonsByModule[selectedLesson.module_id] ?? [];
  const done = modLessons.filter((l) => completedIds.has(l.id)).length;
  const total = modLessons.length;
  const pct = total > 0 ? (done / total) * 100 : 0;
  const r = 36;
  const circ = 2 * Math.PI * r;
  const dash = (circ * Math.min(pct, 100)) / 100;

  return (
    <div style={{ background: "#ffffff", borderRadius: 20, padding: "1.25rem", boxShadow: "0 2px 8px rgba(16,24,32,0.05)" }}>
      <p className="text-sm font-bold mb-4" style={{ color: "#101820" }}>Ma progression dans ce module</p>
      <div className="flex items-center gap-4">
        <div className="relative shrink-0" style={{ width: 80, height: 80 }}>
          <svg width={80} height={80} style={{ transform: "rotate(-90deg)" }}>
            <circle cx={40} cy={40} r={r} fill="none" stroke="#EDEDED" strokeWidth={7} />
            <circle
              cx={40} cy={40} r={r} fill="none"
              stroke={pct === 100 ? "#69C3C4" : "#FFD100"} strokeWidth={7}
              strokeLinecap="round"
              strokeDasharray={`${dash} ${circ}`}
              style={{ transition: "stroke-dasharray 0.8s ease" }}
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className="text-lg font-bold leading-none" style={{ color: "#101820" }}>{Math.round(pct)}%</span>
          </div>
        </div>
        <div>
          <p className="text-base font-bold leading-tight" style={{ color: "#101820" }}>{done} / {total} leçons</p>
          <p className="text-xs mt-0.5" style={{ color: "rgba(16,24,32,0.45)" }}>terminées</p>
        </div>
      </div>
      <button
        className="mt-4 flex items-center gap-1 text-xs font-medium"
        style={{ color: "rgba(16,24,32,0.45)", background: "none", border: "none", cursor: "pointer", fontFamily: "inherit", padding: 0 }}
      >
        Voir toutes les leçons <ChevronRight size={12} />
      </button>
    </div>
  );
}

// ── Right panel: community ────────────────────────────────────────────────────
const COMMUNITY_AVATAR_COLORS = ["#FFD100", "#69C3C4", "#F2A541", "#A8D8A8", "#D4A5A5"];

function CommunityWidget({ courseId, learnerEmail, lessonId, isPreview = false }: { courseId: string; learnerEmail: string; lessonId?: string | null; isPreview?: boolean }) {
  const { data: forums = [] } = useCourseForums(courseId);
  const mainForum = forums[0] ?? null;
  const { data: allPosts = [] } = useForumPosts(mainForum?.id);

  const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
  const recentPosts = allPosts.filter((p) => new Date(p.created_at) >= weekAgo);
  const recentAuthors = [...new Set(recentPosts.map((p) => p.author_email))].slice(0, 4);

  return (
    <div style={{ background: "#FFFBEA", borderRadius: 20, padding: "1.25rem", border: "1px solid rgba(255,209,0,0.3)", boxShadow: "0 2px 8px rgba(16,24,32,0.05)" }}>
      <div className="flex items-center gap-2 mb-2">
        <MessageSquare size={15} style={{ color: "#101820" }} />
        <p className="text-sm font-bold" style={{ color: "#101820" }}>Besoin d'échanger ?</p>
      </div>
      <p className="text-xs leading-relaxed mb-3" style={{ color: "rgba(16,24,32,0.6)" }}>
        Posez vos questions, partagez vos essais et progressez ensemble.
      </p>
      {recentAuthors.length > 0 && (
        <div className="flex items-center mb-3">
          {recentAuthors.map((a, i) => (
            <div
              key={a}
              className="w-7 h-7 rounded-full flex items-center justify-center text-[10px] font-bold border-2 border-white"
              style={{ background: COMMUNITY_AVATAR_COLORS[i % COMMUNITY_AVATAR_COLORS.length], color: "#101820", marginLeft: i > 0 ? -6 : 0 }}
            >
              {a.split("@")[0].slice(0, 2).toUpperCase()}
            </div>
          ))}
        </div>
      )}
      <CommunityCtaButton email={learnerEmail} courseId={courseId} lessonId={lessonId} isPreview={isPreview} />
      {recentPosts.length > 0 && (
        <p className="text-[11px] text-center mt-2" style={{ color: "rgba(16,24,32,0.45)" }}>
          {recentPosts.length} apprenant{recentPosts.length > 1 ? "s ont" : " a"} déposé {recentPosts.length > 1 ? "leur" : "son"} exercice cette semaine.
        </p>
      )}
    </div>
  );
}

// ── Right panel: tip ─────────────────────────────────────────────────────────
function TipWidget() {
  return (
    <div style={{ background: "#ffffff", borderRadius: 20, padding: "1.25rem", boxShadow: "0 2px 8px rgba(16,24,32,0.05)" }}>
      <div className="flex items-center gap-2 mb-3">
        <div className="w-7 h-7 rounded-xl flex items-center justify-center shrink-0" style={{ background: "#F2F4F4" }}>
          <Sparkles size={14} style={{ color: "#101820" }} />
        </div>
        <p className="text-sm font-bold" style={{ color: "#101820" }}>Conseil pratique</p>
      </div>
      <p className="text-xs leading-relaxed" style={{ color: "rgba(16,24,32,0.6)" }}>
        Pas besoin de savoir dessiner pour avancer ! Ce qui compte, c'est de s'exprimer et de prendre plaisir à pratiquer.
      </p>
    </div>
  );
}

// ── Community CTA ────────────────────────────────────────────────────────────
function CommunityCtaBlock() {
  return (
    <div
      style={{
        background: "#FFFBEA",
        borderRadius: 20,
        border: "1px solid rgba(255,209,0,0.35)",
        padding: "1.25rem 1.5rem",
        display: "flex",
        alignItems: "center",
        gap: "1.25rem",
        flexWrap: "wrap",
      }}
    >
      <div style={{ flex: 1, minWidth: 0 }}>
        <p style={{ fontWeight: 700, fontSize: "0.9375rem", color: "#101820", marginBottom: 4 }}>
          Besoin d'un retour sur votre travail ?
        </p>
        <p style={{ fontSize: "0.8125rem", color: "rgba(16,24,32,0.6)", margin: 0 }}>
          Partagez votre exercice dans l'espace de pratique et échangez avec les autres apprenants.
        </p>
      </div>
      <a
        href="/espace-apprenant"
        style={{
          display: "inline-flex",
          alignItems: "center",
          gap: 6,
          padding: "0.5625rem 1.125rem",
          background: "#FFD100",
          color: "#101820",
          borderRadius: 12,
          fontWeight: 700,
          fontSize: "0.8125rem",
          textDecoration: "none",
          whiteSpace: "nowrap",
          flexShrink: 0,
        }}
      >
        Aller à l'espace de pratique
      </a>
    </div>
  );
}






// ---- Legacy work-deposit opt-in (suppressed when a work_deposit block exists) ----
function LegacyWorkDepositOptIn({
  lessonId,
  enabled,
  courseId,
  moduleId,
  learnerEmail,
  rawConfig,
  lessonTitle,
}: {
  lessonId: string;
  enabled: boolean;
  courseId: string;
  moduleId: string;
  learnerEmail: string;
  rawConfig: WorkDepositConfig;
  lessonTitle: string;
}) {
  const { data: blocks = [] } = useLessonBlocks(lessonId);
  if (!enabled) return null;
  // If a work_deposit block already covers this lesson, defer to it.
  if (blocks.some((b) => b.type === "work_deposit" && !b.hidden)) return null;
  return (
    <WorkDepositSection
      lessonId={lessonId}
      courseId={courseId}
      moduleId={moduleId}
      learnerEmail={learnerEmail}
      rawConfig={rawConfig}
      lessonTitle={lessonTitle}
    />
  );
}

// ---- Lesson Content (block-based with legacy fallback) ----
function LessonContent({
  lessonId,
  courseId,
  shortcodeCourseId,
  learnerEmail,
  renderQuiz,
  renderAssignment,
  renderWorkDeposit,
  legacy,
}: {
  lessonId: string;
  courseId?: string | null;
  shortcodeCourseId?: string | number | null;
  learnerEmail?: string;
  renderQuiz: (quizId: string, lessonId: string) => React.ReactNode;
  renderAssignment: (lessonId: string) => React.ReactNode;
  renderWorkDeposit: (lessonId: string, config: import("@/types/lms-blocks").WorkDepositBlockContent) => React.ReactNode;
  /** Rendered when no blocks exist for this lesson (e.g. before backfill). */
  legacy: React.ReactNode;
}) {
  const { data: blocks = [], isLoading } = useLessonBlocks(lessonId);
  if (isLoading) return null;
  if (blocks.length === 0) return <>{legacy}</>;
  return (
    <LessonBlocksPlayer
      blocks={blocks}
      learnerDesign
      renderQuiz={renderQuiz}
      renderAssignment={renderAssignment}
      renderWorkDeposit={renderWorkDeposit}
      learnerEmail={learnerEmail}
      shortcodeCourseId={shortcodeCourseId != null ? String(shortcodeCourseId) : null}
    />
  );
}

// ---- Assignment Submitter ----
const ASSIGNMENT_ACCEPT = ".pdf,.doc,.docx,.zip,.jpg,.png,.mp4";

function AssignmentSubmitter({ lessonId, learnerEmail }: { lessonId: string; learnerEmail: string }) {
  const [comment, setComment] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const submitAssignment = useSubmitAssignment();
  const { data: submissions = [] } = useLearnerSubmissions(lessonId, learnerEmail);
  const { toast } = useToast();

  const handleSubmit = async () => {
    setUploading(true);
    try {
      let fileData: { url: string; name: string; size: number } | undefined;
      if (file) {
        fileData = await uploadAssignmentFile(file, lessonId, learnerEmail);
      }
      await submitAssignment.mutateAsync({
        lesson_id: lessonId,
        learner_email: learnerEmail,
        comment: comment || undefined,
        file_url: fileData?.url,
        file_name: fileData?.name,
        file_size: fileData?.size,
      });
      setComment("");
      setFile(null);
      toast({ title: "Devoir soumis !" });
    } catch (err: unknown) {
      toastError(toast, err instanceof Error ? err : "Erreur inconnue");
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="space-y-4">
      {submissions.length > 0 && (
        <Card>
          <CardContent className="py-4 space-y-2">
            <p className="text-sm font-medium">Soumissions précédentes</p>
            {submissions.map((s) => (
              <div key={s.id} className="flex items-center gap-3 text-sm p-2 rounded-md bg-muted/50">
                <CheckCircle2 className="w-4 h-4 text-primary shrink-0" />
                <div className="flex-1">
                  {s.file_name && <span className="font-medium">{s.file_name}</span>}
                  {s.comment && <p className="text-xs text-muted-foreground">{s.comment}</p>}
                </div>
                <Badge variant="outline" className="text-xs">
                  {s.status === "graded" ? `${s.score} pts` : s.status}
                </Badge>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      <div className="space-y-4">
        <h4 className="text-base font-bold">Remettre votre travail</h4>
        <div>
          <Label>Fichier</Label>
          <input
            ref={fileInputRef}
            type="file"
            className="hidden"
            onChange={(e) => { setFile(e.target.files?.[0] || null); e.target.value = ""; }}
            accept={ASSIGNMENT_ACCEPT}
          />
          {file && <p className="text-sm text-muted-foreground mt-1 break-words">{file.name} ({(file.size / 1024 / 1024).toFixed(1)} Mo)</p>}
          <div className="mt-2">
            <Button variant="outline" onClick={() => fileInputRef.current?.click()} disabled={uploading} className="w-full sm:w-auto">
              <Upload className="h-4 w-4 mr-2" />
              {file ? "Choisir un autre fichier" : "Choisir un fichier"}
            </Button>
            <p className="text-sm text-muted-foreground mt-1.5">Formats acceptés : PDF, DOC, DOCX, ZIP, JPG, PNG, MP4</p>
          </div>
        </div>
        <div>
          <Label>Commentaire (optionnel)</Label>
          <Textarea
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder="Un commentaire pour le formateur..."
            rows={3}
          />
        </div>
        <Button onClick={handleSubmit} disabled={uploading || (!file && !comment)}>
          {uploading ? "Envoi en cours..." : "Soumettre le devoir"}
        </Button>
      </div>
    </div>
  );
}

function HomeMenuLink({
  courseId,
  learnerEmail,
  isPreview,
  onClick,
}: {
  courseId: string | undefined;
  learnerEmail: string;
  isPreview: boolean;
  onClick?: () => void;
}) {
  if (!courseId) return null;
  const href = lmsCourseHref(courseId, "home");
  return (
    <a
      href={href}
      onClick={onClick}
      className="flex items-center gap-3 px-4 py-3 text-sm font-semibold transition-colors hover:bg-black/5"
      style={{
        color: "#101820",
        borderBottom: "1px solid rgba(16,24,32,0.07)",
        fontFamily: "'Lexend', ui-sans-serif, system-ui, sans-serif",
        textDecoration: "none",
      }}
    >
      <span
        className="w-6 h-6 rounded-full flex items-center justify-center shrink-0"
        style={{ background: "#FFD100" }}
      >
        <Home size={13} style={{ color: "#101820" }} />
      </span>
      Accueil
      {isPreview && (
        <span
          className="ml-auto text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded"
          style={{ background: "rgba(16,24,32,0.08)", color: "rgba(16,24,32,0.55)" }}
        >
          Éditable
        </span>
      )}
    </a>
  );
}
