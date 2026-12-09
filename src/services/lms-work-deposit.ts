/**
 * Service layer for the "Dépôt de travail" feature (ST-2026-0043).
 *
 * Apprenants et staff passent par le même client : l'identité vient de la
 * session, que get_learner_email() lit dans le jeton.
 *
 * The new tables (lms_work_deposits, lms_deposit_comments,
 * lms_deposit_feedback) are not yet in the generated Database type, so
 * the from() calls are cast at this boundary.
 */
import { supabase } from "@/integrations/supabase/client";
import { resolveContentType } from "@/lib/file-utils";
import { fetchStaffPublicProfiles } from "@/lib/supabase-helpers";
import type {
  WorkDeposit,
  WorkDepositConfig,
  DepositComment,
  DepositFeedback,
  CreateWorkDepositInput,
  UpdateWorkDepositInput,
} from "@/types/lms-work-deposit";

/** Pick the right client given the learner context (anon learner vs authenticated SuperTilt). */
function clientFor(learnerEmail?: string | null) {
  if (learnerEmail) return supabase;
  return supabase;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const deposits = (c: any) => c.from("lms_work_deposits");
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const comments = (c: any) => c.from("lms_deposit_comments");
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const feedbacks = (c: any) => c.from("lms_deposit_feedback");

// ── Lesson-level config ─────────────────────────────────────────────

/** Persists the deposit feature toggle and its config on a lesson. */
export async function updateLessonDepositConfig(
  lessonId: string,
  enabled: boolean,
  config: WorkDepositConfig,
): Promise<void> {
  const { error } = await supabase
    .from("lms_lessons")
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    .update({ work_deposit_enabled: enabled, work_deposit_config: config } as any)
    .eq("id", lessonId);
  if (error) throw error;
}

// ── Deposits ────────────────────────────────────────────────────────

/** Returns all of the learner's own deposits on a given lesson, newest first. */
export async function fetchMyDeposits(lessonId: string, learnerEmail: string): Promise<WorkDeposit[]> {
  const c = clientFor(learnerEmail);
  // Lecture protégée : nom abrégé, sans l'adresse des autres participants.
  const { data, error } = await c.from("lms_work_deposits_learner")
    .select("*")
    .eq("lesson_id", lessonId)
    .eq("learner_email", learnerEmail)
    .order("created_at", { ascending: false });
  if (error) throw error;
  return (data || []) as WorkDeposit[];
}

/**
 * Returns the deposits visible to the learner on a given lesson:
 * their own (any visibility) plus everyone else's shared+published.
 */
export async function fetchVisibleDeposits(lessonId: string, learnerEmail: string): Promise<WorkDeposit[]> {
  const c = clientFor(learnerEmail);
  // Lecture protégée : nom abrégé, sans l'adresse des autres participants.
  const { data, error } = await c.from("lms_work_deposits_learner")
    .select("*")
    .eq("lesson_id", lessonId)
    .order("created_at", { ascending: false });
  if (error) throw error;
  return ((data || []) as WorkDeposit[]).filter((d) =>
    d.learner_email === learnerEmail
      ? true
      : d.visibility === "shared" && d.publication_status === "published",
  );
}

export async function createDeposit(input: CreateWorkDepositInput): Promise<WorkDeposit> {
  const c = clientFor(input.learner_email);
  const { data, error } = await deposits(c).insert(input).select().single();
  if (error) throw error;
  const created = data as WorkDeposit;
  if (created.visibility === "shared" && created.publication_status === "published") {
    notifyTrainerOfCommunityPost(created.id).catch((err) =>
      console.warn("notifyTrainerOfCommunityPost (create) failed:", err),
    );
  }
  return created;
}

export async function updateDeposit(
  id: string,
  updates: UpdateWorkDepositInput,
  learnerEmail: string,
): Promise<WorkDeposit> {
  const c = clientFor(learnerEmail);
  const { data, error } = await deposits(c).update(updates).eq("id", id).select().single();
  if (error) throw error;
  const updated = data as WorkDeposit;
  if (updated.visibility === "shared" && updated.publication_status === "published") {
    notifyTrainerOfCommunityPost(updated.id).catch((err) =>
      console.warn("notifyTrainerOfCommunityPost (update) failed:", err),
    );
  }
  return updated;
}

export async function deleteDeposit(id: string, learnerEmail: string): Promise<void> {
  const c = clientFor(learnerEmail);
  const { error } = await deposits(c).delete().eq("id", id);
  if (error) throw error;
}

// ── Storage ─────────────────────────────────────────────────────────

export const DEPOSIT_NETWORK_ERROR_MESSAGE =
  "L'envoi n'a pas pu être confirmé après 3 tentatives : aucune réponse accessible du service d'envoi. La cause peut être le réseau, un blocage du navigateur ou le service. Réessayez sans fermer cette page.";

const UPLOAD_RETRY_DELAYS_MS = [1000, 3000];

function isNetworkFailure(error: unknown): boolean {
  return (error as { name?: string } | null)?.name === "FunctionsFetchError";
}

async function depositUploadError(error: unknown, file: File, attempt: number): Promise<Error> {
  const failure = error as { name?: string; context?: unknown; message?: string } | null;
  const response = failure?.context instanceof Response ? failure.context : null;
  const status = response?.status;
  let detail = "";
  if (response) {
    const body = await response.clone().text();
    try {
      const parsed = JSON.parse(body);
      if (typeof parsed?.error === "string") detail = parsed.error;
      else if (typeof parsed?.message === "string") detail = parsed.message;
    } catch {
      // Une passerelle peut répondre en HTML plutôt qu'en JSON.
    }
  }
  let message = DEPOSIT_NETWORK_ERROR_MESSAGE;
  if (status === 413) message = "Le service d'envoi refuse ce fichier car il est trop volumineux. Réduisez sa taille puis réessayez.";
  else if (status === 415) message = "Le service d'envoi refuse ce type de fichier. Choisissez un autre format.";
  else if (status === 401) message = "Votre session n'est plus valide. Reconnectez-vous avant de renvoyer votre fichier.";
  else if (status === 403) message = "L'accès au service d'envoi a été refusé. Contactez l'équipe pédagogique.";
  else if (status === 504 || status === 408) message = "Le service d'envoi n'a pas répondu à temps. Réessayez sans fermer cette page.";
  else if (status === 429) message = "Le service d'envoi est temporairement surchargé. Patientez puis réessayez.";
  else if (status) message = `Le service d'envoi a refusé le fichier (HTTP ${status})${detail ? ` : ${detail}` : ". Réessayez ou contactez l'équipe pédagogique."}`;
  else if (failure?.name === "FunctionsRelayError") message = "Le relais du service d'envoi a échoué. Réessayez sans fermer cette page.";
  else if (!isNetworkFailure(error)) message = failure?.message || "Le fichier n'a pas pu être envoyé. Réessayez sans fermer cette page.";
  return Object.assign(new Error(message), {
    cause: error,
    upload: { function: "upload-lms-content", status, attempts: attempt + 1, size: file.size, mime: resolveContentType(file) },
  });
}

/**
 * Uploads a deposit file to the lms-content bucket and returns the public URL.
 * Une absence de réponse accessible est réessayée deux fois, sans présumer
 * qu'elle provient de la connexion de l'apprenant.
 */
export async function uploadDepositFile(
  file: File,
  lessonId: string | null,
  learnerEmail: string,
  wait: (ms: number) => Promise<void> = (ms) => new Promise((r) => setTimeout(r, ms)),
): Promise<{ url: string; name: string; size: number; mime: string }> {
  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_").toLowerCase();
  const folder = lessonId ?? "portfolio";
  const mime = resolveContentType(file);
  for (let attempt = 0; ; attempt++) {
    // Chemin neuf à chaque tentative : un envoi abouti côté serveur mais perdu
    // en réponse ne bloque pas la suivante (upload sans écrasement).
    const path = `deposits/${folder}/${learnerEmail}/${Date.now()}_${safeName}`;
    const formData = new FormData();
    formData.append("file", file, file.name);
    formData.append("path", path);
    const { data, error } = await supabase.functions.invoke("upload-lms-content", { body: formData });
    if (error) {
      if (isNetworkFailure(error)) {
        if (attempt < UPLOAD_RETRY_DELAYS_MS.length) {
          await wait(UPLOAD_RETRY_DELAYS_MS[attempt]);
          continue;
        }
      }
      throw await depositUploadError(error, file, attempt);
    }
    const publicUrl = (data as { publicUrl?: string } | null)?.publicUrl;
    if (!publicUrl) throw new Error("URL introuvable après l'upload");
    return { url: publicUrl, name: file.name, size: file.size, mime };
  }
}

// ── Comments (Stage 2 surface) ──────────────────────────────────────
//
// Un dépôt partagé est publié dans la communauté (practice_posts.deposit_id).
// Dans ce cas, le fil de commentaires unique est celui de la publication
// communauté : lecture et écriture passent par practice_post_comments, pour
// que leçon, communauté et écran Dépôts affichent la même conversation.

/** Returns the community post id mirroring this deposit, if any. */
export async function fetchDepositLinkedPostId(depositId: string): Promise<string | null> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data } = await (supabase as any)
    .from("practice_posts_learner")
    .select("id")
    .eq("deposit_id", depositId)
    .maybeSingle();
  return (data?.id as string | undefined) ?? null;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const postComments = (c: any) => c.from("practice_post_comments");

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function postCommentToDepositComment(row: any, depositId: string): DepositComment {
  return {
    id: row.id,
    deposit_id: depositId,
    author_email: row.author_email,
    content: row.content,
    status: "published",
    created_at: row.created_at,
    updated_at: row.updated_at,
    author_display_name: row.author_display_name ?? null,
  };
}

