/**
 * Qui est « cliente en facilitation graphique » ? Une personne qui a acheté une
 * formation payante de cette expertise ou y a participé, en ligne (inscription
 * à un cours payant) ou en session (inscription à une formation), d'après les
 * données de SuperTools. Un cours ou une session gratuits ne comptent jamais.
 * Le critère d'expertise est le même partout : isGraphicFacilitationExpertise
 * (cours gratuit comme formation payante).
 */
const slug = (value: string | null | undefined) =>
  (value ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "");

/** Adresse comparable : sans espaces autour, en minuscules. */
export const normalizeEmail = (value: string | null | undefined) => (value ?? "").trim().toLowerCase();

/** Expertise « facilitation graphique » ? Celle du cours en ligne, à défaut celle de la formation du catalogue liée. */
export function isGraphicFacilitationExpertise(facts: { courseExpertise?: string | null; catalogExpertise?: string | null }): boolean {
  return slug(facts.courseExpertise || facts.catalogExpertise) === "facilitation_graphique";
}

/**
 * Formation payante de facilitation graphique ? L'expertise est celle du cours
 * en ligne, à défaut celle de la formation du catalogue. Une session gratuite
 * ou un cours gratuit ne compte jamais.
 */
export function isPaidGraphicFacilitation(facts: {
  trainingIsFree: boolean | null | undefined;
  courseExpertise?: string | null;
  courseAccessType?: string | null;
  catalogExpertise?: string | null;
}): boolean {
  if (facts.trainingIsFree === true || facts.courseAccessType === "gratuit") return false;
  return isGraphicFacilitationExpertise(facts);
}

/**
 * Le cours en ligne relève-t-il de la facilitation graphique ? Cours introuvable
 * ou sans expertise : non. Une lecture en panne lève une erreur.
 */
// deno-lint-ignore no-explicit-any
export async function loadCourseIsGraphicFacilitation(supabase: any, courseId: string | null): Promise<boolean> {
  if (!courseId) return false;
  const { data: course, error } = await supabase.from("lms_courses").select("expertise, formation_config_id").eq("id", courseId).maybeSingle();
  if (error) throw error;
  if (!course) return false;
  let catalogExpertise: string | null = null;
  if (!course.expertise && course.formation_config_id) {
    const catalog = await supabase.from("formation_configs").select("expertise").eq("id", course.formation_config_id).maybeSingle();
    if (catalog.error) throw catalog.error;
    catalogExpertise = catalog.data?.expertise ?? null;
  }
  return isGraphicFacilitationExpertise({ courseExpertise: course.expertise, catalogExpertise });
}

interface CourseFacts {
  courseExpertise?: string | null;
  courseAccessType?: string | null;
  catalogExpertise?: string | null;
}
export interface CustomerFacts {
  /** Inscriptions à une session de formation (présentiel, classe virtuelle, achat en boutique). */
  participations: (CourseFacts & { email: string; trainingIsFree: boolean | null; trainingCancelled?: boolean | null })[];
  /** Inscriptions à un cours en ligne. */
  enrollments: (CourseFacts & { email: string; status: string })[];
}

const ENROLLED = ["active", "completed"];

export function isGraphicFacilitationCustomer(email: string, facts: CustomerFacts): boolean {
  const wanted = normalizeEmail(email);
  if (!wanted) return false;
  return facts.participations.some((p) =>
    normalizeEmail(p.email) === wanted && p.trainingCancelled !== true && isPaidGraphicFacilitation(p))
    || facts.enrollments.some((e) =>
      normalizeEmail(e.email) === wanted && ENROLLED.includes(e.status) && isPaidGraphicFacilitation({ ...e, trainingIsFree: false }));
}

const likePattern = (email: string) => `%${email.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;

/** Lit les inscriptions de la personne, quelle que soit la casse ou les espaces de l'adresse enregistrée. */
// deno-lint-ignore no-explicit-any
export async function loadCustomerFacts(supabase: any, email: string): Promise<CustomerFacts> {
  const wanted = normalizeEmail(email);
  if (!wanted) return { participations: [], enrollments: [] };
  const read = async <T>(query: PromiseLike<{ data: T[] | null; error: unknown }>): Promise<T[]> => {
    const { data, error } = await query;
    if (error) throw error;
    return data ?? [];
  };
  const pattern = likePattern(wanted);
  const [participants, enrollments] = await Promise.all([
    read<{ email: string; training_id: string }>(
      supabase.from("training_participants").select("email, training_id").ilike("email", pattern).order("id").limit(1000)),
    read<{ learner_email: string; course_id: string; status: string }>(
      supabase.from("lms_enrollments").select("learner_email, course_id, status").ilike("learner_email", pattern).order("id").limit(1000)),
  ]);
  const mine = participants.filter((p) => normalizeEmail(p.email) === wanted);
  const myEnrollments = enrollments.filter((e) => normalizeEmail(e.learner_email) === wanted);
  const trainingIds = [...new Set(mine.map((p) => p.training_id))];
  const trainings = trainingIds.length === 0 ? [] : await read<{ id: string; is_free: boolean | null; is_cancelled: boolean | null; supports_lms_course_id: string | null; catalog_id: string | null }>(
    supabase.from("trainings").select("id, is_free, is_cancelled, supports_lms_course_id, catalog_id").in("id", trainingIds));
  const courseIds = [...new Set([...myEnrollments.map((e) => e.course_id), ...trainings.map((t) => t.supports_lms_course_id)].filter(Boolean))];
  const courses = courseIds.length === 0 ? [] : await read<{ id: string; expertise: string | null; access_type: string | null; formation_config_id: string | null }>(
    supabase.from("lms_courses").select("id, expertise, access_type, formation_config_id").in("id", courseIds));
  const configIds = [...new Set([...trainings.map((t) => t.catalog_id), ...courses.map((c) => c.formation_config_id)].filter(Boolean))];
  const configs = configIds.length === 0 ? [] : await read<{ id: string; expertise: string | null }>(
    supabase.from("formation_configs").select("id, expertise").in("id", configIds));
  const course = (id: string | null) => courses.find((c) => c.id === id);
  const expertise = (id: string | null | undefined) => configs.find((c) => c.id === id)?.expertise ?? null;
  return {
    participations: mine.map((p) => {
      const training = trainings.find((t) => t.id === p.training_id);
      const linked = course(training?.supports_lms_course_id ?? null);
      return {
        email: p.email,
        // Session introuvable : rien ne prouve un achat.
        trainingIsFree: training ? training.is_free : true,
        trainingCancelled: training?.is_cancelled,
        courseExpertise: linked?.expertise, courseAccessType: linked?.access_type,
        catalogExpertise: expertise(training?.catalog_id),
      };
    }),
    enrollments: myEnrollments.map((e) => {
      const linked = course(e.course_id);
      return {
        email: e.learner_email, status: linked ? e.status : "unknown",
        courseExpertise: linked?.expertise, courseAccessType: linked?.access_type,
        catalogExpertise: expertise(linked?.formation_config_id),
      };
    }),
  };
}
