/**
 * Ajouts aux listes Brevo, tracés dans `brevo_list_syncs` : une ligne par
 * personne et par cours (consentement) ou par personne (cliente), réservée
 * avant l'appel. Un échec reste en base avec son motif et est repris une fois
 * par jour (runDailyBrevoRetry) ; il ne remonte jamais jusqu'à l'inscription.
 * Une cliente en facilitation graphique n'entre jamais dans la liste d'un
 * cours gratuit de facilitation graphique : elle va dans la liste « Client·es »
 * et, si elle a accepté la newsletter, dans la liste newsletter (ligne
 * `newsletter`, une par personne). Un cours d'une autre expertise, ou sans
 * expertise, reste ouvert à tout le monde : liste du cours, rien d'autre.
 */
import { addConsentedContactToList, addExistingContactToList, type BrevoFetch, type BrevoOutcome } from "./brevo-contacts.ts";
import { ACADEMY_NEWSLETTER_CONSENT_TEXT, consentCoversNewsletter, parseBrevoListId, type NewsletterConsentOrigin } from "./academy-newsletter-consent.ts";
import { isGraphicFacilitationCustomer, isPaidGraphicFacilitation, loadCourseIsGraphicFacilitation, loadCustomerFacts, normalizeEmail } from "./graphic-facilitation-customer.ts";

export { isPaidGraphicFacilitation };

export const BREVO_PAID_CUSTOMERS_LIST_SETTING = "brevo_fg_customers_list_id";
export const BREVO_NEWSLETTER_LIST_SETTING = "brevo_newsletter_list_id";
/** Essais au total, le premier compris ; au-delà, l'ajout passe en échec définitif. */
export const BREVO_MAX_ATTEMPTS = 7;
export const BREVO_PERMANENT_STATUS = "failed_permanent";
const STALE_PROCESSING_MS = 10 * 60_000;
/** Repos d'une ligne jamais essayée, puis d'une ligne en échec : une reprise par jour, même si la tâche est rejouée. */
const PENDING_REST_MS = 5 * 60_000;
const FAILED_REST_MS = 6 * 60 * 60_000;
/** La reprise s'arrête avant la limite de durée de la fonction ; le reste attend le lendemain, sans essai compté. */
const DAILY_BUDGET_MS = 100_000;

export type BrevoSyncReason = "course_consent" | "paid_customer" | "newsletter";
export interface BrevoSyncRow {
  id: string;
  email: string;
  list_id: number;
  reason: BrevoSyncReason;
  course_id: string | null;
  status: string;
  attempts: number;
}
export interface BrevoSyncStore {
  /** Crée la ligne ; null si elle existe déjà (un seul ajout par personne et par cours). */
  insert(row: { email: string; list_id: number; reason: BrevoSyncReason; course_id: string | null }): Promise<BrevoSyncRow | null>;
  /** Réserve la ligne pour un essai (compté et daté) ; false si une autre exécution l'a prise. `listId` remplace la liste notée. */
  claim(row: BrevoSyncRow, listId?: number): Promise<boolean>;
  finish(id: string, outcome: BrevoSyncOutcome): Promise<void>;
  /** Clôt sans essai une ligne qui ne doit plus partir ; sans effet si une autre exécution l'a prise. */
  abandon(row: BrevoSyncRow, detail: string): Promise<void>;
  apiKey(): Promise<string | null>;
  firstName(email: string): Promise<string | null>;
  /**
   * Lignes à reprendre : jamais essayées, en échec, ou bloquées en cours. Jamais une ligne aboutie.
   * `includePermanent` (reprise volontaire d'un administrateur) ajoute les échecs définitifs.
   */
  due(limit: number, includePermanent?: boolean): Promise<BrevoSyncRow[]>;
}
export interface BrevoSyncOutcome {
  status: BrevoOutcome["status"] | typeof BREVO_PERMANENT_STATUS;
  detail: string;
}