export async function fetchDepositComments(depositId: string, learnerEmail: string): Promise<DepositComment[]> {
  const c = clientFor(learnerEmail);
  const postId = await fetchDepositLinkedPostId(depositId);
  const [commentsRes, learnerProfilesRes, staffProfilesRes] = await Promise.all([
    postId
      ? c.from("practice_post_comments_learner").select("*").eq("post_id", postId).order("created_at", { ascending: true })
      : c.from("lms_deposit_comments_learner").select("*").eq("deposit_id", depositId).order("created_at", { ascending: true }),
    supabase.from("learner_profiles").select("email, first_name, last_name"),
    fetchStaffPublicProfiles(),
  ]);
  if (commentsRes.error) throw commentsRes.error;

  // Résolution du nom : le profil staff a priorité sur un éventuel profil
  // apprenant de même email.
  const profileMap = new Map<string, { first_name?: string | null; last_name?: string | null }>();
  ((staffProfilesRes as { email: string; first_name?: string | null; last_name?: string | null }[]) || [])
    .forEach((p) => profileMap.set(p.email, p));
  ((learnerProfilesRes.data as { email: string; first_name?: string | null; last_name?: string | null }[]) || [])
    .forEach((p) => { if (!profileMap.has(p.email)) profileMap.set(p.email, p); });

  const rows: DepositComment[] = postId
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    ? ((commentsRes.data || []) as any[]).map((r) => postCommentToDepositComment(r, depositId))
    : ((commentsRes.data || []) as DepositComment[]);

  return rows.map((cm) => {
    // Le serveur renvoie le nom à afficher (abrégé pour les apprenants,
    // complet pour l'équipe) ; le profil ne sert que de repli.
    const p = profileMap.get(cm.author_email);
    const name = cm.author_display_name
      ?? (p && (p.first_name || p.last_name) ? [p.first_name, p.last_name].filter(Boolean).join(" ") : null);
    return { ...cm, author_display_name: name };
  });
}

