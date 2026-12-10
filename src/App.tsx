import { Suspense } from "react";
import RequireLearnerSession from "@/components/auth/RequireLearnerSession";
import { lazyWithRetry as lazy } from "@/lib/lazyWithRetry";
import * as Sentry from "@sentry/react";
import { AppErrorFallback } from "@/components/AppErrorFallback";
import { useSentryInit } from "@/hooks/useSentryInit";
import { reportHandledError } from "@/lib/sentry";
import { isExpectedAcademyAccountError } from "@/services/academyAccount";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider, QueryCache, MutationCache } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { Spinner } from "@/components/ui/spinner";
import { ChatbotProvider } from "@/components/chatbot/ChatbotProvider";
import { DemoModeProvider } from "@/contexts/DemoModeContext";
import { PageViewTracker } from "@/components/PageViewTracker";
import { RouteErrorBoundary } from "@/components/RouteErrorBoundary";
import SettingsCommandDialog from "@/components/SettingsCommandDialog";
import { RequireStaff } from "@/components/RequireStaff";
import { RequireLearner } from "@/components/RequireLearner";
import { RedirectKeepQuery } from "@/components/RedirectKeepQuery";
import { FolderKanban, Zap } from "lucide-react";
import { SessionProvider } from "@/contexts/SessionProvider";
import "@/i18n";
import { registerToast } from "@/lib/offlineMutationGuard";
import { toast } from "@/hooks/use-toast";

// Wire toast into offlineGuard (avoids lib → hooks circular dependency)
registerToast(toast);
import OfflineBanner from "@/components/OfflineBanner";

