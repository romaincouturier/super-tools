import { lmsCourseHref, communityHref } from "@/lib/learnerLinks";
import { courseHomePhase, finishedLiveLabel, homeStateCopy, readLastLesson, resumeLessonId, upcomingLive } from "@/lib/lmsCourseHome";
import { useLearnerIdentity } from "@/hooks/useLearnerIdentity";
import { useMemo, useState, useRef, useEffect } from "react";
import { normalizeEmail } from "@/lib/stringUtils";
import DOMPurify from "dompurify";
import { useParams, useSearchParams, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useConfirm } from "@/hooks/useConfirm";
import {
  useCourse,
  useCourseModules,
  useCourseLessons,
  useLearnerProgress,
  useCourseForums,
  useForumPosts,
  useCreateForumPost,
  useCourseLiveMeetings,
  useCourseTrainingSessionsAdmin,
  uploadForumAttachment,
} from "@/hooks/useLms";
import type { CourseLiveMeeting, CourseLiveData, CourseHomeConfig, CourseTrainingSession } from "@/hooks/useLmsQueries";
import {
  shouldShowProgress,
  resolveIntroBox,
  homeDashboardGridClass,
} from "@/lib/lmsCourseHome";
import SupertiltLogo from "@/components/SupertiltLogo";
import { academyCharte } from "@/lib/academyCharte";
import {
  ChevronRight,
  ChevronDown,
  BookOpen,
  Calendar,
  Target,
  FileText,
  Users,
  User,
  Mail,
  Phone,
  Clock,
  Play,
  Image as ImageIcon,
  ExternalLink,
  CalendarPlus,
  MessageSquare,
  Menu,
  X,
  Send,
  HelpCircle,
  LogOut,
  Video,
  ArrowLeft,
  Flag,
  Paperclip,
  AlertCircle,
  Bell,
} from "lucide-react";
import CourseHomeSidebar, { CommunitySidebarPreview, CommunityCtaButton, type ModuleStatus } from "@/components/lms/CourseHomeSidebar";
import LmsCourseLayout from "@/components/lms/LmsCourseLayout";
import AcademyIllustration from "@/components/lms/AcademyIllustration";
import { academyIllustration, customHeaderIllustration } from "@/lib/academyIllustrations";
import HomeIntroBox from "@/components/lms/HomeIntroBox";
import CourseLoadState from "@/components/lms/CourseLoadState";
import { useCourseAccess } from "@/hooks/useCourseAccess";
import { videoEmbed } from "@/lib/lmsVideoEmbed";
import { Button } from "@/components/ui/button";
import NewsletterOptInCard from "@/components/learner/NewsletterOptInCard";

// ── Helpers ──────────────────────────────────────────────────────────────────