// deno-lint-ignore no-explicit-any
export function supabaseBrevoStore(supabase: any): BrevoSyncStore {
  const columns = "id, email, list_id, reason, course_id, status, attempts";
  return {
    async insert(row) {
      const { data, error } = await supabase.from("brevo_list_syncs").insert(row).select(columns).maybeSingle();
      if (error?.code === "23505") return null;
      if (error) throw error;
      return data;
    },
    async claim(row, listId) {
      const now = new Date().toISOString();
      const { data, error } = await supabase.from("brevo_list_syncs")
        .update({ status: "processing", attempts: row.attempts + 1, updated_at: now, last_attempt_at: now, ...(listId ? { list_id: listId } : {}) })
        .eq("id", row.id).eq("status", row.status).eq("attempts", row.attempts).select("id");
      if (error) throw error;
      return (data?.length ?? 0) > 0;
    },
    async finish(id, outcome) {
      const now = new Date().toISOString();
      const failed = outcome.status === "failed" || outcome.status === BREVO_PERMANENT_STATUS;
      const { error } = await supabase.from("brevo_list_syncs")
        .update({
          status: outcome.status, detail: outcome.detail, updated_at: now,
          done_at: outcome.status === "failed" ? null : now, ...(failed ? { last_error: outcome.detail } : {}),
        })
        .eq("id", id);
      if (error) throw error;
    },
    async abandon(row, detail) {
      const now = new Date().toISOString();
      const { error } = await supabase.from("brevo_list_syncs")
        .update({ status: "skipped", detail, updated_at: now, done_at: now })
        .eq("id", row.id).eq("status", row.status).eq("attempts", row.attempts);
      if (error) throw error;
    },
    async apiKey() {
      const { data } = await supabase.from("app_settings").select("setting_value").eq("setting_key", "brevo_api_key").maybeSingle();
      return data?.setting_value?.trim() || null;
    },
    async firstName(email) {
      const { data } = await supabase.from("learner_profiles").select("first_name").eq("email", email).maybeSingle();
      return data?.first_name?.trim() || null;
    },
    async due(limit, includePermanent = false) {
      const before = (ms: number) => new Date(Date.now() - ms).toISOString();
      const filters = [
        `and(status.eq.pending,updated_at.lt.${before(PENDING_REST_MS)})`,
        `and(status.eq.failed,updated_at.lt.${before(FAILED_REST_MS)})`,
        `and(status.eq.processing,updated_at.lt.${before(STALE_PROCESSING_MS)})`,
        ...(includePermanent ? [`status.eq.${BREVO_PERMANENT_STATUS}`] : []),
      ];
      const { data, error } = await supabase.from("brevo_list_syncs").select(columns)
        .or(filters.join(","))
        .order("updated_at", { ascending: true }).order("id", { ascending: true }).limit(limit);
      if (error) throw error;
      return data ?? [];
    },
  };
}

/**
 * Un essai d'ajout pour une ligne réservée. Ne lève jamais : l'échec est écrit sur la ligne.
 * Un échec qui ne se corrige pas seul, ou le dernier essai permis, passe en échec définitif.
 */
export async function runBrevoSync(store: BrevoSyncStore, row: BrevoSyncRow, fetchImpl?: BrevoFetch, listId = row.list_id): Promise<BrevoSyncOutcome | null> {
  try {
    if (!(await store.claim(row, listId === row.list_id ? undefined : listId))) return null;
    row = { ...row, list_id: listId };
    let outcome: BrevoOutcome;
    try {
      const apiKey = await store.apiKey();
      if (!apiKey) outcome = { status: "failed", detail: "Clé API Brevo absente des paramètres" };
      else if (row.reason === "paid_customer") {
        outcome = await addExistingContactToList({ apiKey, email: row.email, listId: row.list_id, fetchImpl });
      } else {
        // Liste du cours ou newsletter : la personne a consenti, le contact peut être créé.
        outcome = await addConsentedContactToList({ apiKey, email: row.email, listId: row.list_id, firstName: await store.firstName(row.email), fetchImpl });
      }
    } catch (error) {
      outcome = { status: "failed", detail: error instanceof Error ? error.message : String(error) };
    }
    if (outcome.status === "failed") console.error(`[brevo] Ajout à la liste ${row.list_id} en échec (suivi ${row.id}) : ${outcome.detail}`);
    const final: BrevoSyncOutcome = {
      status: outcome.status === "failed" && (outcome.permanent || row.attempts + 1 >= BREVO_MAX_ATTEMPTS) ? BREVO_PERMANENT_STATUS : outcome.status,
      detail: outcome.detail,
    };
    await store.finish(row.id, final);
    return final;
  } catch (error) {
    console.error(`[brevo] Suivi ${row.id} non mis à jour :`, error);
    return null;
  }
}