// Lazy load all pages with retry for chunk-load resilience
const CertificateGenerator = lazy(() => import("./pages/CertificateGenerator"));
const MicroDevis = lazy(() => import("./pages/MicroDevis"));
const Historique = lazy(() => import("./pages/Historique"));
const Parametres = lazy(() => import("./pages/Parametres"));
const Formations = lazy(() => import("./pages/Formations"));
const BPFReport = lazy(() => import("./pages/BPFReport"));
const FormationCreate = lazy(() => import("./pages/FormationCreate"));
const FormationEdit = lazy(() => import("./pages/FormationEdit"));
const FormationDetail = lazy(() => import("./pages/FormationDetail"));
const Questionnaire = lazy(() => import("./pages/Questionnaire"));
const Evaluation = lazy(() => import("./pages/Evaluation"));
const SponsorEvaluation = lazy(() => import("./pages/SponsorEvaluation"));
const ParticipantColdEvaluation = lazy(() => import("./pages/ParticipantColdEvaluation"));
const Evaluations = lazy(() => import("./pages/Evaluations"));
const FormulaireRedirect = lazy(() => import("./pages/FormulaireRedirect"));
const Ameliorations = lazy(() => import("./pages/Ameliorations"));
const Ideas = lazy(() => import("./pages/Ideas"));
const PolitiqueConfidentialite = lazy(() => import("./pages/PolitiqueConfidentialite"));
const Auth = lazy(() => import("./pages/Auth"));
const OAuthConsent = lazy(() => import("./pages/OAuthConsent"));
const ResetPassword = lazy(() => import("./pages/ResetPassword"));
const ForcePasswordChange = lazy(() => import("./pages/ForcePasswordChange"));
const Emargement = lazy(() => import("./pages/Emargement"));
const SignatureDevis = lazy(() => import("./pages/SignatureDevis"));
const SignatureConvention = lazy(() => import("./pages/SignatureConvention"));
const SignatureAttestation = lazy(() => import("./pages/SignatureAttestation"));
const Attestations = lazy(() => import("./pages/Attestations"));
const SignatureLocation = lazy(() => import("./pages/SignatureLocation"));
const ProposerMonJeu = lazy(() => import("./pages/ProposerMonJeu"));
const SignerContratDistribution = lazy(() => import("./pages/SignerContratDistribution"));
const AuthorOnboardingDetail = lazy(() => import("./pages/AuthorOnboardingDetail"));
const ContentBoard = lazy(() => import("./pages/ContentBoard"));
const Dashboard = lazy(() => import("./pages/Dashboard"));
const BesoinsParticipants = lazy(() => import("./pages/BesoinsParticipants"));
const TrainingSummary = lazy(() => import("./pages/TrainingSummary"));
const TrainingSupportPage = lazy(() => import("./pages/TrainingSupportPage"));
const ChatbotAdmin = lazy(() => import("./pages/ChatbotAdmin"));
const InboundEmails = lazy(() => import("./pages/InboundEmails"));
const AvisADemander = lazy(() => import("./pages/AvisADemander"));
const Crm = lazy(() => import("./pages/Crm"));
const CrmReports = lazy(() => import("./pages/CrmReports"));
const CrmNocrmImport = lazy(() => import("./pages/CrmNocrmImport"));
const CrmTenders = lazy(() => import("./pages/CrmTenders"));
const Missions = lazy(() => import("./pages/Missions"));
const MissionSummary = lazy(() => import("./pages/MissionSummary"));
const SurveyPublic = lazy(() => import("./pages/SurveyPublic"));
const TrainingSurveyResponse = lazy(() => import("./pages/TrainingSurveyResponse"));
const OKR = lazy(() => import("./pages/OKR"));
const MediaLibrary = lazy(() => import("./pages/MediaLibrary"));
const Events = lazy(() => import("./pages/Events"));
const EventCreate = lazy(() => import("./pages/EventCreate"));
const EventDetail = lazy(() => import("./pages/EventDetail"));
const EventEdit = lazy(() => import("./pages/EventEdit"));
const Monitoring = lazy(() => import("./pages/Monitoring"));
const FailedEmails = lazy(() => import("./pages/FailedEmails"));
const ArenaSetup = lazy(() => import("./pages/ArenaSetup"));
const ArenaDiscussion = lazy(() => import("./pages/ArenaDiscussion"));
const ArenaResults = lazy(() => import("./pages/ArenaResults"));
const Catalogue = lazy(() => import("./pages/Catalogue"));
const ReclamationPublic = lazy(() => import("./pages/ReclamationPublic"));
const TrainerEvaluation = lazy(() => import("./pages/TrainerEvaluation"));
const Reclamations = lazy(() => import("./pages/Reclamations"));
const Signalements = lazy(() => import("./pages/Signalements"));
const RegistreRisques = lazy(() => import("./pages/RegistreRisques"));
const AuditBlanc = lazy(() => import("./pages/AuditBlanc"));
const Support = lazy(() => import("./pages/Support"));
const QuoteWorkflowPage = lazy(() => import("./pages/QuoteWorkflow"));
const NotFound = lazy(() => import("./pages/NotFound"));
const Admin = lazy(() => import("./pages/Admin"));
const Landing = lazy(() => import("./pages/Landing"));
const AcademySignup = lazy(() => import("./pages/AcademySignup"));
const AcademyCourseSelection = lazy(() => import("./pages/AcademyCourseSelection"));
const Signup = lazy(() => import("./pages/Signup"));
const Onboarding = lazy(() => import("./pages/Onboarding"));
const Connexion = lazy(() => import("./pages/Connexion"));
const ConnexionMotDePasseOublie = lazy(() => import("./pages/ConnexionMotDePasseOublie"));
const ConnexionReinitialisation = lazy(() => import("./pages/ConnexionReinitialisation"));
const ConnexionDefinirMotDePasse = lazy(() => import("./pages/ConnexionDefinirMotDePasse"));
const CompteSansAcces = lazy(() => import("./pages/CompteSansAcces"));
const LearnerPortal = lazy(() => import("./pages/LearnerPortal"));
const AiTools = lazy(() => import("./pages/AiTools"));
const LmsCourses = lazy(() => import("./pages/LmsCourses"));
const LmsCourseEntry = lazy(() => import("./pages/LmsCourseEntry"));
const LmsMessages = lazy(() => import("./pages/LmsMessages"));
const LmsCommunities = lazy(() => import("./pages/LmsCommunities"));
const LmsCommunityAdmin = lazy(() => import("./pages/LmsCommunityAdmin"));
const LmsCoursePlayer = lazy(() => import("./pages/LmsCoursePlayer"));
const LmsCourseHomePage = lazy(() => import("./pages/LmsCourseHomePage"));
const LmsCourseHomeBuilderPage = lazy(() => import("./pages/LmsCourseHomeBuilderPage"));
const LmsDeposits = lazy(() => import("./pages/LmsDeposits"));
const LmsLearners = lazy(() => import("./pages/LmsLearners"));
const LmsFaq = lazy(() => import("./pages/LmsFaq"));
const LmsGroupMatching = lazy(() => import("./pages/LmsGroupMatching"));
const ElearningIntegrations = lazy(() => import("./pages/ElearningIntegrations"));
const LessonBuilderPage = lazy(() => import("./pages/LessonBuilderPage"));
const Reseau = lazy(() => import("./pages/Reseau"));
const Watch = lazy(() => import("./pages/Watch"));
const ProjectBoardPage = lazy(() => import("./pages/ProjectBoardPage"));
const WebAnalytics = lazy(() => import("./pages/WebAnalytics"));
const Finances = lazy(() => import("./pages/Finances"));
const AdminArchives = lazy(() => import("./pages/AdminArchives"));
const Transcripts = lazy(() => import("./pages/Transcripts"));
const Temoignages = lazy(() => import("./pages/Temoignages"));
const Perles = lazy(() => import("./pages/Perles"));
const SocialContentsPage = lazy(() => import("./pages/SocialContentsPage"));
const Dropshipping = lazy(() => import("./pages/Dropshipping"));
const PictoDico = lazy(() => import("./pages/PictoDico"));
const TimeTracker = lazy(() => import("./pages/TimeTracker"));
const SupertiltOrders = lazy(() => import("./pages/SupertiltOrders"));
const WoocommerceInbox = lazy(() => import("./pages/WoocommerceInbox"));
const PartnerPortal = lazy(() => import("./pages/PartnerPortal"));
const GoogleDriveCallback = lazy(() => import("./pages/GoogleDriveCallback"));
const GoogleCalendarCallback = lazy(() => import("./pages/GoogleCalendarCallback"));
const GoogleCallback = lazy(() => import("./pages/GoogleCallback"));
const BookPage = lazy(() => import("./pages/Book"));
const BookAlbumPage = lazy(() => import("./pages/BookAlbumPage"));
const BookPublicPage = lazy(() => import("./pages/BookPublicPage"));
const SupertiltConfirmationEnvoi = lazy(() => import("./pages/SupertiltConfirmationEnvoi"));

