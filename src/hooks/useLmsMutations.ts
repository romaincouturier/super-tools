import { useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { invokeEdge } from "@/lib/invokeEdge";
import { isLmsCompletionNetworkError, LmsCompletionNetworkError } from "@/lib/lmsCompletionError";
import { useToast } from "@/hooks/use-toast";
import type { Database } from "@/integrations/supabase/types";
import type {
  LmsCourse,
  LmsModule,
  LmsLesson,
  LmsQuiz,
  LmsQuizQuestion,
  LmsQuizAttempt,
  LmsForumPost,
  LmsAssignmentSubmission,
} from "./useLmsQueries";

type Tables = Database["public"]["Tables"];
type LmsCourseInsert = Tables["lms_courses"]["Insert"];
type LmsCourseUpdate = Tables["lms_courses"]["Update"];
type LmsModuleInsert = Tables["lms_modules"]["Insert"];
type LmsModuleUpdate = Tables["lms_modules"]["Update"];
type LmsLessonInsert = Tables["lms_lessons"]["Insert"];
type LmsLessonUpdate = Tables["lms_lessons"]["Update"];
type LmsQuizInsert = Tables["lms_quizzes"]["Insert"];
type LmsQuizQuestionInsert = Tables["lms_quiz_questions"]["Insert"];
type LmsQuizAttemptInsert = Tables["lms_quiz_attempts"]["Insert"];
type LmsProgressInsert = Tables["lms_progress"]["Insert"];
type LmsAssignmentSubmissionInsert = Tables["lms_assignment_submissions"]["Insert"];
type LmsForumPostInsert = Tables["lms_forum_posts"]["Insert"];

// ---- Course mutations ----

export function useCreateCourse() {
  const qc = useQueryClient();
  const { toast } = useToast();
  return useMutation({
    mutationFn: async (input: Partial<LmsCourse>) => {
      const { data, error } = await supabase
        .from("lms_courses")
        .insert(input as LmsCourseInsert)
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["lms-courses"] });
      toast({ title: "Cours créé" });
    },
  });
}

export function useDuplicateCourse() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ courseId, mode }: { courseId: string; mode: "structure" | "full" }) => {
      const data = await invokeEdge<{ newCourseId: string; error?: string }>("duplicate-lms-course", { courseId, mode });
      if (data?.error) throw new Error(data.error);
      return data;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["lms-courses"] });
    },
  });
}

export function useUpdateCourse() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...input }: Partial<LmsCourse> & { id: string }) => {
      const { data, error } = await supabase
        .from("lms_courses")
        .update({ ...input, updated_at: new Date().toISOString() } as LmsCourseUpdate)
        .eq("id", id)
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: (_, vars) => {
      qc.invalidateQueries({ queryKey: ["lms-courses"] });
      qc.invalidateQueries({ queryKey: ["lms-course", vars.id] });
      qc.invalidateQueries({ queryKey: ["academy-catalog"] });
    },
  });
}

export function useDeleteCourse() {
  const qc = useQueryClient();
  const { toast } = useToast();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("lms_courses").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["lms-courses"] });
      toast({ title: "Cours supprimé" });
    },
  });
}

// ---- Module mutations ----

export function useCreateModule() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: Partial<LmsModule> & { course_id: string; title: string }) => {
      const { data, error } = await supabase
        .from("lms_modules")
        .insert(input as LmsModuleInsert)
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: (_, vars) => {
      qc.invalidateQueries({ queryKey: ["lms-modules", vars.course_id] });
    },
  });
}

export function useUpdateModule() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...input }: Partial<LmsModule> & { id: string }) => {
      const { data, error } = await supabase
        .from("lms_modules")
        .update({ ...input, updated_at: new Date().toISOString() } as LmsModuleUpdate)
        .eq("id", id)
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["lms-modules"] });
    },
  });
}

export function useDeleteModule() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("lms_modules").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["lms-modules"] });
    },
  });
}

export function useReorderModules() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (modules: { id: string; position: number }[]) => {
      const { error } = await supabase.rpc("reorder_lms_modules", { p_items: modules });
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["lms-modules"] });
      qc.invalidateQueries({ queryKey: ["lms-course-lessons"] });
    },
  });
}

// ---- Lesson mutations ----

export function useCreateLesson() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: Partial<LmsLesson> & { module_id: string; title: string }) => {
      const { data, error } = await supabase
        .from("lms_lessons")
        .insert(input as LmsLessonInsert)
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: (_, vars) => {
      qc.invalidateQueries({ queryKey: ["lms-lessons", vars.module_id] });
      qc.invalidateQueries({ queryKey: ["lms-course-lessons"] });
    },
  });
}

export function useUpdateLesson() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...input }: Partial<LmsLesson> & { id: string }) => {
      const { data, error } = await supabase
        .from("lms_lessons")
        .update({ ...input, updated_at: new Date().toISOString() } as LmsLessonUpdate)
        .eq("id", id)
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["lms-lessons"] });
      qc.invalidateQueries({ queryKey: ["lms-course-lessons"] });
    },
  });
}

