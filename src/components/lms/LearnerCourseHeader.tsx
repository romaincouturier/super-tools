import { communityHref } from "@/lib/learnerLinks";
import { useEffect, useRef, useState } from "react";
import { normalizeEmail } from "@/lib/stringUtils";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import {
  BookOpen, ChevronDown, HelpCircle, LogOut, Menu, Shield, Sparkles, User,
} from "lucide-react";
import SupertiltLogo from "@/components/SupertiltLogo";
import LearnerNotificationBell from "@/components/learner/portal/LearnerNotificationBell";
import { Button } from "@/components/ui/button";
import { useConfirm } from "@/hooks/useConfirm";
import { supabase } from "@/integrations/supabase/client";


/**
 * Shared learner header used by both the course home page and the lesson
 * player. Keeps both screens visually identical (logo, breadcrumb, sidebar
 * toggle, account menu).
 */
export default function LearnerCourseHeader({
  courseTitle,
  learnerEmail,
  isPreview,
  onToggleSidebar,
  editHref,
  progressLabel,
  sidebarOpen,
}: {
  progressLabel?: string;
  sidebarOpen?: boolean;
  courseTitle: string;
  learnerEmail: string;
  isPreview: boolean;
  onToggleSidebar: () => void;
  /** Admin-only "Éditer" shortcut (e.g. home builder URL). */
  editHref?: string;
}) {
  const [notifOpen, setNotifOpen] = useState(false);
  return (
    <header className="academy-header">
      <a href={learnerEmail && !isPreview ? "/espace-apprenant" : "/lms"}
        className="academy-brand" aria-label="SuperTilt Academy · Mes formations" title="Mes formations">
        <SupertiltLogo className="h-8 sm:h-9" />
        <span>Academy</span>
      </a>
      <nav aria-label="Fil d’Ariane" className="academy-breadcrumb">
        <a href="/espace-apprenant/mes-formations">Mes formations</a>
        <span aria-hidden="true">/</span><span>{courseTitle}</span>
      </nav>
      <Button variant="ghost" onClick={onToggleSidebar} className="academy-summary-toggle"
        aria-expanded={sidebarOpen} aria-label={`Sommaire${progressLabel ? ` · ${progressLabel}` : ""}`}>
        <Menu size={18} /><span>Sommaire</span>{progressLabel && <span className="academy-summary-progress">{progressLabel}</span>}
      </Button>
      <div className="flex-1 lg:hidden" />
      <div className="flex items-center gap-2 shrink-0">
        <AdminBackLink />


        {/* Même cloche que l'espace apprenant, avec son compteur. */}
        {learnerEmail && !isPreview && <LearnerNotificationBell email={learnerEmail} open={notifOpen} onOpenChange={setNotifOpen} />}

        <LearnerAccountMenu learnerEmail={learnerEmail} isPreview={isPreview} />
      </div>
    </header>
  );
}

export function AdminBackLink() {
  const [isAdmin, setIsAdmin] = useState(false);
  const { courseId, lessonId } = useParams<{ courseId?: string; lessonId?: string }>();
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      const { data } = await supabase
        .from("profiles")
        .select("user_id")
        .eq("user_id", user.id)
        .maybeSingle();
      if (!cancelled && data) setIsAdmin(true);
    })();
    return () => { cancelled = true; };
  }, []);
  if (!isAdmin) return null;
  const href = courseId
    ? (lessonId
        ? `/lms/${courseId}/lesson/${lessonId}/builder`
        : `/lms/${courseId}/home/builder`)
    : "/dashboard";
  return (
    <a
      href={href}
      className="hidden md:inline-flex items-center gap-1.5 mr-2"
      style={{
        padding: "6px 12px", borderRadius: 10,
        background: "rgba(16,24,32,0.06)", color: "#101820",
        fontWeight: 600, fontSize: "0.8125rem",
        textDecoration: "none", flexShrink: 0,
      }}
      title="Revenir à l'édition du e-learning"
    >
      <Shield size={14} />
      Revenir à l'édition
    </a>
  );
}


function getLearnerInitials(email: string): string {
  if (!email) return "?";
  const name = email.split("@")[0];
  const parts = name.split(/[._-]/);
  if (parts.length >= 2 && parts[0] && parts[1])
    return (parts[0][0] + parts[1][0]).toUpperCase();
  return name.slice(0, 2).toUpperCase();
}

const PORTAL_SECTION_SLUGS: Record<string, string> = {
  compte: "mon-compte",
  formations: "mes-formations",
  recommandees: "formations-recommandees",
  aide: "aide",
};

