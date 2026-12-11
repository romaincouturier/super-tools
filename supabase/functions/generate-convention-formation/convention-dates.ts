import { formatDateFr } from "../_shared/date-utils.ts";

export function resolveConventionDates(
  training: { format_formation: string | null; start_date: string | null; end_date: string | null },
  scheduleDates: string,
): string {
  if (training.format_formation !== "e_learning") return scheduleDates;
  if (!training.start_date) return "Accès permanent";
  return `Du ${formatDateFr(training.start_date)} au ${formatDateFr(training.end_date || training.start_date)}`;
}