// In-memory query client only — no IndexedDB persistence.
// Persisting the cache caused stale UIs ("vieille interface") on returning visits.
// Erreurs transitoires PostgREST (schema cache pas encore chargé) : on retente
// silencieusement au lieu de remonter une erreur à l'utilisateur / Sentry.
const isTransientSchemaCacheError = (error: unknown): boolean => {
  const e = error as { code?: string; message?: string } | null;
  if (!e) return false;
  return e.code === "PGRST002" || (e.message ?? "").includes("schema cache");
};

const isPermissionDeniedError = (error: unknown): boolean => {
  const e = error as { code?: string } | null;
  return e?.code === "42501";
};

const queryClient = new QueryClient({
  // Règle [037] : toute erreur de query/mutation remonte à Sentry, même si
  // elle est ensuite absorbée par un toast local.
  queryCache: new QueryCache({
    onError: (error, query) => {
      if (isTransientSchemaCacheError(error)) return;
      reportHandledError(error, { queryKey: query.queryKey });
    },
  }),
  mutationCache: new MutationCache({
    onError: (error, _variables, _context, mutation) => {
      if (isTransientSchemaCacheError(error)) return;
      if (isExpectedAcademyAccountError(error)) return;
      reportHandledError(error, { mutationKey: mutation.options.mutationKey });
    },
  }),
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60 * 5, // 5 minutes
      gcTime: 1000 * 60 * 30, // 30 minutes
      refetchOnWindowFocus: false,
      retry: (failureCount, error) =>
        isPermissionDeniedError(error)
          ? false
          : isTransientSchemaCacheError(error)
            ? failureCount < 5
            : failureCount < 3,
      retryDelay: (attempt) => Math.min(1000 * 2 ** attempt, 8000),
    },
  },
});