export function useDeleteLesson() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("lms_lessons").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["lms-lessons"] });
      qc.invalidateQueries({ queryKey: ["lms-course-lessons"] });
    },
  });
}

export function useDuplicateLesson() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (lessonId: string) => {
      const { data: original, error: fetchErr } = await supabase
        .from("lms_lessons")
        .select("*")
        .eq("id", lessonId)
        .single();
      if (fetchErr) throw fetchErr;

      const { data: siblings, error: sibErr } = await supabase
        .from("lms_lessons")
        .select("position")
        .eq("module_id", original.module_id)
        .order("position", { ascending: false })
        .limit(1);
      if (sibErr) throw sibErr;
      const nextPosition = siblings && siblings.length > 0 ? siblings[0].position + 1 : 0;

      const { id: _id, created_at: _ca, updated_at: _ua, ...rest } = original;
      const { data: copy, error: insertErr } = await supabase
        .from("lms_lessons")
        .insert({ ...rest, title: `Copie de ${original.title}`, position: nextPosition } as LmsLessonInsert)
        .select()
        .single();
      if (insertErr) throw insertErr;

      const { data: blocks, error: blocksErr } = await supabase
        .from("lms_lesson_blocks")
        .select("*")
        .eq("lesson_id", lessonId)
        .order("position");
      if (blocksErr) throw blocksErr;

      if (blocks && blocks.length > 0) {
        const { error: blocksInsertErr } = await supabase
          .from("lms_lesson_blocks")
          .insert(blocks.map(({ id: _bid, created_at: _bca, updated_at: _bua, ...b }) => ({
            ...b,
            lesson_id: copy.id,
          })));
        if (blocksInsertErr) throw blocksInsertErr;
      }

      return copy;
    },
    onSuccess: (copy) => {
      qc.invalidateQueries({ queryKey: ["lms-lessons", copy.module_id] });
      qc.invalidateQueries({ queryKey: ["lms-course-lessons"] });
    },
  });
}

export function useReorderLessons() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (lessons: { id: string; position: number }[]) => {
      const { error } = await supabase.rpc("reorder_lms_lessons", { p_items: lessons });
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["lms-lessons"] });
      qc.invalidateQueries({ queryKey: ["lms-course-lessons"] });
    },
  });
}

export function useMoveLessonToModule() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ lessonId, targetModuleId }: { lessonId: string; targetModuleId: string }) => {
      const { data: existing, error: fetchErr } = await supabase
        .from("lms_lessons")
        .select("position")
        .eq("module_id", targetModuleId)
        .order("position", { ascending: false })
        .limit(1);
      if (fetchErr) throw fetchErr;
      const nextPosition = existing && existing.length > 0 ? existing[0].position + 1 : 0;
      const { error } = await supabase
        .from("lms_lessons")
        .update({ module_id: targetModuleId, position: nextPosition, updated_at: new Date().toISOString() } as LmsLessonUpdate)
        .eq("id", lessonId);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["lms-lessons"] });
      qc.invalidateQueries({ queryKey: ["lms-course-lessons"] });
    },
  });
}

// ---- Quiz mutations ----

export function useCreateQuiz() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: Partial<LmsQuiz> & { course_id: string; title: string }) => {
      const { data, error } = await supabase
        .from("lms_quizzes")
        .insert(input as LmsQuizInsert)
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: (_data, variables) => {
      qc.invalidateQueries({ queryKey: ["lms-course-quizzes", variables.course_id] });
    },
  });
}

export function useCreateQuizQuestion() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: Partial<LmsQuizQuestion> & { quiz_id: string }) => {
      const { data, error } = await supabase
        .from("lms_quiz_questions")
        .insert(input as LmsQuizQuestionInsert)
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: (_, vars) => {
      qc.invalidateQueries({ queryKey: ["lms-quiz-questions", vars.quiz_id] });
    },
  });
}

export function useSubmitQuizAttempt() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: Partial<LmsQuizAttempt> & { quiz_id: string; learner_email: string }) => {
      const client = supabase;
      const { data, error } = await client
        .from("lms_quiz_attempts")
        .insert(input as LmsQuizAttemptInsert)
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: (_, vars) => {
      qc.invalidateQueries({ queryKey: ["lms-quiz-attempts", vars.quiz_id] });
    },
  });
}

// ---- Progress mutations ----

export class LearnerSessionExpiredError extends Error {
  constructor() {
    super("Votre session a expiré : reconnectez-vous pour enregistrer votre progression.");
    this.name = "LearnerSessionExpiredError";
  }
}