function fmt(dateStr: string) {
  return new Date(dateStr).toLocaleDateString("fr-FR", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

// ── Progress circle (SVG) ─────────────────────────────────────────────────────

function ProgressCircle({ pct }: { pct: number }) {
  const r = 42;
  const circ = 2 * Math.PI * r;
  const dash = circ * Math.min(pct, 100) / 100;

  return (
    <div className="relative inline-flex items-center justify-center" style={{ width: 96, height: 96 }}>
      <svg width={96} height={96} style={{ transform: "rotate(-90deg)" }}>
        <circle cx={48} cy={48} r={r} fill="none" stroke="#EDEDED" strokeWidth={8} />
        <circle
          cx={48} cy={48} r={r} fill="none"
          stroke="#FFD100" strokeWidth={8}
          strokeLinecap="round"
          strokeDasharray={`${dash} ${circ}`}
          style={{ transition: "stroke-dasharray 0.8s ease" }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-xl font-bold leading-none" style={{ color: "var(--st-ink)" }}>
          {Math.round(pct)}%
        </span>
        <span className="text-[10px] mt-0.5" style={{ color: "var(--st-ink-muted)" }}>terminé</span>
      </div>
    </div>
  );
}


function fmtLive(iso: string) {
  return new Date(iso).toLocaleDateString("fr-FR", {
    weekday: "long", day: "numeric", month: "long", year: "numeric",
  });
}

function fmtLiveTime(iso: string) {
  return new Date(iso).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
}

function googleCalendarUrl(m: CourseLiveMeeting, trainingName?: string | null): string {
  const start = new Date(m.scheduled_at);
  const end = new Date(start.getTime() + m.duration_minutes * 60_000);
  const fmt = (d: Date) => d.toISOString().replace(/[-:.]/g, "").slice(0, 15) + "Z";
  const title = trainingName ? `${trainingName} — ${m.title}` : m.title;
  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: title,
    dates: `${fmt(start)}/${fmt(end)}`,
    details: m.description ?? m.meeting_url ?? "",
  });
  if (m.meeting_url) params.set("location", m.meeting_url);
  return `https://calendar.google.com/calendar/render?${params}`;
}

function meetingTypeLabel(type: string) {
  if (type === "launch") return "Lancement";
  if (type === "closing") return "Séance de clôture";
  return "Live";
}

function videoThumbnail(url: string): string | null {
  const yt = url.match(/(?:youtube\.com\/(?:watch\?v=|embed\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/);
  if (yt) return `https://img.youtube.com/vi/${yt[1]}/hqdefault.jpg`;
  const vm = url.match(/vimeo\.com\/(?:video\/)?(\d+)/);
  if (vm) return `https://vumbnail.com/${vm[1]}.jpg`;
  return null;
}

// ── Calendar view ─────────────────────────────────────────────────────────────

function CalendarView({
  liveData,
  onReplay,
}: {
  liveData: CourseLiveData;
  onReplay: (id: string) => void;
}) {
  const { training, meetings } = liveData;

  type CalItem =
    | { kind: "date"; label: string; date: string }
    | { kind: "meeting"; meeting: CourseLiveMeeting };

  const items: CalItem[] = [];
  if (training?.start_date)
    items.push({ kind: "date", label: "Début de la formation", date: training.start_date });
  for (const m of meetings)
    items.push({ kind: "meeting", meeting: m });
  if (training?.end_date)
    items.push({ kind: "date", label: "Fin de la formation", date: training.end_date });

  return (
    <section className="space-y-6">
      <h2 className="text-xl font-bold" style={{ color: "var(--st-ink)" }}>Calendrier des lives</h2>

      <ol className="relative space-y-0 border-l-2" style={{ borderColor: "rgba(16,24,32,0.1)", marginLeft: 8 }}>
        {items.map((item, i) => {
          if (item.kind === "date") {
            return (
              <li key={i} className="pl-6 pb-8 relative">
                <span
                  className="absolute -left-[9px] w-4 h-4 rounded-full border-2 flex items-center justify-center"
                  style={{ top: 2, background: "var(--st-white)", borderColor: "rgba(16,24,32,0.2)" }}
                >
                  <Flag size={7} style={{ color: "var(--st-ink-muted)" }} />
                </span>
                <p className="text-xs font-semibold uppercase tracking-wide" style={{ color: "var(--st-ink-muted)" }}>
                  {item.label}
                </p>
                <p className="text-sm font-medium mt-0.5" style={{ color: "var(--st-ink)" }}>
                  {new Date(item.date).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" })}
                </p>
              </li>
            );
          }
          const m = item.meeting;
          const hasReplay = !!m.replay_url;
          const finishedLabel = finishedLiveLabel(m, new Date());
          return (
            <li key={m.id} className="pl-6 pb-8 relative">
              <span
                className="absolute -left-[9px] w-4 h-4 rounded-full flex items-center justify-center"
                style={{ top: 2, background: "var(--st-yellow)" }}
              >
                <Video size={7} style={{ color: "#101820" }} />
              </span>
              <div
                className="rounded-2xl border p-4 space-y-3"
                style={{ borderColor: "rgba(16,24,32,0.08)", background: "var(--st-white)" }}
              >
                <div className="flex items-start justify-between gap-3 flex-wrap">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wide mb-0.5" style={{ color: "var(--st-yellow)" }}>
                      {meetingTypeLabel(m.meeting_type)}
                    </p>
                    <p className="text-sm font-bold" style={{ color: "var(--st-ink)" }}>{m.title}</p>
                    <p className="text-xs mt-0.5" style={{ color: "var(--st-ink-muted)" }}>
                      {fmtLive(m.scheduled_at)} à {fmtLiveTime(m.scheduled_at)}
                      {" · "}{m.duration_minutes} min
                    </p>
                    {m.description && (
                      <p className="text-xs mt-1" style={{ color: "var(--st-ink-muted)" }}>{m.description}</p>
                    )}
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  {finishedLabel ? (
                    <span
                      className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-full"
                      style={{ color: "var(--st-ink-muted)", background: "rgba(16,24,32,0.04)" }}
                    >
                      {finishedLabel}
                    </span>
                  ) : (
                    <a
                      href={googleCalendarUrl(m, training?.training_name)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-full border transition-all hover:bg-black/5"
                      style={{ borderColor: "rgba(16,24,32,0.15)", color: "var(--st-ink)" }}
                    >
                      <CalendarPlus size={12} aria-hidden="true" />
                      Ajouter au calendrier
                    </a>
                  )}
                </div>
                {hasReplay && (
                  <button
                    type="button"
                    onClick={() => onReplay(m.id)}
                    className="relative block w-full rounded-xl overflow-hidden border text-left aspect-video group"
                    style={{ borderColor: "rgba(16,24,32,0.08)", background: "#000" }}
                    aria-label={`Voir le replay : ${m.title}`}
                  >
                    {(() => {
                      const poster = videoThumbnail(m.replay_url ?? "");
                      return poster ? (
                        <img src={poster} alt="" className="absolute inset-0 w-full h-full object-cover" />
                      ) : null;
                    })()}
                    <div className="absolute inset-0 bg-black/30 transition-colors group-hover:bg-black/40" />
                    <div className="absolute inset-0 flex items-center justify-center">
                      <div
                        className="w-14 h-14 rounded-full flex items-center justify-center transition-transform group-hover:scale-110"
                        style={{ background: "rgba(255,209,0,0.95)", boxShadow: "0 4px 20px rgba(0,0,0,0.3)" }}
                      >
                        <Play size={20} style={{ color: "#101820", marginLeft: 3 }} />
                      </div>
                    </div>
                  </button>

                )}
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

// ── Replay view ───────────────────────────────────────────────────────────────

function ReplayView({ meeting }: { meeting: CourseLiveMeeting }) {
  const [playing, setPlaying] = useState(false);
  const embed = meeting.replay_url ? videoEmbed(meeting.replay_url) : null;

  return (
    <section className="space-y-5">
      <div>
        <p className="text-xs font-semibold uppercase tracking-wide mb-1" style={{ color: "var(--st-ink-muted)" }}>
          {meetingTypeLabel(meeting.meeting_type)} · {fmtLive(meeting.scheduled_at)}
        </p>
        <h2 className="text-xl font-bold" style={{ color: "var(--st-ink)" }}>{meeting.title}</h2>
        {meeting.description && (
          <p className="text-sm mt-1" style={{ color: "var(--st-ink-muted)" }}>{meeting.description}</p>
        )}
      </div>

      {meeting.replay_url ? (
        <div
          className="relative rounded-2xl overflow-hidden aspect-video bg-black"
          style={{ boxShadow: "0 8px 32px rgba(16,24,32,0.12)" }}
        >
          {playing ? (
            embed ? (
              <iframe title={`Replay : ${meeting.title}`} src={embed} className="w-full h-full" allow="autoplay; fullscreen; encrypted-media; picture-in-picture" allowFullScreen />
            ) : (
              <video src={meeting.replay_url} className="w-full h-full" autoPlay controls />
            )
          ) : (
            <Button
              variant="ghost"
              onClick={() => setPlaying(true)}
              className="absolute inset-0 flex items-center justify-center group w-full h-full"
              aria-label="Lancer le replay"
            >
              <div className="absolute inset-0 bg-black/30" />
              <div
                className="relative w-20 h-20 rounded-full flex items-center justify-center transition-transform group-hover:scale-110"
                style={{ background: "rgba(255,209,0,0.95)", boxShadow: "0 4px 24px rgba(0,0,0,0.4)" }}
              >
                <Play size={28} style={{ color: "#101820", marginLeft: 4 }} />
              </div>
            </Button>
          )}
        </div>
      ) : (
        <div
          className="rounded-2xl border border-dashed flex flex-col items-center justify-center py-16 gap-3"
          style={{ borderColor: "rgba(16,24,32,0.15)" }}
        >
          <Video size={32} style={{ color: "var(--st-ink-muted)", opacity: 0.4 }} />
          <p className="text-sm" style={{ color: "var(--st-ink-muted)" }}>Le replay n'est pas encore disponible.</p>
        </div>
      )}
    </section>
  );
}

// ── Progress card ─────────────────────────────────────────────────────────────

function ProgressCard({
  completionPct,
  completedLessons,
  totalLessons,
  completedModules,
  totalModules,
}: {
  completionPct: number;
  completedLessons: number;
  totalLessons: number;
  completedModules: number;
  totalModules: number;
}) {
  const pct = Math.max(0, Math.min(100, completionPct));
  return (
    <section className="academy-home-progress" aria-label="Votre progression">
      <p className="academy-eyebrow">Votre progression</p>
      <div className="academy-home-progress-bar">
        <progress className="academy-progress" value={pct} max={100} aria-label="Progression de la formation" />
      </div>
      <p className="academy-path-label">{completedLessons} sur {totalLessons} leçons terminées · {completedModules} sur {totalModules} modules</p>
    </section>
  );
}

// ── Live card ─────────────────────────────────────────────────────────────────

function LiveCard({
  meeting,
  onViewCalendar,
}: {
  meeting: CourseLiveMeeting | null;
  onViewCalendar: () => void;
}) {
  const now = new Date();
  const isLive = meeting ? (() => {
    const s = new Date(meeting.scheduled_at);
    const e = new Date(s.getTime() + meeting.duration_minutes * 60_000);
    return now >= s && now <= e;
  })() : false;

  return (
    <div className="rounded-2xl p-5 flex flex-col gap-3" style={{ background: "#fff", boxShadow: "0 2px 8px rgba(16,24,32,0.06)", border: "1px solid rgba(16,24,32,0.06)" }}>
      <p className="text-sm font-semibold" style={{ color: "var(--st-ink)" }}>Prochain live</p>
      {meeting ? (
        <>
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0" style={{ background: "#FFFBEA" }}>
              <Calendar size={18} style={{ color: "#101820" }} />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-bold leading-snug" style={{ color: "var(--st-ink)" }}>{meeting.title}</p>
              <p className="text-xs mt-0.5" style={{ color: "var(--st-ink-muted)" }}>
                {isLive ? "En direct maintenant" : (
                  <>
                    {new Date(meeting.scheduled_at).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" })}
                    <br />{fmtLiveTime(meeting.scheduled_at)} – {fmtLiveTime(new Date(new Date(meeting.scheduled_at).getTime() + meeting.duration_minutes * 60_000).toISOString())} (CET)
                  </>
                )}
              </p>
              {meeting.description && (
                <p className="text-xs mt-1 line-clamp-2" style={{ color: "var(--st-ink-muted)" }}>{meeting.description}</p>
              )}
            </div>
          </div>
          <button
            onClick={onViewCalendar}
            className="flex items-center gap-1.5 text-xs font-medium mt-auto"
            style={{ color: "var(--st-ink-muted)", fontFamily: "inherit", background: "none", border: "none", cursor: "pointer", padding: 0 }}
          >
            Voir l'agenda <ChevronRight size={12} />
          </button>
        </>
      ) : (
        <div className="flex items-center gap-3 mt-1">
          <div className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0" style={{ background: "#F2F4F4" }}>
            <Calendar size={18} style={{ color: "rgba(16,24,32,0.35)" }} />
          </div>
          <p className="text-sm" style={{ color: "var(--st-ink-muted)" }}>Aucun live prévu prochainement.</p>
        </div>
      )}
    </div>
  );
}

// ── Community info card ───────────────────────────────────────────────────────

const AVATAR_COLORS = ["#FFD100", "#69C3C4", "#F2A541", "#A8D8A8", "#D4A5A5"];

function CommunityInfoCard({
  courseId,
  email,
  isPreview,
}: {
  courseId: string;
  email: string;
  isPreview: boolean;
}) {
  const { data: forums = [] } = useCourseForums(courseId);
  const mainForum = forums[0] ?? null;
  const { data: allPosts = [] } = useForumPosts(mainForum?.id);

  const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
  const recentPosts = allPosts.filter((p) => new Date(p.created_at) >= weekAgo);
  const recentAuthors = [...new Set(recentPosts.map((p) => p.author_email))].slice(0, 5);

  return (
    <div className="rounded-2xl p-5 flex flex-col gap-3" style={{ background: "#fff", boxShadow: "0 2px 8px rgba(16,24,32,0.06)", border: "1px solid rgba(16,24,32,0.06)" }}>
      <p className="text-sm font-semibold" style={{ color: "var(--st-ink)" }}>Communauté</p>
      <div className="flex items-start gap-3">
        <div className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0" style={{ background: "#FFFBEA" }}>
          <Users size={18} style={{ color: "#101820" }} />
        </div>
        <p className="text-sm leading-snug" style={{ color: "var(--st-ink-muted)" }}>
          {recentPosts.length > 0
            ? `${recentPosts.length} message${recentPosts.length > 1 ? "s" : ""} cette semaine dans la communauté.`
            : "Échangez, posez vos questions et partagez vos réalisations."}
        </p>
      </div>
      {recentAuthors.length > 0 && (
        <div className="flex items-center gap-1.5">
          {recentAuthors.map((a, i) => (
            <div
              key={a}
              className="w-7 h-7 rounded-full flex items-center justify-center text-[10px] font-bold border-2 border-white"
              style={{ background: AVATAR_COLORS[i % AVATAR_COLORS.length], color: "#101820", marginLeft: i > 0 ? -6 : 0 }}
            >
              {a.split("@")[0].slice(0, 2).toUpperCase()}
            </div>
          ))}
          {recentPosts.length > recentAuthors.length && (
            <span className="text-xs ml-1" style={{ color: "var(--st-ink-muted)" }}>+{recentPosts.length - recentAuthors.length}</span>
          )}
        </div>
      )}
      <div className="mt-auto">
        <CommunityCtaButton email={email} courseId={courseId} isPreview={isPreview} />
      </div>
      <p className="text-xs text-center" style={{ color: "var(--st-ink-muted)" }}>
        Inspirez-vous des partages, posez vos questions et progressez ensemble !
      </p>
    </div>
  );
}

// ── Hero section ──────────────────────────────────────────────────────────────


function HeroSection({
  course,
  completionPct,
  onContinue,
  copy,
  resumeLessonTitle,
}: {
  course: { title?: string; cover_image_url: string | null; welcome_video_url?: string | null; welcome_text?: string | null; home_config?: CourseHomeConfig | null };
  completionPct: number;
  onContinue: () => void;
  copy: ReturnType<typeof homeStateCopy>;
  /** Leçon visée par « Reprendre », affichée sous le bouton. */
  resumeLessonTitle: string | null;
}) {
  const [playing, setPlaying] = useState(false);
  const heroType = course.home_config?.hero_media_type ?? "video";
  const heroImageUrl = course.home_config?.hero_image_url ?? null;
  const heroText = course.home_config?.hero_text ?? null;
  const videoUrl = course.welcome_video_url ?? null;
  const defaultIllustration = academyIllustration(completionPct >= 100 ? "felicitations" : "accueil");
  const embedUrl = videoUrl ? videoEmbed(videoUrl) : null;
  const videoPoster = videoUrl ? videoThumbnail(videoUrl) : null;

  return (
    <section className="academy-course-welcome">
      <p className="academy-eyebrow">Votre formation</p>
      <h1 className="academy-title academy-title-sketch">{course.title}</h1>
      <div className="academy-intro academy-intro-shape">
        <div className="min-w-0 flex-1">
          <h2>{copy.title}</h2>
          {copy.note && <p className="academy-meta mt-2">{copy.note}</p>}
          {course.welcome_text && <div className="prose academy-welcome-copy" dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(course.welcome_text) }} />}
          <div className="flex flex-wrap items-center gap-4 mt-6">
            <Button onClick={onContinue} className="academy-primary">
              {copy.cta} <img src={academyCharte.fleche} alt="" width={26} height={18} className="academy-charte-arrow" />
            </Button>
            {resumeLessonTitle && <p className="academy-meta basis-full">{resumeLessonTitle}</p>}
            {course.home_config?.plan_url && <a href={course.home_config.plan_url} target="_blank" rel="noopener noreferrer" className="academy-text-link">Voir le plan de la formation</a>}
          </div>
        </div>
        <AcademyIllustration src={customHeaderIllustration(course.home_config) ?? defaultIllustration} fallbackSrc={defaultIllustration} />
      </div>
      {/* Media — RIGHT */}
      {heroType === "text" ? (
        <div
          className="rounded-2xl p-6 lg:p-8 flex items-center"
          style={{
            background: "var(--st-ink-04, rgba(16,24,32,0.03))",
            border: "1px solid rgba(16,24,32,0.06)",
            minHeight: 180,
          }}
        >
          {heroText ? (
            <p className="text-base lg:text-lg leading-relaxed whitespace-pre-line" style={{ color: "var(--st-ink)" }}>
              {heroText}
            </p>
          ) : (
            <p className="text-sm opacity-40" style={{ color: "var(--st-ink)" }}>
              Texte de présentation
            </p>
          )}
        </div>
      ) : heroType === "image" ? (
        <div
          className="academy-welcome-image"
          
        >
          {heroImageUrl || course.cover_image_url ? (
            <img src={heroImageUrl || course.cover_image_url || ""} alt="" className="max-w-full h-auto" />
          ) : (
            <div className="flex flex-col items-center gap-3 opacity-40">
              <ImageIcon size={40} style={{ color: "var(--st-ink)" }} />
              <p className="text-sm" style={{ color: "var(--st-ink)" }}>Image de présentation</p>
            </div>
          )}
        </div>
      ) : videoUrl || course.cover_image_url ? (
        <div
          className="academy-welcome-video relative rounded-2xl overflow-hidden aspect-video bg-black flex items-center justify-center"
          style={{ boxShadow: "0 8px 32px rgba(16,24,32,0.12)" }}
        >
          {playing && videoUrl ? (
            embedUrl ? (
              <iframe
                src={embedUrl}
                className="w-full h-full"
                allow="autoplay; fullscreen"
                allowFullScreen
              />
            ) : (
              <video src={videoUrl} className="w-full h-full" autoPlay controls />
            )
          ) : videoUrl || course.cover_image_url ? (
            <>
              {(course.cover_image_url || videoPoster) && (
                <img src={course.cover_image_url || videoPoster || ""} alt="" className="w-full h-full object-cover" />
              )}
              {videoUrl && (
                <button
                  onClick={() => setPlaying(true)}
                  className="absolute inset-0 flex items-center justify-center group"
                  aria-label="Lancer la vidéo"
                >
                  <div
                    className="w-16 h-16 rounded-full flex items-center justify-center transition-transform group-hover:scale-110"
                    style={{ background: "rgba(255,209,0,0.95)", boxShadow: "0 4px 20px rgba(0,0,0,0.3)" }}
                  >
                    <Play size={22} style={{ color: "#101820", marginLeft: 3 }} />
                  </div>
                </button>
              )}
            </>
          ) : (
            <div className="flex flex-col items-center gap-3 opacity-40">
              <Play size={40} style={{ color: "#fff" }} />
              <p className="text-white text-sm">Vidéo d'accueil</p>
            </div>
          )}
        </div>
      ) : null}
    </section>
  );
}

// ── Live banner ───────────────────────────────────────────────────────────────

function LiveBanner({
  meeting,
  onViewCalendar,
}: {
  meeting: CourseLiveMeeting;
  onViewCalendar: () => void;
}) {
  const now = new Date();
  const start = new Date(meeting.scheduled_at);
  const end = new Date(start.getTime() + meeting.duration_minutes * 60_000);
  const isLive = now >= start && now <= end;

  return (
    <section
      className="rounded-2xl flex flex-wrap items-center gap-4 px-6 py-5"
      style={{ background: "#101820" }}
    >
      {/* Label + title */}
      <div className="flex items-center gap-3 min-w-0">
        <div
          className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
          style={{ background: "var(--st-yellow)" }}
        >
          <Calendar size={18} style={{ color: "#101820" }} />
        </div>
        <div>
          <p className="text-xs font-medium uppercase tracking-wider" style={{ color: "var(--st-yellow)" }}>
            {isLive ? "En direct maintenant" : "Prochain live"}
          </p>
          <p className="text-base font-bold text-white">{meeting.title}</p>
        </div>
      </div>

      {/* Date */}
      {!isLive && (
        <div className="flex items-center gap-2 shrink-0">
          <Clock size={14} style={{ color: "rgba(255,255,255,0.5)" }} />
          <span className="text-sm text-white font-medium">
            {new Date(meeting.scheduled_at).toLocaleDateString("fr-FR", {
              weekday: "long", day: "numeric", month: "long",
            })} à {fmtLiveTime(meeting.scheduled_at)}
          </span>
        </div>
      )}

      {/* Description */}
      {meeting.description && (
        <p className="text-sm flex-1 min-w-0" style={{ color: "rgba(255,255,255,0.65)" }}>
          {meeting.description}
        </p>
      )}

      {/* Actions */}
      <div className="flex items-center gap-2 shrink-0 flex-wrap">
        <button
          onClick={onViewCalendar}
          className="text-sm font-medium px-4 py-2 rounded-full border transition-all hover:bg-white/10"
          style={{ borderColor: "rgba(255,255,255,0.2)", color: "#fff", fontFamily: "inherit" }}
        >
          Voir toutes les dates
        </button>
        {isLive && meeting.meeting_url ? (
          <a
            href={meeting.meeting_url}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-1.5 text-sm font-semibold px-4 py-2 rounded-full transition-all hover:-translate-y-px"
            style={{ background: "var(--st-yellow)", color: "#101820" }}
          >
            <Play size={14} />
            Rejoindre
          </a>
        ) : (
          <a
            href={googleCalendarUrl(meeting)}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-1.5 text-sm font-semibold px-4 py-2 rounded-full transition-all hover:-translate-y-px"
            style={{ background: "var(--st-yellow)", color: "#101820" }}
          >
            <CalendarPlus size={14} />
            Ajouter au calendrier
          </a>
        )}
      </div>
    </section>
  );
}

// ── Info cards ────────────────────────────────────────────────────────────────

function InfoCard({ icon: Icon, title, children }: { icon: React.ElementType; title: string; children: React.ReactNode }) {
  return (
    <div
      className="rounded-2xl p-5 flex flex-col gap-3 transition-shadow hover:shadow-md"
      style={{ background: "var(--st-white)", border: "1px solid rgba(16,24,32,0.08)" }}
    >
      <div className="flex items-center gap-2.5">
        <div className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0"
          style={{ background: "var(--st-yellow-soft, #FFFBEA)" }}>
          <Icon size={15} style={{ color: "var(--st-ink)" }} />
        </div>
        <p className="text-sm font-semibold" style={{ color: "var(--st-ink)" }}>{title}</p>
      </div>
      <div className="text-sm leading-relaxed" style={{ color: "var(--st-ink-muted)" }}>
        {children}
      </div>
    </div>
  );
}

function formatHomeDate(value?: string | null): string | null {
  if (!value) return null;
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" });
}

function InfoCardsGrid({ config }: { config?: CourseHomeConfig | null }) {
  const c = config ?? {};
  const periodStart = formatHomeDate(c.period_start);
  const periodEnd = formatHomeDate(c.period_end);
  const hasPeriod = !!(periodStart || periodEnd || c.period_note);
  const objectives = (c.objectives ?? []).filter((o) => o.trim());
  const prerequisites = c.prerequisites?.trim();
  const documents = (c.documents ?? []).filter((d) => d.url?.trim());
  const instructor = c.instructor ?? null;
  const hasInstructor = !!(
    instructor &&
    (instructor.name || instructor.email || instructor.phone || instructor.cv_url || instructor.note || instructor.photo_url)
  );
  const hasAny = hasPeriod || objectives.length > 0 || !!prerequisites || documents.length > 0 || hasInstructor;
  if (!hasAny) return null;

  const instructorInitials =
    (instructor?.name || "")
      .split(" ")
      .map((w) => w[0])
      .filter(Boolean)
      .join("")
      .toUpperCase()
      .slice(0, 2) || "?";

  const linkStyle = { borderColor: "rgba(16,24,32,0.12)", color: "var(--st-ink)", textDecoration: "none" } as const;

  return (
    <section>
      <h2 className="text-base font-semibold mb-4" style={{ color: "var(--st-ink)" }}>Infos pratiques</h2>
      <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-4">
        {hasPeriod && (
          <InfoCard icon={Calendar} title="Période de formation">
            {(periodStart || periodEnd) && (
              <p className="font-semibold text-base mb-1" style={{ color: "var(--st-ink)" }}>
                {periodStart && <>Du {periodStart}</>}
                {periodStart && periodEnd && <br />}
                {periodEnd && <>au {periodEnd}</>}
              </p>
            )}
            {c.period_note && <p>{c.period_note}</p>}
          </InfoCard>
        )}

        {objectives.length > 0 && (
          <InfoCard icon={Target} title="Objectifs de la formation">
            <ul className="space-y-1.5">
              {objectives.map((obj) => (
                <li key={obj} className="flex items-start gap-1.5">
                  <span style={{ color: "var(--st-yellow)", fontWeight: 700, marginTop: 1 }}>✓</span>
                  <span>{obj}</span>
                </li>
              ))}
            </ul>
          </InfoCard>
        )}

        {prerequisites && (
          <InfoCard icon={BookOpen} title="Prérequis">
            <p>{prerequisites}</p>
          </InfoCard>
        )}

        {documents.length > 0 && (
          <InfoCard icon={FileText} title="Documents utiles">
            <div className="space-y-2">
              {documents.map((doc) => (
                <a
                  key={doc.url}
                  href={doc.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full flex items-center gap-2 px-3 py-2 rounded-lg border text-sm font-medium transition-all hover:bg-black/5 text-left"
                  style={linkStyle}
                >
                  <ExternalLink size={13} style={{ color: "var(--st-ink-muted)" }} />
                  {doc.label || "Document"}
                </a>
              ))}
            </div>
          </InfoCard>
        )}

        {hasInstructor && instructor && (
          <InfoCard icon={User} title="Votre formateur">
            <div className="flex items-center gap-3 mb-3">
              <div
                className="w-12 h-12 rounded-full overflow-hidden flex items-center justify-center shrink-0 text-sm font-bold"
                style={{ background: "var(--st-yellow)", color: "#101820" }}
              >
                {instructor.photo_url
                  ? <img src={instructor.photo_url} alt={instructor.name || ""} className="w-full h-full object-cover" />
                  : instructorInitials}
              </div>
              <div>
                <p className="font-semibold text-sm" style={{ color: "var(--st-ink)" }}>{instructor.name || "Votre formateur"}</p>
                {instructor.subtitle && <p className="text-xs" style={{ color: "var(--st-ink-muted)" }}>{instructor.subtitle}</p>}
              </div>
            </div>
            {instructor.note && (
              <p className="text-xs mb-3" style={{ color: "var(--st-ink-muted)" }}>{instructor.note}</p>
            )}
            <div className="flex flex-wrap gap-2">
              {instructor.email && (
                <a href={`mailto:${instructor.email}`} className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium transition-all hover:bg-black/5" style={linkStyle}>
                  <Mail size={11} /> Email
                </a>
              )}
              {instructor.phone && (
                <a href={`tel:${instructor.phone}`} className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium transition-all hover:bg-black/5" style={linkStyle}>
                  <Phone size={11} /> Téléphone
                </a>
              )}
              {instructor.cv_url && (
                <a href={instructor.cv_url} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium transition-all hover:bg-black/5" style={linkStyle}>
                  <FileText size={11} /> CV
                </a>
              )}
            </div>
          </InfoCard>
        )}
      </div>
    </section>
  );
}

// ── Community section ─────────────────────────────────────────────────────────

const COMMUNITY_THUMBNAILS = [
  { bg: "#F2F4F4", emoji: "✏️" },
  { bg: "#FFFBEA", emoji: "🎨" },
  { bg: "#F0FDF4", emoji: "💡" },
  { bg: "#FFF7ED", emoji: "🖊️" },
];

function CommunitySection({ email, isPreview = false }: { email?: string; isPreview?: boolean }) {
  return (
    <section
      className="rounded-2xl flex flex-wrap items-center gap-6 px-6 py-5"
      style={{ background: "var(--st-surface, #F2F4F4)", border: "1px solid rgba(16,24,32,0.06)" }}
    >
      <div className="flex items-center gap-3 shrink-0">
        <div className="w-10 h-10 rounded-xl flex items-center justify-center"
          style={{ background: "var(--st-yellow-soft, #FFFBEA)" }}>
          <Users size={18} style={{ color: "var(--st-ink)" }} />
        </div>
        <div>
          <p className="text-sm font-semibold" style={{ color: "var(--st-ink)" }}>Espace de partage entre apprenants</p>
        </div>
      </div>

      <p className="flex-1 min-w-[200px] text-sm leading-relaxed" style={{ color: "var(--st-ink-muted)" }}>
        Échangez avec les autres apprenants, posez vos questions, partagez vos réalisations et découvrez celles de la communauté.
      </p>

      <div className="flex items-center gap-4 shrink-0 flex-wrap">
        {/* Thumbnails */}
        <div className="flex -space-x-1">
          {COMMUNITY_THUMBNAILS.map((t, i) => (
            <div
              key={i}
              className="w-10 h-10 rounded-xl flex items-center justify-center text-lg border-2 border-white"
              style={{ background: t.bg }}
            >
              {t.emoji}
            </div>
          ))}
        </div>
        <button
          onClick={() => { window.location.href = communityHref(); }}
          className="flex items-center gap-2 px-5 py-2.5 rounded-full text-sm font-semibold transition-all hover:-translate-y-px"
          style={{ background: "var(--st-yellow)", color: "#101820", fontFamily: "inherit" }}
        >
          Accéder à l'espace de partage
          <ChevronRight size={14} />
        </button>
      </div>
    </section>
  );
}




// ── Main page ─────────────────────────────────────────────────────────────────

export default function LmsCourseHomePage() {
  const { courseId } = useParams<{ courseId: string }>();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  // L'identité vient de la session ; la prévisualisation est réservée à l'équipe.
  const { email, isStaff, resolved: identityResolved, sessionEmail } = useLearnerIdentity(normalizeEmail(searchParams.get("email")) ?? "");
  const { denied: accessDenied } = useCourseAccess(courseId, identityResolved && !!sessionEmail);
  const isPreview = isStaff && searchParams.get("preview") === "admin";
  const initialLessonId = searchParams.get("lesson");

  const { data: course, isLoading: courseLoading, error: courseError, refetch: refetchCourse } = useCourse(courseId);
  const { data: modules = [] } = useCourseModules(courseId);
  const { data: allLessons = [] } = useCourseLessons(courseId);
  const { data: progress = [] } = useLearnerProgress(courseId, email || undefined);
  const { data: liveData } = useCourseLiveMeetings(courseId);
  const { data: adminSessions = [] } = useCourseTrainingSessionsAdmin(courseId, isPreview);
  const meetings = useMemo(() => {
    if (isPreview && adminSessions.length > 0) {
      const all = adminSessions.flatMap((s) => s.meetings);
      // dedupe by id
      const seen = new Set<string>();
      return all.filter((m) => (seen.has(m.id) ? false : (seen.add(m.id), true)));
    }
    return liveData?.meetings ?? [];
  }, [isPreview, adminSessions, liveData]);

  const initialView = searchParams.get("view") || "home";
  const [activeView, setActiveView] = useState<string>(initialView);

  // Completed lesson IDs
  const completedIds = useMemo(
    () => new Set(progress.filter((p) => p.status === "completed").map((p) => p.lesson_id)),
    [progress],
  );

  // IDs of modules that are regular (non-special)
  const regularModuleIds = useMemo(
    () => new Set(modules.filter((m) => !m.is_special_section).map((m) => m.id)),
    [modules],
  );

  // Overall completion % — excludes special-section lessons
  const completionPct = useMemo(() => {
    const regularLessons = allLessons.filter((l) => regularModuleIds.has(l.module_id));
    if (regularLessons.length === 0) return 0;
    const completedRegular = regularLessons.filter((l) => completedIds.has(l.id)).length;
    return (completedRegular / regularLessons.length) * 100;
  }, [completedIds, allLessons, regularModuleIds]);

  // Séquences réellement suivies — déjà en mémoire, aucune requête de plus.
  const totalRegularLessons = useMemo(
    () => allLessons.filter((l) => regularModuleIds.has(l.module_id)).length,
    [allLessons, regularModuleIds],
  );
  const showProgress = shouldShowProgress(course?.home_config, totalRegularLessons);

  // Encadrés réellement affichés dans le tableau de bord — pilote le nombre
  // de colonnes de la grille (ST-2026-0255).
  // Aucun live à venir : le bloc « Prochain live » n'est pas affiché.
  const showNextLiveCard = course?.home_config?.show_next_live !== false && upcomingLive(meetings, new Date()) !== null;
  const showCommunityCard = course?.home_config?.show_community !== false;
  const showIntroBox = resolveIntroBox(course?.home_config) !== null;
  const hasOpenedForBlocks = !!(courseId && readLastLesson(courseId));
  const startTipsVisible = homeStateCopy(course?.home_config, courseHomePhase({
    now: new Date(),
    endDate: liveData?.training?.end_date,
    totalLessons: totalRegularLessons,
    completedLessons: allLessons.filter((l) => regularModuleIds.has(l.module_id) && completedIds.has(l.id)).length,
    hasOpenedLesson: hasOpenedForBlocks,
  }), completionPct).showStartTips;
  const visibleDashboardBlocks =
    Number(showProgress) + Number(showNextLiveCard) + Number(showCommunityCard) + Number(showIntroBox && startTipsVisible);

  // Last lesson consulted
  const lastProgress = useMemo(() => {
    const sorted = [...progress].filter((p) => p.completed_at).sort(
      (a, b) => new Date(b.completed_at!).getTime() - new Date(a.completed_at!).getTime(),
    );
    return sorted[0] ?? null;
  }, [progress]);

  const lastLesson = useMemo(
    () => (lastProgress ? allLessons.find((l) => l.id === lastProgress.lesson_id) ?? null : null),
    [lastProgress, allLessons],
  );

  // Module completion status
  const lessonsByModule = useMemo(() => {
    const m: Record<string, typeof allLessons> = {};
    for (const l of allLessons) {
      if (!m[l.module_id]) m[l.module_id] = [];
      m[l.module_id].push(l);
    }
    return m;
  }, [allLessons]);

  const moduleStatuses = useMemo((): Record<string, ModuleStatus> => {
    const statuses: Record<string, ModuleStatus> = {};
    for (const m of modules) {
      if (m.is_special_section) continue;
      const lessons = lessonsByModule[m.id] ?? [];
      const doneCount = lessons.filter((l) => completedIds.has(l.id)).length;
      if (lessons.length === 0 || doneCount === 0) statuses[m.id] = "not_started";
      else if (doneCount === lessons.length) statuses[m.id] = "completed";
      else statuses[m.id] = "in_progress";
    }
    return statuses;
  }, [modules, lessonsByModule, completedIds]);

  const lessonCountByModule = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const m of modules) {
      if (m.is_special_section) continue;
      counts[m.id] = (lessonsByModule[m.id] ?? []).length;
    }
    return counts;
  }, [modules, lessonsByModule]);

  const lessonsDoneByModule = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const m of modules) {
      if (m.is_special_section) continue;
      counts[m.id] = (lessonsByModule[m.id] ?? []).filter((l) => completedIds.has(l.id)).length;
    }
    return counts;
  }, [modules, lessonsByModule, completedIds]);

  const completedModulesCount = useMemo(
    () => Object.values(moduleStatuses).filter((s) => s === "completed").length,
    [moduleStatuses],
  );

  // Learner display name from email
  const learnerName = useMemo(() => {
    if (isPreview) return "Admin";
    if (!email) return "";
    const local = email.split("@")[0];
    return local.charAt(0).toUpperCase() + local.slice(1);
  }, [email, isPreview]);

  // État de l'accueil : avant, pendant, après.
  const lastOpenedLessonId = courseId ? readLastLesson(courseId) : null;
  const homePhase = courseHomePhase({
    now: new Date(),
    endDate: liveData?.training?.end_date,
    totalLessons: totalRegularLessons,
    completedLessons: allLessons.filter((l) => regularModuleIds.has(l.module_id) && completedIds.has(l.id)).length,
    hasOpenedLesson: !!lastOpenedLessonId,
  });
  const homeCopy = homeStateCopy(course?.home_config, homePhase, completionPct);
  const orderedRegularLessonIds = modules
    .filter((m) => !m.is_special_section)
    .flatMap((m) => (lessonsByModule[m.id] ?? []).map((l) => l.id));
  const resumeTargetId = resumeLessonId(orderedRegularLessonIds, completedIds, lastOpenedLessonId);
  const resumeLessonTitle = homePhase === "before" || completionPct >= 100
    ? null
    : allLessons.find((l) => l.id === resumeTargetId)?.title ?? null;
  const hasReplays = meetings.some((m) => !!m.replay_url);

  // Navigate to player: "Commencer" → first lesson of first regular module,
  // "Continuer" → first incomplete lesson.
  const handleContinue = () => {
    const firstRegularModule = modules.find((m) => !m.is_special_section);
    const firstLessonOfFirstModule = firstRegularModule
      ? (lessonsByModule[firstRegularModule.id] ?? [])[0]?.id
      : undefined;
    const firstIncomplete = allLessons.find(
      (l) => regularModuleIds.has(l.module_id) && !completedIds.has(l.id),
    );
    const targetLesson =
      homePhase !== "before"
        ? resumeTargetId || firstIncomplete?.id || firstLessonOfFirstModule || allLessons[0]?.id || ""
        : firstLessonOfFirstModule || allLessons[0]?.id || "";
    navigate(lmsCourseHref(courseId ?? "", "player", { lessonId: targetLesson || null }));
  };

  const handleModuleClick = (moduleId: string) => {
    const firstLessonInModule = allLessons.find((l) => l.module_id === moduleId);
    navigate(lmsCourseHref(courseId ?? "", "player", { lessonId: firstLessonInModule?.id ?? null }));
  };

  // Best meeting for LiveBanner: current live → next upcoming → most recent past
  const currentOrNextMeeting = useMemo(() => upcomingLive(meetings, new Date()), [meetings]);

  if (accessDenied) {
    return <CourseLoadState isLoading={false} notEnrolled onRetry={() => refetchCourse()} />;
  }

  if (courseLoading || !course) {
    return (
      <CourseLoadState
        isLoading={courseLoading}
        error={courseError}
        notFound={!courseLoading && !courseError && course === null}
        onRetry={() => refetchCourse()}
      />
    );
  }

  const sortedModules = [...modules].sort((a, b) => a.position - b.position);
  const regularModules = sortedModules.filter((m) => !m.is_special_section);

  // View helpers
  const replayMeetingId = activeView.startsWith("replay:") ? activeView.slice(7) : null;
  const replayMeeting = replayMeetingId ? meetings.find((m) => m.id === replayMeetingId) ?? null : null;

  return (
    <LmsCourseLayout
      courseTitle={liveData?.training?.training_name || course.formation_configs?.formation_name || course.title}
      learnerEmail={email}
      progressLabel={showProgress ? `${allLessons.filter(l => regularModuleIds.has(l.module_id) && completedIds.has(l.id)).length}/${totalRegularLessons}` : undefined}
      isPreview={isPreview}
      editHref={isPreview && courseId ? `/lms/${courseId}/home/builder` : undefined}
      sidebar={(closeSidebar) => (
        <CourseHomeSidebar
          courseTitle={course.title}
          courseId={courseId ?? ""}
          email={email}
          isPreview={isPreview}
          modules={regularModules}
          moduleStatuses={moduleStatuses}
          lessonCountByModule={lessonCountByModule}
          lessonsDoneByModule={lessonsDoneByModule}
          lessonsByModule={lessonsByModule}
          completedLessonIds={completedIds}
          activeLessonId={null}
          communityPreviewCount={course.community_preview_count ?? 2}
          meetings={meetings}
          showNextLive={course.home_config?.show_next_live !== false}
          showCommunity={course.home_config?.show_community !== false}
          showProgress={showProgress}
          activeView={activeView}
          onModuleClick={(id) => { handleModuleClick(id); closeSidebar(); }}
          onViewChange={(v) => { setActiveView(v); closeSidebar(); }}
        />
      )}
    >
          {/* Back button for non-home views */}
          {activeView !== "home" && (
            <div className="px-6 sm:px-10 lg:px-12 pt-7">
              <button
                onClick={() => setActiveView("home")}
                className="flex items-center gap-1.5 text-sm font-medium px-3 py-1.5 rounded-full border transition-all hover:bg-black/5"
                style={{ borderColor: "rgba(16,24,32,0.15)", color: "var(--st-ink-muted)", fontFamily: "inherit", background: "var(--st-white)" }}
              >
                <ArrowLeft size={13} />
                Accueil du cours
              </button>
            </div>
          )}

          <div className="academy-content academy-home-content">
            {activeView === "home" && (
              <>
                <HeroSection
                  course={course}
                  completionPct={completionPct}
                  onContinue={handleContinue}
                  copy={homeCopy}
                  resumeLessonTitle={resumeLessonTitle}
                />
                {visibleDashboardBlocks > 0 && (
                <div className="academy-home-overview">
                  {showProgress && (
                    <ProgressCard
                      completionPct={completionPct}
                      completedLessons={allLessons.filter((l) => regularModuleIds.has(l.module_id) && completedIds.has(l.id)).length}
                      totalLessons={totalRegularLessons}
                      completedModules={completedModulesCount}
                      totalModules={regularModules.length}
                    />
                  )}
                  {showNextLiveCard && (
                    <LiveCard
                      meeting={currentOrNextMeeting}
                      onViewCalendar={() => setActiveView("calendar")}
                    />
                  )}
                  {homeCopy.showStartTips && <HomeIntroBox config={course.home_config} />}
                </div>
                )}
                {courseId && (
                  <NewsletterOptInCard
                    courseId={courseId}
                    email={email}
                    enabled={!isPreview && !!sessionEmail && sessionEmail === email && course.access_type === "gratuit" && course.brevo_list_id != null}
                  />
                )}
                {homePhase === "after" && (
                  <nav className="academy-home-after" aria-label="Après la formation">
                    {hasReplays && <Button variant="ghost" className="academy-text-link" onClick={() => setActiveView("calendar")}>Revoir les lives</Button>}
                    <a className="academy-text-link" href={communityHref({ section: "mes-formations" })}>Votre attestation et votre avis sur la formation</a>
                    <a className="academy-text-link" href={communityHref({ section: "formations-recommandees" })}>Pour aller plus loin</a>
                  </nav>
                )}
                <InfoCardsGrid config={course.home_config} />
                {showCommunityCard && <section className="academy-home-community"><CommunitySidebarPreview email={email} courseId={courseId} isPreview={isPreview} /></section>}
              </>
            )}

            {activeView === "calendar" && (
              isPreview && adminSessions.length > 0 ? (
                <div className="space-y-10">
                  <div className="rounded-xl border border-dashed p-3 text-xs" style={{ borderColor: "rgba(16,24,32,0.15)", color: "var(--st-ink-muted)", background: "rgba(255,209,0,0.08)" }}>
                    Vue admin · {adminSessions.length} session{adminSessions.length > 1 ? "s" : ""} de formation en cours ou à venir liée{adminSessions.length > 1 ? "s" : ""} à cet e-learning.
                  </div>
                  {adminSessions.map((s) => (
                    <div key={s.training.id} className="space-y-3">
                      <div className="flex items-center justify-between gap-3 flex-wrap">
                        <h3 className="text-base font-bold" style={{ color: "var(--st-ink)" }}>{s.training.training_name}</h3>
                        <a
                          href={`/formations/${s.training.id}`}
                          className="text-xs underline"
                          style={{ color: "var(--st-ink-muted)" }}
                        >
                          Ouvrir la formation
                        </a>
                      </div>
                      <CalendarView
                        liveData={{ training: s.training, meetings: s.meetings }}
                        onReplay={(id) => setActiveView(`replay:${id}`)}
                      />
                    </div>
                  ))}
                </div>
              ) : (
                liveData && (
                  <CalendarView
                    liveData={liveData}
                    onReplay={(id) => setActiveView(`replay:${id}`)}
                  />
                )
              )
            )}

            {replayMeeting && (
              <ReplayView meeting={replayMeeting} />
            )}
          </div>
    </LmsCourseLayout>
  );
}
