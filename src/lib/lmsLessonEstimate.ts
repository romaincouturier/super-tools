/**
 * Durée et type d'une leçon calculés depuis ses blocs visibles.
 * durée = vidéos + lecture (200 mots/min) + exercices (10 min, 15 avec dépôt)
 *       + 2 min par bloc interactif, arrondie aux 5 min supérieures, minimum 5.
 */
export type LessonKind = "video" | "exercise" | "mixed" | "reading" | "quiz";

export const LESSON_KIND_LABELS: Record<LessonKind, string> = {
  video: "Vidéo",
  exercise: "Exercice",
  mixed: "Mixte",
  reading: "Lecture",
  quiz: "Quiz",
};

export const INTERACTIVE_BLOCK_TYPES: readonly string[] = [
  "quiz", "fill_blanks", "drag_words", "self_assessment", "flip_cards", "image_hotspot",
];

export const WORDS_PER_MINUTE = 200;
export const EXERCISE_MINUTES = 10;
export const EXERCISE_WITH_DEPOSIT_MINUTES = 15;
export const INTERACTIVE_MINUTES = 2;
export const UNKNOWN_VIDEO_SECONDS = 5 * 60;

export interface EstimateBlock { type: string; hidden?: boolean | null; content?: unknown }

export interface LessonEstimate {
  minutes: number;
  kind: LessonKind;
  videoCount: number;
  /** Vidéos dont la durée est inconnue : forfait appliqué, à signaler dans l'éditeur. */
  unknownVideoCount: number;
  videoSeconds: number;
  words: number;
  exerciseCount: number;
  interactiveCount: number;
}

const SKIPPED_KEYS = /(^|_)(url|urls|id|color|style|variant|radius|padding|layout|mode|align)$/i;

function collectText(value: unknown, out: string[]): void {
  if (typeof value === "string") { out.push(value); return; }
  if (Array.isArray(value)) { value.forEach((v) => collectText(v, out)); return; }
  if (value && typeof value === "object") {
    for (const [key, v] of Object.entries(value as Record<string, unknown>)) {
      if (!SKIPPED_KEYS.test(key)) collectText(v, out);
    }
  }
}

export function countWords(content: unknown): number {
  const parts: string[] = [];
  collectText(content, parts);
  const text = parts.join(" ").replace(/<[^>]+>/g, " ").replace(/&[a-z#0-9]+;/gi, " ").trim();
  return text ? text.split(/\s+/).length : 0;
}

/** Identifiant stable d'une vidéo, sans paramètre de suivi (`?si=`). */
export function videoKey(url: string): string {
  const yt = url.match(/(?:youtu\.be\/|[?&]v=|\/embed\/|\/shorts\/)([\w-]{6,})/);
  return yt ? `youtube:${yt[1]}` : url.split("?")[0];
}

function videoUrls(block: EstimateBlock): string[] {
  const c = (block.content ?? {}) as Record<string, unknown>;
  if (block.type === "video") return typeof c.url === "string" && c.url ? [c.url] : [];
  if (block.type === "exercise") return typeof c.video_url === "string" && c.video_url ? [c.video_url] : [];
  return [];
}

export function computeLessonEstimate(
  blocks: EstimateBlock[],
  videoDurations: Record<string, number | null | undefined> = {},
): LessonEstimate {
  const visible = blocks.filter((b) => !b.hidden);
  let videoCount = 0, unknownVideoCount = 0, videoSeconds = 0, words = 0;
  let exerciseCount = 0, exerciseMinutes = 0, interactiveCount = 0, hasVideoBlock = false;

  for (const block of visible) {
    const c = (block.content ?? {}) as Record<string, unknown>;
    if (block.type === "video") hasVideoBlock = true;
    for (const url of videoUrls(block)) {
      videoCount++;
      const own = block.type === "video" ? Number(c.duration_seconds) : NaN;
      const known = own > 0 ? own : Number(videoDurations[videoKey(url)]);
      if (known > 0) videoSeconds += known;
      else { unknownVideoCount++; videoSeconds += UNKNOWN_VIDEO_SECONDS; }
    }
    if (block.type === "exercise") {
      exerciseCount++;
      exerciseMinutes += c.work_deposit_enabled === true ? EXERCISE_WITH_DEPOSIT_MINUTES : EXERCISE_MINUTES;
    }
    if (INTERACTIVE_BLOCK_TYPES.includes(block.type)) interactiveCount++;
    else if (block.type !== "video") words += countWords(block.content);
  }

  const raw = videoSeconds / 60 + words / WORDS_PER_MINUTE + exerciseMinutes + interactiveCount * INTERACTIVE_MINUTES;
  const minutes = Math.max(5, Math.ceil(raw / 5) * 5);

  const hasExercise = exerciseCount > 0;
  const kind: LessonKind = hasVideoBlock && hasExercise ? "mixed"
    : hasVideoBlock ? "video"
    : hasExercise ? "exercise"
    : visible.some((b) => b.type === "quiz") ? "quiz"
    : "reading";

  return { minutes, kind, videoCount, unknownVideoCount, videoSeconds, words, exerciseCount, interactiveCount };
}