export function useMarkLessonComplete() {
  const qc = useQueryClient();
  return useMutation({
    networkMode: "always",
    retry: (failureCount, error) => failureCount < 2 && isLmsCompletionNetworkError(error),
    retryDelay: (attempt) => 500 * (attempt + 1),
    mutationFn: async (input: { course_id: string; lesson_id: string; learner_email: string }) => {
      try {
        const client = supabase;
        // Les policies de lms_progress identifient l'apprenant par le JWT : sans
        // session valide (jeton expiré, lien ?email= ouvert hors connexion),
        // l'écriture est refusée en 42501. On rafraîchit la session et on retente.
        const { data: { session } } = await client.auth.getSession();
        if (!session || (session.expires_at ?? 0) * 1000 < Date.now() + 30_000) {
          const { data: refreshed } = await client.auth.refreshSession();
          if (!refreshed.session) throw new LearnerSessionExpiredError();
        }
        const write = () => client
          .from("lms_progress")
          .upsert(
            {
              course_id: input.course_id,
              lesson_id: input.lesson_id,
              learner_email: input.learner_email,
              status: "completed",
              completed_at: new Date().toISOString(),
              updated_at: new Date().toISOString(),
            } as LmsProgressInsert,
            { onConflict: "lesson_id,learner_email" }
          )
          .select()
          .single();
        let { data, error } = await write();
        if (error?.code === "42501") {
          const { data: refreshed } = await client.auth.refreshSession();
          if (!refreshed.session) throw new LearnerSessionExpiredError();
          ({ data, error } = await write());
          if (error?.code === "42501") throw new LearnerSessionExpiredError();
        }
        if (error) throw error;
        return data;
      } catch (error) {
        if (isLmsCompletionNetworkError(error)) throw new LmsCompletionNetworkError();
        throw error;
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["lms-progress"] });
    },
  });
}

// ---- Assignment mutations ----

export function useSubmitAssignment() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: { lesson_id: string; learner_email: string; comment?: string; file_url?: string; file_name?: string; file_size?: number }) => {
      const client = supabase;
      const { data, error } = await client
        .from("lms_assignment_submissions")
        .insert(input as LmsAssignmentSubmissionInsert)
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["lms-assignment-submissions"] });
    },
  });
}

// ---- Forum mutations ----

export function useCreateForumPost() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: Partial<LmsForumPost> & { forum_id: string; author_email: string; content_html: string; file_url?: string | null; file_name?: string | null }) => {
      const client = supabase;
      const { data, error } = await client
        .from("lms_forum_posts")
        .insert(input as LmsForumPostInsert)
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: (_, vars) => {
      qc.invalidateQueries({ queryKey: ["lms-forum-posts", vars.forum_id] });
    },
  });
}

// ---- Page view tracking ----

export function useTrackPageView() {
  return useMutation({
    mutationFn: async ({ courseId, lessonId, learnerEmail }: { courseId: string; lessonId: string; learnerEmail: string }) => {
      // L'insertion est soumise aux policies : sans session authentifiée elle
      // est refusée. On n'essaie donc pas, plutôt que de polluer les logs.
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) return;
      const { error } = await supabase
        .from("lms_page_views")
        .insert({ course_id: courseId, lesson_id: lessonId, learner_email: learnerEmail || session.user.email || "admin-preview" } as any);
      if (error) console.warn("Page view tracking error:", error);
    },
  });
}

// ---- Lesson comment mutations ----

export function usePostLessonComment() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: { courseId: string; lessonId: string; learnerEmail: string; learnerName: string; content: string }) => {
      const client = supabase;
      const { error } = await client
        .from("lms_lesson_comments")
        .insert({
          course_id: input.courseId,
          lesson_id: input.lessonId,
          learner_email: input.learnerEmail,
          learner_name: input.learnerName,
          content: input.content,
        } as any);
      if (error) throw error;

      // Notify admin
      try {
        await invokeEdge("notify-lms-comment", {
          lessonId: input.lessonId,
          courseId: input.courseId,
          learnerEmail: input.learnerEmail,
          learnerName: input.learnerName,
          comment: input.content,
        });
      } catch (e) {
        console.warn("Failed to notify admin:", e);
      }
    },
    onSuccess: (_, vars) => {
      qc.invalidateQueries({ queryKey: ["lms-lesson-comments", vars.lessonId] });
    },
  });
}

// ---- Lesson version snapshots ----

export function useDeleteLessonSnapshot() {
  const qc = useQueryClient();
  const { toast } = useToast();
  return useMutation({
    mutationFn: async (snapshotId: string) => {
      const { error } = await supabase.from("lms_lesson_snapshots").delete().eq("id", snapshotId);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["lms-lesson-versions"] });
      toast({ title: "Version supprimée" });
    },
    onError: (err: any) => {
      toast({
        title: "Suppression impossible",
        description: err?.message || "Erreur inconnue",
        variant: "destructive",
      });
    },
  });
}

export function useRestoreLessonVersion() {
  const qc = useQueryClient();
  const { toast } = useToast();
  return useMutation({
    mutationFn: async (snapshotId: string) => {
      const { data, error } = await supabase.rpc("restore_lesson_version", { p_snapshot_id: snapshotId });
      if (error) throw error;
      return data as { lesson_id: string; fingerprint: string } | null;
    },
    onSuccess: (result) => {
      if (result?.lesson_id) {
        qc.invalidateQueries({ queryKey: ["lms-lesson-blocks", result.lesson_id] });
        qc.invalidateQueries({ queryKey: ["lms-lesson-versions", result.lesson_id] });
      }
      toast({ title: "Version restaurée" });
    },
    onError: (err: any) => {
      toast({
        title: "Restauration impossible",
        description: err?.message || "Erreur inconnue",
        variant: "destructive",
      });
    },
  });
}