export async function createDepositComment(
  depositId: string,
  authorEmail: string,
  content: string,
): Promise<DepositComment> {
  const c = clientFor(authorEmail);
  const postId = await fetchDepositLinkedPostId(depositId);
  if (postId) {
    const { data, error } = await postComments(c)
      .insert({ post_id: postId, author_email: authorEmail, content })
      .select()
      .single();
    if (error) throw error;
    // Même notification que depuis la communauté (préférences de l'auteur respectées).
    supabase.functions
      .invoke("notify-practice-comment", {
        body: { postId, commentId: data?.id, commenterEmail: authorEmail },
      })
      .catch((err) => console.warn("notify-practice-comment failed:", err));
    return postCommentToDepositComment(data, depositId);
  }
  const { data, error } = await comments(c)
    .insert({ deposit_id: depositId, author_email: authorEmail, content })
    .select()
    .single();
  if (error) throw error;
  return data as DepositComment;
}

export async function updateDepositComment(
  depositId: string,
  id: string,
  authorEmail: string,
  content: string,
): Promise<DepositComment> {
  const c = clientFor(authorEmail);
  if (await fetchDepositLinkedPostId(depositId)) {
    const { data, error } = await postComments(c).update({ content }).eq("id", id).select().single();
    if (error) throw error;
    return postCommentToDepositComment(data, depositId);
  }
  const { data, error } = await comments(c).update({ content }).eq("id", id).select().single();
  if (error) throw error;
  return data as DepositComment;
}

export async function deleteDepositComment(depositId: string, id: string, authorEmail: string): Promise<void> {
  const c = clientFor(authorEmail);
  const table = (await fetchDepositLinkedPostId(depositId)) ? postComments(c) : comments(c);
  const { error } = await table.delete().eq("id", id);
  if (error) throw error;
}

// ── Feedback (SuperTilt — Stage 3) ─────────────────────────────────