// ── Reprise quotidienne ───────────────────────────────────────────────────────

export interface PermanentFailure {
  id: string; email: string; list_id: number; reason: BrevoSyncReason;
  attempts: number; last_attempt_at: string | null; last_error: string | null;
}
/** Ce qu'il faut savoir d'une personne pour choisir ses listes. */
export interface CustomerPorts {
  store: BrevoSyncStore;
  /** Liste « Client·es » actuelle ; null si elle n'est pas réglée. */
  customersListId(): Promise<number | null>;
  /** Liste newsletter actuelle ; null si elle n'est pas réglée. */
  newsletterListId(): Promise<number | null>;
  /** A-t-elle acheté ou suivi une formation payante de facilitation graphique (en ligne ou en session) ? */
  isCustomer(email: string): Promise<boolean>;
  /** Le cours gratuit relève-t-il de la facilitation graphique (cours, à défaut formation du catalogue liée) ? Seuls ces cours écartent les clientes. */
  isGraphicFacilitationCourse(courseId: string | null): Promise<boolean>;
}
export interface DailyRetryPorts extends CustomerPorts {
  /** Liste Brevo actuelle du cours ; null si aucune n'est renseignée. */
  courseListId(courseId: string | null): Promise<number | null>;
  /** La personne a-t-elle accepté la case pour ce cours (preuve enregistrée) ? */
  hasConsent(email: string, courseId: string | null): Promise<boolean>;
  /** A-t-elle accepté une case dont le texte affiché nomme la newsletter ? */
  hasNewsletterConsent(email: string): Promise<boolean>;
  /** Échecs définitifs pas encore signalés. */
  unreportedFailures(): Promise<PermanentFailure[]>;
  /** Signale les échecs par le canal interne ; true si le signalement est parti. */
  report(failures: PermanentFailure[]): Promise<boolean>;
  markReported(ids: string[]): Promise<void>;
}
export interface DailyRetryOptions {
  limit?: number;
  fetchImpl?: BrevoFetch;
  includePermanent?: boolean;
  now?: () => number;
}

/**
 * Reprise des ajouts jamais aboutis. Règles :
 * - une ligne aboutie n'est jamais relue, donc jamais renvoyée ;
 * - les ajouts newsletter et « Client·es » passent avant ceux des cours ;
 * - cours de facilitation graphique : une cliente n'entre pas dans la liste du cours, ses ajouts « Client·es » et newsletter sont réservés à la place ;
 * - cours d'une autre expertise ou sans expertise : la cliente est traitée comme tout le monde, sans vérification « cliente » ;
 * - expertise du cours illisible : la ligne attend le lendemain, sans essai compté ;
 * - liste newsletter seulement avec un consentement dont le texte nomme la newsletter ;
 * - liste du cours seulement avec un consentement enregistré ;
 * - liste non réglée ou clé absente : rien n'est fait, aucun essai n'est compté ;
 * - les échecs définitifs sont signalés une seule fois.
 * Ne lit ni n'écrit les inscriptions.
 */