// Loading fallback component
const PageLoader = () => (
  <div className="min-h-screen flex items-center justify-center bg-background">
    <Spinner size="lg" className="text-primary" />
  </div>
);

const App = () => {
  useSentryInit();
  return (
  <Sentry.ErrorBoundary fallback={({ resetError }) => <AppErrorFallback resetError={resetError} />}>
  <QueryClientProvider client={queryClient}>
    <DemoModeProvider>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <OfflineBanner />
      <BrowserRouter>
        <SessionProvider>
        <PageViewTracker />
        <SettingsCommandDialog />
        <Suspense fallback={<PageLoader />}>
          <RouteErrorBoundary>
            <Routes>
              {/* Public routes — no auth required */}
              <Route path="/" element={<Landing />} />
              <Route path="/academy/inscription" element={<AcademySignup />} />
              <Route path="/academy/choisir-mes-formations" element={<AcademyCourseSelection />} />
              <Route path="/auth" element={<Auth />} />
              <Route path="/.lovable/oauth/consent" element={<OAuthConsent />} />
              <Route path="/signup" element={<Signup />} />
              <Route path="/onboarding" element={<Onboarding />} />
              <Route path="/reset-password" element={<ResetPassword />} />
              <Route path="/force-password-change" element={<ForcePasswordChange />} />
              <Route path="/politique-confidentialite" element={<PolitiqueConfidentialite />} />
              {/* Connexion apprenant (lot 2) */}
              <Route path="/connexion" element={<Connexion />} />
              <Route path="/connexion/mot-de-passe-oublie" element={<ConnexionMotDePasseOublie />} />
              <Route path="/connexion/reinitialisation" element={<ConnexionReinitialisation />} />
              <Route path="/connexion/definir-mot-de-passe" element={<ConnexionDefinirMotDePasse />} />
              <Route path="/compte-sans-acces" element={<CompteSansAcces />} />
              {/* Learner portal — anciennes URL conservées et redirigées */}
              <Route path="/apprenant" element={<Navigate to="/connexion" replace />} />
              {/* Ancien lien magique : plus de jeton à échanger, on renvoie à la
                  connexion plutôt que de laisser un vieux lien reçu par email
                  tomber sur la page "introuvable" (jamais de cul-de-sac). */}
              <Route path="/apprenant/connexion" element={<Navigate to="/connexion" replace />} />
              <Route path="/connexion/lien" element={<Navigate to="/connexion" replace />} />
              <Route path="/apprenant/reset-password" element={<Navigate to="/connexion/reinitialisation" replace />} />
              <Route element={<RequireLearner />}>
                <Route path="/espace-apprenant" element={<Navigate to="/espace-apprenant/tableau-de-bord" replace />} />
                <Route path="/espace-apprenant/:section" element={<LearnerPortal />} />
              </Route>
              {/* LMS course player — accessible by learners and staff */}
              <Route path="/lms/:courseId/player" element={<RequireLearnerSession><LmsCoursePlayer /></RequireLearnerSession>} />
              <Route path="/lms/:courseId/home" element={<RequireLearnerSession><LmsCourseHomePage /></RequireLearnerSession>} />
              {/* Public token-based forms */}
              <Route path="/questionnaire/:token" element={<Questionnaire />} />
              <Route path="/evaluation/:token" element={<Evaluation />} />
              <Route path="/evaluation-commanditaire/:token" element={<SponsorEvaluation />} />
              <Route path="/evaluation-a-froid/:token" element={<ParticipantColdEvaluation />} />
              <Route path="/evaluation-formateur/:token" element={<TrainerEvaluation />} />
              <Route path="/formulaire/besoins" element={<FormulaireRedirect />} />
              <Route path="/formulaire/evaluation" element={<FormulaireRedirect />} />
              <Route path="/emargement/:token" element={<Emargement />} />
              <Route path="/signature-devis/:token" element={<SignatureDevis />} />
              <Route path="/signature-convention/:token" element={<SignatureConvention />} />
              <Route path="/signature-location/:token" element={<SignatureLocation />} />
              <Route path="/attestation/:token" element={<SignatureAttestation />} />
              <Route path="/proposer-mon-jeu/:token" element={<ProposerMonJeu />} />
              <Route path="/signer-contrat/:token" element={<SignerContratDistribution />} />
              <Route path="/reclamation/:token" element={<ReclamationPublic />} />
              <Route path="/partenaire/:token" element={<PartnerPortal />} />
              {/* Public participant pages */}
              <Route path="/formation-info/:trainingId" element={<TrainingSummary />} />
              <Route path="/formation-support/:trainingId" element={<TrainingSupportPage />} />
              <Route path="/formation-support/:trainingId/lms/:courseId" element={<RequireLearnerSession><LmsCoursePlayer /></RequireLearnerSession>} />
              <Route path="/mission-info/:missionId" element={<MissionSummary />} />
              <Route path="/sondage/:token" element={<SurveyPublic />} />
              <Route path="/sondage-formation/:token" element={<TrainingSurveyResponse />} />
              {/* Book public share */}
              <Route path="/book/share/:token" element={<BookPublicPage />} />
              {/* SuperTilt shipment confirmation status page (target of edge function redirect) */}
              <Route path="/supertilt/confirmation-envoi" element={<SupertiltConfirmationEnvoi />} />
              {/* OAuth callbacks */}
              <Route path="/google/callback" element={<GoogleCallback />} />
              <Route path="/google-drive/callback" element={<GoogleDriveCallback />} />
              <Route path="/google-calendar/callback" element={<GoogleCalendarCallback />} />

              {/* Back-office routes — staff only, learners redirected to /espace-apprenant */}
              <Route element={<RequireStaff />}>
                <Route path="/dashboard" element={<Dashboard />} />
                <Route path="/agent" element={<Navigate to="/dashboard" replace />} />
                <Route path="/certificates" element={<CertificateGenerator />} />
                <Route path="/micro-devis" element={<MicroDevis />} />
                <Route path="/historique" element={<Historique />} />
                <Route path="/parametres" element={<Parametres />} />
                <Route path="/formations" element={<Formations />} />
                <Route path="/formations/new" element={<FormationCreate />} />
                <Route path="/formations/bpf" element={<BPFReport />} />
                <Route path="/formations/:id" element={<FormationDetail />} />
                <Route path="/formations/:id/edit" element={<FormationEdit />} />
                <Route path="/besoins" element={<BesoinsParticipants />} />
                <Route path="/evaluations" element={<Evaluations />} />
                <Route path="/ameliorations" element={<Ameliorations />} />
                <Route path="/ideas" element={<Ideas />} />
                <Route path="/supertilt-fr" element={<Navigate to="/supertilt-fr/newsletter" replace />} />
                <Route path="/supertilt-fr/newsletter" element={<ContentBoard />} />
                <Route path="/supertilt-fr/transcripts" element={<Transcripts />} />
                <Route path="/supertilt-fr/temoignages" element={<Temoignages />} />
                <Route path="/supertilt-fr/perles" element={<Perles />} />
                <Route path="/supertilt-fr/contenus-sociaux" element={<SocialContentsPage />} />
                <Route path="/supertilt-fr/projets" element={<ProjectBoardPage board="site" title="Projets supertilt.fr" icon={FolderKanban} />} />
                <Route path="/contenu" element={<RedirectKeepQuery to="/supertilt-fr/newsletter" />} />
                <Route path="/chatbot-admin" element={<ChatbotAdmin />} />
                <Route path="/emails" element={<InboundEmails />} />
                <Route path="/avis-a-demander" element={<AvisADemander />} />
                <Route path="/emails-a-valider" element={<Navigate to="/avis-a-demander" replace />} />
                <Route path="/emails-erreur" element={<FailedEmails />} />
                <Route path="/web-analytics" element={<WebAnalytics />} />
                <Route path="/crm" element={<Crm />} />
                <Route path="/crm/card/:cardId" element={<Crm />} />
                <Route path="/crm/reports" element={<CrmReports />} />
                <Route path="/crm/import-nocrm" element={<CrmNocrmImport />} />
                <Route path="/crm/marches-publics" element={<CrmTenders />} />
                <Route path="/attestations" element={<Attestations />} />
                <Route path="/missions" element={<Missions />} />
                <Route path="/missions/:missionId" element={<Missions />} />
                <Route path="/okr" element={<OKR />} />
                <Route path="/medias" element={<MediaLibrary />} />
                <Route path="/events" element={<Events />} />
                <Route path="/events/new" element={<EventCreate />} />
                <Route path="/events/:id" element={<EventDetail />} />
                <Route path="/events/:id/edit" element={<EventEdit />} />
                <Route path="/monitoring" element={<Monitoring />} />
                <Route path="/catalogue" element={<Catalogue />} />
                <Route path="/ia" element={<AiTools />} />
                <Route path="/lms" element={<LmsCourses />} />
                <Route path="/lms/deposits" element={<LmsDeposits />} />
                <Route path="/lms/apprenants" element={<LmsLearners />} />
                <Route path="/lms/messages" element={<LmsMessages />} />
                <Route path="/lms/communautes" element={<LmsCommunities />} />
                <Route path="/lms/communautes/:courseId" element={<LmsCommunityAdmin />} />
                <Route path="/lms/faq" element={<LmsFaq />} />
                <Route path="/lms/binomes" element={<LmsGroupMatching />} />
                <Route path="/lms/integrations" element={<ElearningIntegrations />} />
                <Route path="/lms/:courseId" element={<LmsCourseEntry />} />
                <Route path="/lms/:courseId/home/builder" element={<LmsCourseHomeBuilderPage />} />
                <Route path="/lms/:courseId/lesson/:lessonId/builder" element={<LessonBuilderPage />} />
                <Route path="/arena" element={<ArenaSetup />} />
                <Route path="/arena/discussion" element={<ArenaDiscussion />} />
                <Route path="/arena/results" element={<ArenaResults />} />
                <Route path="/admin" element={<Admin />} />
                <Route path="/reclamations" element={<Reclamations />} />
                <Route path="/signalements" element={<Signalements />} />
                <Route path="/risques" element={<RegistreRisques />} />
                <Route path="/audit-blanc" element={<AuditBlanc />} />
                <Route path="/devis/:cardId" element={<QuoteWorkflowPage />} />
                <Route path="/support" element={<Support />} />
                <Route path="/reseau" element={<Reseau />} />
                <Route path="/veille" element={<Watch />} />
                <Route path="/projets-transverses" element={<ProjectBoardPage board="transverse" title="Projets transverses" icon={Zap} />} />
                <Route path="/supertilt" element={<RedirectKeepQuery to="/projets-transverses" />} />
                <Route path="/finances" element={<Finances />} />
                <Route path="/archives" element={<AdminArchives />} />
                <Route path="/transcripts" element={<RedirectKeepQuery to="/supertilt-fr/transcripts" />} />
                <Route path="/temoignages" element={<RedirectKeepQuery to="/supertilt-fr/temoignages" />} />
                <Route path="/dropshipping" element={<Navigate to="/commandes-jeux" replace />} />
                <Route path="/commandes-jeux" element={<SupertiltOrders />} />
                <Route path="/dropshipping/auteurs/:id" element={<AuthorOnboardingDetail />} />
                <Route path="/commandes/inbox" element={<WoocommerceInbox />} />
                <Route path="/pictodico" element={<PictoDico />} />
                <Route path="/time-tracker" element={<TimeTracker />} />
                <Route path="/book" element={<BookPage />} />
                <Route path="/book/album/:albumId" element={<BookAlbumPage />} />
              </Route>

              {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
              <Route path="*" element={<NotFound />} />
            </Routes>
          </RouteErrorBoundary>
        </Suspense>
        <ChatbotProvider />
        </SessionProvider>
      </BrowserRouter>
    </TooltipProvider>
    </DemoModeProvider>
  </QueryClientProvider>
  </Sentry.ErrorBoundary>
  );
};

export default App;