export async function fetchDepositFeedback(depositId: string, learnerEmail: string): Promise<DepositFeedback[]> {
  const c = clientFor(learnerEmail);
  const { data, error } = await feedbacks(c)
    .select("*")
    .eq("deposit_id", depositId)
    .order("created_at", { ascending: false });
  if (error) throw error;
  return (data || []) as DepositFeedback[];
}

/** Admin-only — uses the authenticated supabase client. */
export async function createDepositFeedback(depositId: string, content: string): Promise<DepositFeedback> {
  const { data: { user } } = await supabase.auth.getUser();
  const { data, error } = await feedbacks(supabase)
    .insert({ deposit_id: depositId, content, author_id: user?.id || null })
    .select()
    .single();
  if (error) throw error;

  // Notify the deposit owner (fire-and-forget).
  notifyFeedbackPublished(depositId, (data as DepositFeedback).id).catch((err) => {
    console.warn("notifyFeedbackPublished failed:", err);
  });

  // Bump the deposit's pedagogical status to feedback_received.
  await feedbacks(supabase); // noop, keeps types narrow
  await (supabase as unknown as { from: (t: string) => { update: (p: Record<string, unknown>) => { eq: (c: string, v: string) => Promise<unknown> } } })
    .from("lms_work_deposits")
    .update({ pedagogical_status: "feedback_received" })
    .eq("id", depositId);

  return data as DepositFeedback;
}

export async function updateDepositFeedback(id: string, content: string): Promise<DepositFeedback> {
  const { data, error } = await feedbacks(supabase).update({ content }).eq("id", id).select().single();
  if (error) throw error;
  return data as DepositFeedback;
}

export async function deleteDepositFeedback(id: string): Promise<void> {
  const { error } = await feedbacks(supabase).delete().eq("id", id);
  if (error) throw error;
}

async function notifyFeedbackPublished(depositId: string, feedbackId: string): Promise<void> {
  const { error } = await supabase.functions.invoke("send-deposit-feedback-notification", {
    body: { depositId, feedbackId },
  });
  if (error) throw error;
}

async function notifyTrainerOfCommunityPost(depositId: string): Promise<void> {
  const { error } = await supabase.functions.invoke("send-deposit-trainer-notification", {
    body: { depositId },
  });
  if (error) throw error;
}

// ── Admin (BO) helpers — Stage 4 ───────────────────────────────────

/** Joined row used by the admin list page. */
export interface AdminDepositRow extends WorkDeposit {
  course_title?: string | null;
  module_title?: string | null;
  lesson_title?: string | null;
}

/** Lists every deposit with course / module / lesson titles for the BO. */
export async function fetchAllDepositsAdmin(): Promise<AdminDepositRow[]> {
  const { data, error } = await deposits(supabase)
    .select(
      `
      *,
      lms_courses:course_id ( title ),
      lms_modules:module_id ( title ),
      lms_lessons:lesson_id ( title )
      `,
    )
    .order("created_at", { ascending: false });
  if (error) throw error;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return ((data || []) as any[]).map((row) => ({
    ...row,
    course_title: row.lms_courses?.title ?? null,
    module_title: row.lms_modules?.title ?? null,
    lesson_title: row.lms_lessons?.title ?? null,
  })) as AdminDepositRow[];
}

/** Admin update — bypasses learner-scoped client. */
export async function adminUpdateDeposit(id: string, updates: UpdateWorkDepositInput): Promise<WorkDeposit> {
  const { data, error } = await deposits(supabase).update(updates).eq("id", id).select().single();
  if (error) throw error;
  return data as WorkDeposit;
}

/** Admin moderation of a comment — flip its status to hidden / deleted / published. */
export async function adminUpdateCommentStatus(id: string, status: "published" | "hidden" | "deleted"): Promise<void> {
  const { error } = await comments(supabase).update({ status }).eq("id", id);
  if (error) throw error;
}

/** Read all comments on a deposit (admin sees hidden too). */
export async function fetchAllDepositCommentsAdmin(depositId: string): Promise<DepositComment[]> {
  const { data, error } = await comments(supabase)
    .select("*")
    .eq("deposit_id", depositId)
    .order("created_at", { ascending: true });
  if (error) throw error;
  return (data || []) as DepositComment[];
}

/** Read all feedback on a deposit (admin view). */
export async function fetchAllDepositFeedbackAdmin(depositId: string): Promise<DepositFeedback[]> {
  const { data, error } = await feedbacks(supabase)
    .select("*")
    .eq("deposit_id", depositId)
    .order("created_at", { ascending: false });
  if (error) throw error;
  return (data || []) as DepositFeedback[];
}