export async function runDailyBrevoRetry(ports: DailyRetryPorts, options: DailyRetryOptions = {}) {
  const counts = { due: 0, added: 0, skipped: 0, failed: 0, permanent: 0, untouched: 0, reported: 0 };
  const now = options.now ?? Date.now;
  const started = now();
  const { store } = ports;
  try {
    if (!(await store.apiKey())) {
      console.error("[brevo] Reprise quotidienne : clé API Brevo absente, rien n'est tenté");
    } else {
      const rows = await store.due(options.limit ?? 500, options.includePermanent);
      counts.due = rows.length;
      // La newsletter d'abord : elle crée le contact, que la liste « Client·es » exige déjà présent.
      const rank = (row: BrevoSyncRow) => ["newsletter", "paid_customer", "course_consent"].indexOf(row.reason);
      rows.sort((a, b) => rank(a) - rank(b));
      const customersList = await ports.customersListId();
      const newsletterList = await ports.newsletterListId();
      const count = (outcome: BrevoSyncOutcome | null) => {
        if (outcome) counts[outcome.status === BREVO_PERMANENT_STATUS ? "permanent" : outcome.status]++;
      };
      const handle = async (row: BrevoSyncRow) => {
        if (row.reason === "paid_customer") {
          if (!customersList) counts.untouched++;
          else count(await runBrevoSync(store, row, options.fetchImpl, customersList));
          return;
        }
        if (row.reason === "newsletter") {
          if (!newsletterList) counts.untouched++;
          else if (!(await ports.hasNewsletterConsent(row.email))) {
            await store.abandon(row, "Consentement à la newsletter introuvable : non ajouté");
            counts.skipped++;
          } else count(await runBrevoSync(store, row, options.fetchImpl, newsletterList));
          return;
        }
        const consented = await ports.hasConsent(row.email, row.course_id);
        if ((await ports.isGraphicFacilitationCourse(row.course_id)) && (await ports.isCustomer(row.email))) {
          await store.abandon(row, "Cliente en facilitation graphique : non ajoutée à la liste du cours");
          counts.skipped++;
          if (!consented) return;
          const reserved = await reserveCustomerAdds(ports, row.email, row.course_id, await ports.hasNewsletterConsent(row.email));
          for (const added of reserved) count(await runBrevoSync(store, added, options.fetchImpl));
          return;
        }
        const courseList = await ports.courseListId(row.course_id);
        if (!courseList) { counts.untouched++; return; }
        if (!consented) {
          await store.abandon(row, "Consentement introuvable : non ajouté à la liste du cours");
          counts.skipped++;
          return;
        }
        count(await runBrevoSync(store, row, options.fetchImpl, courseList));
      };
      for (const row of rows) {
        if (now() - started > DAILY_BUDGET_MS) { counts.untouched++; continue; }
        try {
          await handle(row);
        } catch (error) {
          // Une lecture en panne ne bloque pas les autres lignes ; celle-ci attend demain, sans essai compté.
          console.error(`[brevo] Suivi ${row.id} laissé pour demain :`, error);
          counts.untouched++;
        }
      }
    }
    const failures = await ports.unreportedFailures();
    if (failures.length > 0 && await ports.report(failures)) {
      await ports.markReported(failures.map((f) => f.id));
      counts.reported = failures.length;
    }
  } catch (error) {
    console.error("[brevo] Reprise quotidienne interrompue :", error);
  }
  return counts;
}

