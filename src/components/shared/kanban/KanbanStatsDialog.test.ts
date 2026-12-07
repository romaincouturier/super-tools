import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { KanbanColumnDef, KanbanStatsItem } from "@/types/kanban";
import { buildCFDSeries } from "./KanbanStatsDialog";

const columns: KanbanColumnDef[] = [
  { id: "open", name: "En cours", position: 0 },
  { id: "won", name: "Gagné", position: 1 },
  { id: "lost", name: "Perdu", position: 2 },
];

const items: KanbanStatsItem[] = [
  { id: "old-won", columnId: "won", createdAt: "2026-01-01", completedAt: "2026-09-01", currentColumnAsOf: "2026-12-07", value: 1000 },
  { id: "recent-won", columnId: "won", createdAt: "2026-10-01", completedAt: "2026-11-20", currentColumnAsOf: "2026-12-07", value: 100 },
  { id: "recent-lost", columnId: "lost", createdAt: "2026-10-01", completedAt: "2026-12-01", currentColumnAsOf: "2026-12-07", value: 50 },
  { id: "open", columnId: "open", createdAt: "2026-10-01", currentColumnAsOf: "2026-12-07", value: 25 },
];

const rowAt = (rows: Array<Record<string, unknown>>, date: string) =>
  rows.find((row) => (row._raw as Date).toISOString().slice(0, 10) === date);

describe("flux cumulé sur une période", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-07T12:00:00Z"));
  });

  afterEach(() => vi.useRealTimers());

  it("compte uniquement les gains et pertes clos pendant les 30 jours, tout en gardant l’encours", () => {
    const series = buildCFDSeries(items, columns, 30, ["won"], ["lost"]);
    const latest = series.counts[series.counts.length - 1];
    const latestValues = series.values[series.values.length - 1];

    expect(latest.won).toBe(1);
    expect(latest.lost).toBe(1);
    expect(latest.open).toBe(1);
    expect(latestValues.won).toBe(100);
    expect(latestValues.lost).toBe(50);
  });

  it("fait apparaître un gain seulement à partir de sa date de clôture", () => {
    const { counts } = buildCFDSeries(items, columns, 30, ["won"], ["lost"]);

    expect(rowAt(counts, "2026-11-19")?.won).toBe(0);
    expect(rowAt(counts, "2026-11-20")?.won).toBe(1);
  });

  it("conserve tout l’historique et les clôtures sans date avec l’option Tout", () => {
    const undatedWon: KanbanStatsItem = {
      id: "undated-won", columnId: "won", createdAt: "2026-01-01", completedAt: null,
      currentColumnAsOf: "2026-12-07", value: 10,
    };
    const all = buildCFDSeries([...items, undatedWon], columns, null, ["won"], ["lost"]);
    const period = buildCFDSeries([...items, undatedWon], columns, 30, ["won"], ["lost"]);

    expect(all.counts[all.counts.length - 1].won).toBe(3);
    expect(period.counts[period.counts.length - 1].won).toBe(1);
  });
});