export function LearnerAccountMenu({
  learnerEmail,
  isPreview,
}: {
  learnerEmail: string;
  isPreview: boolean;
}) {
  const navigate = useNavigate();
  const { courseId } = useParams<{ courseId?: string }>();
  const [searchParams] = useSearchParams();
  const [open, setOpen] = useState(false);
  const [fallbackEmail, setFallbackEmail] = useState("");
  const [profileName, setProfileName] = useState("");
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [nameInitials, setNameInitials] = useState("");
  const ref = useRef<HTMLDivElement>(null);
  const { confirm, ConfirmDialog } = useConfirm();

  useEffect(() => {
    let cancelled = false;
    (async () => {
      let email = learnerEmail;
      if (!email) {
        const { data: { user } } = await supabase.auth.getUser();
        email = normalizeEmail(user?.email) ?? "";
        if (!cancelled) setFallbackEmail(email);
      }
      if (!email) return;
      const { data } = await supabase
        .from("learner_profiles")
        .select("first_name, last_name, photo_url")
        .eq("email", email)
        .maybeSingle();
      const name = [data?.first_name, data?.last_name].filter(Boolean).join(" ").trim();
      if (!cancelled && name) setProfileName(name);
      if (!cancelled) {
        setPhotoUrl(data?.photo_url ?? null);
        setNameInitials(`${data?.first_name?.[0] ?? ""}${data?.last_name?.[0] ?? ""}`.toUpperCase()); // demo-safe: initiales du compte connecté, dans son propre en-tête
      }
    })();
    return () => { cancelled = true; };
  }, [learnerEmail]);

  useEffect(() => {
    const handle = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", handle);
    return () => document.removeEventListener("mousedown", handle);
  }, []);

  const handleLogout = async () => {
    setOpen(false);
    const confirmed = await confirm({
      title: "Se déconnecter",
      description: "Êtes-vous sûr de vouloir vous déconnecter ?",
      variant: "destructive",
    });
    if (confirmed) {
      sessionStorage.removeItem("learner_email");
      await supabase.auth.signOut();
      navigate("/apprenant/connexion");
    }
  };

  const portalItems = [
    { label: "Mon compte", icon: User, section: "compte" },
    { label: "Mes formations", icon: BookOpen, section: "formations" },
    { label: "Mes formations recommandées", icon: Sparkles, section: "recommandees" },
    { label: "Aide", icon: HelpCircle, section: "aide" },
  ];

  // Le lecteur public reçoit l'adresse par l'URL ; ouvert depuis l'espace, il
  // ne l'a pas. La session prend alors le relais : un apprenant connecté ne
  // doit jamais être salué « Administrateur ».
  const effectiveEmail = learnerEmail || fallbackEmail;
  // Même avatar que l'espace apprenant : photo si elle existe, sinon initiales du nom.
  const initials = nameInitials || getLearnerInitials(effectiveEmail);
  const displayName = profileName || (effectiveEmail ? effectiveEmail.split("@")[0] : "Mon compte");

  const goToPortalSection = (section: string) => {
    const slug = PORTAL_SECTION_SLUGS[section] ?? "tableau-de-bord";
    window.location.href = communityHref({ section: slug, fromCourse: isPreview ? courseId : null });
  };

  return (
    <>
      <ConfirmDialog />
      <div ref={ref} className="relative">
        <button
          onClick={() => setOpen((v) => !v)}
          className="flex items-center gap-2 rounded-xl px-2 py-1 transition-all hover:bg-black/[0.04] active:bg-black/[0.07]"
          style={{ fontFamily: "inherit" }}
          aria-label="Mon compte"
          aria-haspopup="menu"
          aria-expanded={open}
        >
          <div
            className="w-9 h-9 rounded-full overflow-hidden flex items-center justify-center text-xs font-bold shrink-0 select-none"
            style={{ background: "var(--st-ink-08)", color: "var(--st-ink)" }}
          >
            {photoUrl ? <img src={photoUrl} alt="" className="w-full h-full object-cover" /> : initials}
          </div>
          <div className="hidden sm:block text-left">
            <p className="text-[11px] leading-none mb-0.5" style={{ color: "var(--st-ink-muted)" }}>Bonjour</p>
            <p className="text-sm font-semibold leading-none truncate max-w-[140px]" style={{ color: "var(--st-ink)" }}>
              {displayName}
            </p>
          </div>
          <ChevronDown
            size={14}
            className="hidden sm:block shrink-0 transition-transform duration-200"
            style={{
              color: "var(--st-ink-muted)",
              transform: open ? "rotate(180deg)" : "rotate(0deg)",
            }}
          />
        </button>

        {open && (
          <div
            className="absolute right-0 top-full mt-2 z-50"
            style={{
              width: 240,
              background: "#ffffff",
              border: "1px solid rgba(16,24,32,0.08)",
              borderRadius: 16,
              boxShadow: "0 8px 32px rgba(16,24,32,0.12), 0 2px 8px rgba(16,24,32,0.06)",
              overflow: "hidden",
            }}
          >
            <div className="py-1.5">
              {portalItems.map(({ label, icon: Icon, section }) => (
                <button
                  key={section}
                  onClick={() => { setOpen(false); void goToPortalSection(section); }}
                  className="w-full flex items-center gap-3 text-sm text-left transition-colors hover:bg-black/[0.04]"
                  style={{ color: "var(--st-ink)", fontFamily: "inherit", padding: "10px 16px" }}
                >
                  <Icon size={16} strokeWidth={1.75} style={{ color: "var(--st-ink-muted)", flexShrink: 0 }} />
                  {label}
                </button>
              ))}
            </div>
            {!isPreview && (
              <div style={{ borderTop: "1px solid rgba(16,24,32,0.08)" }} className="py-1.5">
                <button
                  onClick={handleLogout}
                  className="w-full flex items-center gap-3 text-sm text-left transition-colors hover:bg-red-50"
                  style={{ color: "#dc2626", fontFamily: "inherit", padding: "10px 16px" }}
                >
                  <LogOut size={16} strokeWidth={1.75} style={{ color: "#dc2626", flexShrink: 0 }} />
                  Se déconnecter
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </>
  );
}