/** Heure (0-23) à Paris, été comme hiver. */
export function parisHour(date: Date): number {
  return Number(new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Paris", hour: "2-digit", hourCycle: "h23" }).format(date));
}

// deno-lint-ignore no-explicit-any
export function supabaseCustomerPorts(supabase: any): CustomerPorts {
  const listSetting = async (key: string) => {
    const { data, error } = await supabase.from("app_settings").select("setting_value").eq("setting_key", key).maybeSingle();
    if (error) throw error;
    return parseBrevoListId(data?.setting_value);
  };
  return {
    store: supabaseBrevoStore(supabase),
    customersListId: () => listSetting(BREVO_PAID_CUSTOMERS_LIST_SETTING),
    newsletterListId: () => listSetting(BREVO_NEWSLETTER_LIST_SETTING),
    async isCustomer(email) {
      return isGraphicFacilitationCustomer(email, await loadCustomerFacts(supabase, email));
    },
    isGraphicFacilitationCourse: (courseId) => loadCourseIsGraphicFacilitation(supabase, courseId),
  };
}

/**
 * Réserve les ajouts d'une cliente qui a consenti : newsletter (si le texte accepté
 * la nomme et que la liste est réglée) puis « Client·es » (si elle est réglée).
 * Liste non réglée : aucune ligne, donc aucun essai. Rend les lignes à lancer.
 */
export async function reserveCustomerAdds(ports: CustomerPorts, email: string, courseId: string | null, coversNewsletter: boolean): Promise<BrevoSyncRow[]> {
  const address = normalizeEmail(email);
  const rows: (BrevoSyncRow | null)[] = [];
  const newsletter = coversNewsletter ? await ports.newsletterListId() : null;
  if (!coversNewsletter) console.warn("[brevo] Le texte accepté ne nomme pas la newsletter : pas d'ajout à la liste newsletter");
  if (newsletter) rows.push(await ports.store.insert({ email: address, list_id: newsletter, reason: "newsletter", course_id: courseId }));
  const customers = await ports.customersListId();
  if (customers) rows.push(await ports.store.insert({ email: address, list_id: customers, reason: "paid_customer", course_id: null }));
  return rows.filter((row): row is BrevoSyncRow => row !== null);
}

// deno-lint-ignore no-explicit-any
export function supabaseDailyRetryPorts(supabase: any, report: DailyRetryPorts["report"]): DailyRetryPorts {
  return {
    ...supabaseCustomerPorts(supabase),
    async courseListId(courseId) {
      if (!courseId) return null;
      const { data, error } = await supabase.from("lms_courses").select("brevo_list_id").eq("id", courseId).maybeSingle();
      if (error) throw error;
      return parseBrevoListId(data?.brevo_list_id);
    },
    async hasConsent(email, courseId) {
      if (!courseId) return false;
      const { data, error } = await supabase.from("academy_newsletter_consents").select("id")
        .eq("email", email).eq("course_id", courseId).eq("granted", true).limit(1);
      if (error) throw error;
      return (data?.length ?? 0) > 0;
    },
    async hasNewsletterConsent(email) {
      const { data, error } = await supabase.from("academy_newsletter_consents").select("consent_text")
        .eq("email", email).eq("granted", true).limit(50);
      if (error) throw error;
      return (data ?? []).some((row: { consent_text: string }) => consentCoversNewsletter(row.consent_text));
    },
    async unreportedFailures() {
      const { data, error } = await supabase.from("brevo_list_syncs")
        .select("id, email, list_id, reason, attempts, last_attempt_at, last_error")
        .eq("status", BREVO_PERMANENT_STATUS).is("alerted_at", null)
        .order("updated_at", { ascending: true }).limit(200);
      if (error) throw error;
      return data ?? [];
    },
    report,
    async markReported(ids) {
      const { error } = await supabase.from("brevo_list_syncs").update({ alerted_at: new Date().toISOString() }).in("id", ids);
      if (error) throw error;
    },
  };
}

// ── Consentement newsletter (inscription à un cours gratuit) ──────────────────

export interface ConsentCourse {
  id: string;
  title: string;
  access_type: string | null;
  brevo_list_id: number | null;
}
export interface ConsentPorts extends CustomerPorts {
  course(courseId: string): Promise<ConsentCourse | null>;
  enrolled(courseId: string, email: string): Promise<boolean>;
  /** Enregistre la preuve ; false si la personne a déjà répondu pour ce cours. */
  saveConsent(row: {
    email: string; user_id: string | null; course_id: string; course_title: string;
    granted: boolean; consent_text: string; origin: NewsletterConsentOrigin;
  }): Promise<boolean>;
}
export type ConsentResult =
  | { status: "not_offered" | "not_enrolled" | "already_answered" }
  /** `syncs` : les ajouts à lancer tout de suite. */
  | { status: "recorded"; syncs: BrevoSyncRow[] };

/**
 * Enregistre la réponse à la case newsletter et, seulement si la personne est
 * inscrite au cours ET a consenti ET que le cours a une liste, réserve l'ajout
 * à Brevo (`syncs`). L'appel à Brevo lui-même est fait ensuite par runBrevoSync.
 * Sur un cours de facilitation graphique, une cliente de cette expertise n'est
 * pas réservée pour la liste du cours mais pour les listes newsletter et
 * « Client·es ». Sur un cours d'une autre expertise ou sans expertise, elle
 * rejoint la liste du cours comme tout le monde, sans vérification « cliente ».
 * Si la lecture de l'expertise ou la vérification est en panne, l'ajout au
 * cours est réservé sans être lancé : la reprise quotidienne revérifie avant
 * tout envoi.
 */
export async function recordNewsletterConsent(
  ports: ConsentPorts,
  input: { email: string; userId: string | null; courseId: string; granted: boolean; origin: NewsletterConsentOrigin },
): Promise<ConsentResult> {
  const email = input.email.trim().toLowerCase();
  const course = await ports.course(input.courseId);
  const listId = parseBrevoListId(course?.brevo_list_id);
  if (!course || course.access_type !== "gratuit" || !listId) return { status: "not_offered" };
  if (!(await ports.enrolled(course.id, email))) return { status: "not_enrolled" };
  const saved = await ports.saveConsent({
    email, user_id: input.userId, course_id: course.id, course_title: course.title,
    granted: input.granted, consent_text: ACADEMY_NEWSLETTER_CONSENT_TEXT, origin: input.origin,
  });
  if (!saved) return { status: "already_answered" };
  if (!input.granted) return { status: "recorded", syncs: [] };
  let customer: boolean | null;
  try {
    customer = (await ports.isGraphicFacilitationCourse(course.id)) && (await ports.isCustomer(email));
  } catch (error) {
    console.error("[brevo] Expertise du cours ou vérification « cliente » illisible, ajout laissé à la reprise quotidienne :", error);
    customer = null;
  }
  if (customer === true) {
    return { status: "recorded", syncs: await reserveCustomerAdds(ports, email, course.id, consentCoversNewsletter(ACADEMY_NEWSLETTER_CONSENT_TEXT)) };
  }
  const row = await ports.store.insert({ email, list_id: listId, reason: "course_consent", course_id: course.id });
  return { status: "recorded", syncs: row && customer === false ? [row] : [] };
}

// ── Sortie de séquence à l'achat (inscription venue de la boutique) ───────────

/** Réserve l'ajout à la liste « Client·es facilitation graphique » ; null si rien à faire. */
// deno-lint-ignore no-explicit-any
export async function queuePaidCustomerExit(supabase: any, input: { email: string; trainingId: string }): Promise<BrevoSyncRow | null> {
  const { data: setting } = await supabase.from("app_settings").select("setting_value")
    .eq("setting_key", BREVO_PAID_CUSTOMERS_LIST_SETTING).maybeSingle();
  const listId = parseBrevoListId(setting?.setting_value);
  if (!listId) return null;
  const { data: training } = await supabase.from("trainings")
    .select("is_free, supports_lms_course_id, catalog_id").eq("id", input.trainingId).maybeSingle();
  if (!training) return null;
  const [course, catalog] = await Promise.all([
    training.supports_lms_course_id
      ? supabase.from("lms_courses").select("expertise, access_type").eq("id", training.supports_lms_course_id).maybeSingle()
      : Promise.resolve({ data: null }),
    training.catalog_id
      ? supabase.from("formation_configs").select("expertise").eq("id", training.catalog_id).maybeSingle()
      : Promise.resolve({ data: null }),
  ]);
  if (!isPaidGraphicFacilitation({
    trainingIsFree: training.is_free,
    courseExpertise: course.data?.expertise,
    courseAccessType: course.data?.access_type,
    catalogExpertise: catalog.data?.expertise,
  })) return null;
  return await supabaseBrevoStore(supabase).insert({
    email: normalizeEmail(input.email), list_id: listId, reason: "paid_customer", course_id: training.supports_lms_course_id ?? null,
  });
}

/** Lance un travail après la réponse quand la plateforme le permet ; sinon l'attend. */
export async function runAfterResponse(job: Promise<unknown>): Promise<void> {
  const runtime = (globalThis as typeof globalThis & { EdgeRuntime?: { waitUntil: (promise: Promise<unknown>) => void } }).EdgeRuntime;
  if (runtime?.waitUntil) runtime.waitUntil(job);
  else await job.catch(() => undefined);
}
