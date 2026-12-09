import { supabase } from "@/integrations/supabase/client";
import type { EstimateBlock, LessonKind } from "@/lib/lmsLessonEstimate";

export interface DurationLesson {
  id: string;
  title: string;
  estimated_minutes: number | null;
  duration_is_manual: boolean;
  video_durations: Record<string, number>;
}

export interface DurationLessonWithBlocks extends DurationLesson { blocks: EstimateBlock[] }

const LESSON_COLUMNS = "id, title, position, module_id, estimated_minutes, duration_is_manual, video_durations";

async function attachBlocks(lessons: DurationLesson[]): Promise<DurationLessonWithBlocks[]> {
  if (!lessons.length) return [];
  const { data, error } = await supabase
    .from("lms_lesson_blocks")
    .select("lesson_id, type, hidden, content, position")
    .in("lesson_id", lessons.map((l) => l.id))
    .order("position", { ascending: true })
    .limit(10000);
  if (error) throw error;
  const byLesson = new Map<string, EstimateBlock[]>();
  for (const row of data ?? []) {
    const list = byLesson.get(row.lesson_id) ?? [];
    list.push({ type: row.type, hidden: row.hidden, content: row.content });
    byLesson.set(row.lesson_id, list);
  }
  return lessons.map((l) => ({ ...l, blocks: byLesson.get(l.id) ?? [] }));
}

const toLesson = (row: Record<string, unknown>): DurationLesson => ({
  id: row.id as string,
  title: row.title as string,
  estimated_minutes: (row.estimated_minutes as number | null) ?? null,
  duration_is_manual: row.duration_is_manual === true,
  video_durations: (row.video_durations as Record<string, number> | null) ?? {},
});

/** Leçons d'un cours, dans l'ordre affiché, avec leurs blocs. */
export async function fetchCourseDurationLessons(courseId: string): Promise<DurationLessonWithBlocks[]> {
  const { data: modules, error: mErr } = await supabase
    .from("lms_modules").select("id, position").eq("course_id", courseId).order("position");
  if (mErr) throw mErr;
  if (!modules?.length) return [];
  const { data, error } = await supabase
    .from("lms_lessons").select(LESSON_COLUMNS).in("module_id", modules.map((m) => m.id)).order("position");
  if (error) throw error;
  const rank = new Map(modules.map((m, i) => [m.id, i]));
  const sorted = [...(data ?? [])].sort((a, b) => (rank.get(a.module_id) ?? 0) - (rank.get(b.module_id) ?? 0) || a.position - b.position);
  return attachBlocks(sorted.map(toLesson));
}

export async function fetchDurationLesson(lessonId: string): Promise<DurationLessonWithBlocks | null> {
  const { data, error } = await supabase.from("lms_lessons").select(LESSON_COLUMNS).eq("id", lessonId).maybeSingle();
  if (error) throw error;
  if (!data) return null;
  return (await attachBlocks([toLesson(data)]))[0];
}

/** Enregistre un relevé sur la leçon ; les blocs ne sont jamais modifiés. */
export async function saveLessonDurationReading(lessonId: string, reading: {
  video_durations: Record<string, number>;
  computed_kind: LessonKind;
  estimated_minutes: number;
}): Promise<void> {
  const { error } = await supabase
    .from("lms_lessons")
    .update({ ...reading, duration_computed_at: new Date().toISOString() })
    .eq("id", lessonId);
  if (error) throw error;
}

/** Durée saisie à la main (`manual: true`) ou retour au calcul (`manual: false`). */
export async function saveLessonMinutes(lessonId: string, minutes: number, manual: boolean): Promise<void> {
  const { error } = await supabase
    .from("lms_lessons")
    .update({ estimated_minutes: minutes, duration_is_manual: manual })
    .eq("id", lessonId);
  if (error) throw error;
}
