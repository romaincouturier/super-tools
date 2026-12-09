import { useCallback, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  computeLessonEstimate, lessonVideos, looksLikePlaceholderDurations, minutesToStore, pickLessonDurations,
  type LessonKind,
} from "@/lib/lmsLessonEstimate";
import { probeVideoDuration, releaseVideoDurationProbe } from "@/lib/videoDurationProbe";
import {
  fetchCourseDurationLessons, fetchDurationLesson, saveLessonDurationReading, saveLessonMinutes,
  type DurationLessonWithBlocks,
} from "@/services/lmsLessonDurations";

export interface DurationReadingRow {
  id: string;
  title: string;
  kind: LessonKind;
  minutes: number;
  /** Minutes calculées, différentes de `minutes` quand une saisie manuelle est conservée. */
  computedMinutes: number;
  manual: boolean;
  videoCount: number;
  missingVideoCount: number;
}

export interface DurationReadingResult { rows: DurationReadingRow[]; unreliable: boolean }

export type DurationReadingScope = { courseId: string } | { lessonId: string };

function invalidateLessons(qc: ReturnType<typeof useQueryClient>) {
  qc.invalidateQueries({ queryKey: ["lms-lesson"] });
  qc.invalidateQueries({ queryKey: ["lms-lessons"] });
  qc.invalidateQueries({ queryKey: ["lms-course-lessons"] });
}

/** Relève les durées des vidéos dans le navigateur, puis enregistre durée et type sur chaque leçon. */
export function useCollectLessonDurations() {
  const qc = useQueryClient();
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [running, setRunning] = useState(false);

  const run = useCallback(async (scope: DurationReadingScope): Promise<DurationReadingResult> => {
    setRunning(true);
    try {
      let lessons: DurationLessonWithBlocks[];
      if ("courseId" in scope) lessons = await fetchCourseDurationLessons(scope.courseId);
      else {
        const one = await fetchDurationLesson(scope.lessonId);
        lessons = one ? [one] : [];
      }

      const videos = new Map<string, string>();
      for (const lesson of lessons) for (const v of lessonVideos(lesson.blocks)) videos.set(v.key, v.url);
      const read: Record<string, number | null> = {};
      let done = 0;
      setProgress({ done, total: videos.size });
      for (const [key, url] of videos) {
        read[key] = await probeVideoDuration(key, url);
        setProgress({ done: ++done, total: videos.size });
      }

      const unreliable = looksLikePlaceholderDurations(read);
      const rows: DurationReadingRow[] = [];
      for (const lesson of lessons) {
        // Une durée déjà relevée est gardée quand la vidéo est illisible cette fois-ci.
        const known = { ...lesson.video_durations };
        if (!unreliable) for (const { key } of lessonVideos(lesson.blocks)) if (read[key]) known[key] = read[key] as number;
        const durations = pickLessonDurations(lesson.blocks, known);
        const estimate = computeLessonEstimate(lesson.blocks, durations);
        const minutes = minutesToStore(lesson.estimated_minutes, lesson.duration_is_manual, estimate.minutes);
        if (!unreliable) {
          await saveLessonDurationReading(lesson.id, { video_durations: durations, computed_kind: estimate.kind, estimated_minutes: minutes });
        }
        rows.push({
          id: lesson.id, title: lesson.title, kind: estimate.kind, minutes, computedMinutes: estimate.minutes,
          manual: lesson.duration_is_manual, videoCount: estimate.videoCount, missingVideoCount: estimate.unknownVideoCount,
        });
      }
      if (!unreliable) invalidateLessons(qc);
      return { rows, unreliable };
    } finally {
      releaseVideoDurationProbe();
      setRunning(false);
      setProgress(null);
    }
  }, [qc]);

  return { run, running, progress };
}

export function useSaveLessonMinutes() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ lessonId, minutes, manual }: { lessonId: string; minutes: number; manual: boolean }) =>
      saveLessonMinutes(lessonId, minutes, manual),
    onSuccess: () => invalidateLessons(qc),
  });
}
