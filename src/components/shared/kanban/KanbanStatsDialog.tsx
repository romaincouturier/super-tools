import { useMemo, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  ScatterChart,
  Scatter,
  ReferenceLine,
  ZAxis,
  Legend,
} from "recharts";
import { format, eachDayOfInterval, startOfDay, differenceInCalendarDays } from "date-fns";
import { fr } from "date-fns/locale";
import type { KanbanColumnDef, KanbanStatsItem } from "@/types/kanban";
import { useDemoMode } from "@/contexts/DemoModeContext";
import { maskAmount } from "@/lib/demoMask";
import { columnAtDay } from "@/lib/kanbanColumnAtDay";

interface KanbanStatsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  columns: KanbanColumnDef[];
  items: KanbanStatsItem[];
  /** Column IDs considered as "done" for cycle time calculation. */
  doneColumnIds?: string[];
  /** Column IDs representing "won" outcomes (shown in green on CFD). */
  wonColumnIds?: string[];
  /** Column IDs representing "lost" outcomes (shown in red on CFD). */
  lostColumnIds?: string[];
  tooltipColumnIds?: string[];
}

const CHART_COLORS = [
  "#6b7280", "#3b82f6", "#f59e0b", "#22c55e", "#ef4444",
  "#8b5cf6", "#ec4899", "#14b8a6", "#f97316", "#06b6d4",
];

/**
 * Build cumulative flow diagram data (counts and monetary values).
 * For each day, each item's column is resolved once (see columnAtDay), then
 * counted and summed per column. On a bounded range, won/lost columns contain
 * only outcomes closed since the range start; other columns remain snapshots.
 */
export function buildCFDSeries(
  items: KanbanStatsItem[],
  columns: KanbanColumnDef[],
  rangeDays: number | null = 365,
  wonColumnIds: string[] = [],
  lostColumnIds: string[] = [],
): { counts: Array<Record<string, unknown>>; values: Array<Record<string, unknown>> } {
  if (items.length === 0) return { counts: [], values: [] };

  let minTime = Infinity;
  for (const i of items) {
    const t = new Date(i.createdAt).getTime();
    if (t < minTime) minTime = t;
  }
  const maxDate = startOfDay(new Date());
  let rangeMin = startOfDay(new Date(minTime));
  if (rangeDays !== null && differenceInCalendarDays(maxDate, rangeMin) > rangeDays) {
    rangeMin = new Date(maxDate);
    rangeMin.setDate(rangeMin.getDate() - rangeDays);
  }

  const days = eachDayOfInterval({ start: rangeMin, end: maxDate });
  const sortedCols = [...columns].sort((a, b) => a.position - b.position);
  const entryColId = sortedCols[0]?.id;
  const counts: Array<Record<string, unknown>> = [];
  const values: Array<Record<string, unknown>> = [];

  for (const day of days) {
    const dayEnd = new Date(day);
    dayEnd.setHours(23, 59, 59, 999);
    const label = format(day, rangeDays === null || rangeDays > 365 ? "dd/MM/yy" : "dd/MM", { locale: fr });
    const countRow: Record<string, unknown> = { date: label, _raw: day };
    const valueRow: Record<string, unknown> = { date: label, _raw: day };
    for (const col of sortedCols) {
      countRow[col.id] = 0;
      valueRow[col.id] = 0;
    }
    for (const item of items) {
      const col = columnAtDay(item, dayEnd, entryColId);
      if (col === null || !(col in countRow)) continue;
      if (rangeDays !== null && (wonColumnIds.includes(col) || lostColumnIds.includes(col))) {
        const completedTime = item.completedAt ? new Date(item.completedAt).getTime() : NaN;
        if (!Number.isFinite(completedTime) || completedTime < rangeMin.getTime() || completedTime > dayEnd.getTime()) continue;
      }
      countRow[col] = (countRow[col] as number) + 1;
      valueRow[col] = (valueRow[col] as number) + (item.value ?? 0);
    }
    counts.push(countRow);
    values.push(valueRow);
  }

  return { counts, values };
}

const CFD_RANGES: Array<{ key: string; label: string; days: number | null }> = [
  { key: "30", label: "30 jours", days: 30 },
  { key: "90", label: "3 mois", days: 90 },
  { key: "180", label: "6 mois", days: 180 },
  { key: "365", label: "1 an", days: 365 },
  { key: "all", label: "Tout", days: null },
];

const formatEuro = (value: number) =>
  `${Math.round(value).toLocaleString("fr-FR")} €`;

/**
 * Build control chart data: cycle time per completed item.
 */
function buildControlChartData(
  items: KanbanStatsItem[],
  doneColumnIds: string[],
  rangeDays: number | null = null,
): { points: Array<{ name: string; cycleTime: number; date: number }>; mean: number; ucl: number; lcl: number } {
  const completedItems = items.filter(
    (item) =>
      doneColumnIds.includes(item.columnId) && item.completedAt,
  );
  const minTime = rangeDays === null ? -Infinity
    : startOfDay(new Date()).getTime() - rangeDays * 86_400_000;

  const points = completedItems
    .map((item) => {
      const created = new Date(item.createdAt);
      const completed = new Date(item.completedAt!);
      const cycleTime = differenceInCalendarDays(completed, created);
      return {
        name: format(completed, "dd/MM", { locale: fr }),
        cycleTime: Math.max(cycleTime, 0),
        date: completed.getTime(),
      };
    })
    .filter((p) => p.date >= minTime)
    .sort((a, b) => a.date - b.date);

  if (points.length === 0) {
    return { points: [], mean: 0, ucl: 0, lcl: 0 };
  }

  const mean = points.reduce((s, p) => s + p.cycleTime, 0) / points.length;
  const variance = points.reduce((s, p) => s + (p.cycleTime - mean) ** 2, 0) / points.length;
  const stdDev = Math.sqrt(variance);
  const ucl = mean + 2 * stdDev;
  const lcl = Math.max(0, mean - 2 * stdDev);

  return { points, mean, ucl, lcl };
}

/**
 * Forme de ReferenceLine qui affiche sa valeur au survol. Une zone de survol
 * transparente élargit la cible, un trait de 1-2px étant difficile à viser.
 */
function HoverableLine({ hoverLabel, ...props }: React.SVGProps<SVGLineElement> & { hoverLabel: string }) {
  const [hovered, setHovered] = useState(false);
  const { x1, y1, x2, y2 } = props;
  if ([x1, y1, x2, y2].some((v) => typeof v !== "number")) return null;
  const x = Math.min(x1 as number, x2 as number) + 8;
  const y = (y1 as number) - 8;
  const width = hoverLabel.length * 6.5 + 12;

  return (
    <g onMouseEnter={() => setHovered(true)} onMouseLeave={() => setHovered(false)}>
      <line {...props} strokeWidth={hovered ? 3 : props.strokeWidth} />
      <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="transparent" strokeWidth={12} style={{ pointerEvents: "stroke" }} />
      {hovered && (
        <g style={{ pointerEvents: "none" }}>
          <rect x={x} y={y - 16} width={width} height={20} rx={4} fill="white" stroke={props.stroke} />
          <text x={x + 6} y={y - 2} fontSize={11} fill={props.stroke}>{hoverLabel}</text>
        </g>
      )}
    </g>
  );
}

const WON_COLOR = "#22c55e";
const LOST_COLOR = "#ef4444";

export default function KanbanStatsDialog({
  open,
  onOpenChange,
  columns,
  items,
  doneColumnIds,
  wonColumnIds = [],
  lostColumnIds = [],
  tooltipColumnIds,
}: KanbanStatsDialogProps) {
  const { isDemoMode } = useDemoMode();
  const formatValue = (v: number) => (isDemoMode ? maskAmount(v) : formatEuro(v));

  const sortedCols = useMemo(
    () => [...columns].sort((a, b) => a.position - b.position),
    [columns],
  );

  // For CFD stacking: reverse so early pipeline stages sit on top (standard CFD convention)
  const reversedCols = useMemo(() => [...sortedCols].reverse(), [sortedCols]);
  const tooltipOrder = tooltipColumnIds ?? sortedCols.map((col) => col.id);
  const tooltipItemSorter = (item: { dataKey?: unknown }) => {
    const index = tooltipOrder.indexOf(String(item.dataKey));
    return index < 0 ? tooltipOrder.length : index;
  };

  const resolvedDoneIds = useMemo(() => {
    if (doneColumnIds && doneColumnIds.length > 0) return doneColumnIds;
    // Default: last column is "done"
    return sortedCols.length > 0 ? [sortedCols[sortedCols.length - 1].id] : [];
  }, [doneColumnIds, sortedCols]);

  const [cfdRangeKey, setCfdRangeKey] = useState("90");
  const cfdRangeDays = CFD_RANGES.find((r) => r.key === cfdRangeKey)?.days ?? 90;

  // Heavy computations run only while the dialog is open.
  const cfdSeries = useMemo(
    () => (open ? buildCFDSeries(items, columns, cfdRangeDays, wonColumnIds, lostColumnIds) : { counts: [], values: [] }),
    [open, items, columns, cfdRangeDays, wonColumnIds, lostColumnIds],
  );
  const cfdData = cfdSeries.counts;
  const latestCfd = cfdData[cfdData.length - 1];
  const periodWonCount = latestCfd
    ? wonColumnIds.reduce((sum, id) => sum + (Number(latestCfd[id]) || 0), 0)
    : 0;
  const periodLostCount = latestCfd
    ? lostColumnIds.reduce((sum, id) => sum + (Number(latestCfd[id]) || 0), 0)
    : 0;
  const selectedRangeLabel = cfdRangeKey === "all"
    ? "tout l’historique"
    : CFD_RANGES.find((r) => r.key === cfdRangeKey)?.label.toLocaleLowerCase("fr") ?? "3 mois";
  const controlChart = useMemo(
    () => (open ? buildControlChartData(items, resolvedDoneIds, cfdRangeDays) : { points: [], mean: 0, ucl: 0, lcl: 0 }),
    [open, items, resolvedDoneIds, cfdRangeDays],
  );

  const hasValues = useMemo(
    () => items.some((i) => (i.value ?? 0) > 0),
    [items],
  );
  const valueCfdData = hasValues ? cfdSeries.values : [];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-full sm:max-w-3xl max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Statistiques du tableau</DialogTitle>
        </DialogHeader>

        <Tabs defaultValue="cfd" className="w-full">
          <TabsList className="w-full">
            <TabsTrigger value="cfd" className="flex-1">Flux cumulé</TabsTrigger>
            {hasValues && (
              <TabsTrigger value="value-cfd" className="flex-1">Flux cumulé de valeur</TabsTrigger>
            )}
            <TabsTrigger value="control" className="flex-1">Carte de contrôle</TabsTrigger>
          </TabsList>

          <TabsContent value="cfd" className="mt-4">
            <div className="flex flex-wrap items-center gap-1 mb-3" role="group" aria-label="Période">
              <span className="text-xs text-muted-foreground mr-1">Période :</span>
              {CFD_RANGES.map((r) => (
                <Button key={r.key} type="button" size="sm" variant={cfdRangeKey === r.key ? "default" : "outline"} className="h-7 px-2 text-xs" onClick={() => setCfdRangeKey(r.key)}>
                  {r.label}
                </Button>
              ))}
            </div>
            {latestCfd && (wonColumnIds.length > 0 || lostColumnIds.length > 0) && (
              <p className="text-sm mb-3" aria-live="polite">
                Sur {selectedRangeLabel} : <strong>{periodWonCount} gagnée{periodWonCount > 1 ? "s" : ""}</strong>
                {" · "}<strong>{periodLostCount} perdue{periodLostCount > 1 ? "s" : ""}</strong>
              </p>
            )}
            {cfdData.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-8">
                Pas encore de données pour le diagramme de flux cumulé.
              </p>
            ) : (
              <div className="h-[350px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={cfdData} margin={{ top: 5, right: 10, left: 0, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                    <XAxis
                      dataKey="date"
                      tick={{ fontSize: 11 }}
                      interval="preserveStartEnd"
                    />
                    <YAxis tick={{ fontSize: 11 }} allowDecimals={false} />
                    <Tooltip
                      itemSorter={tooltipItemSorter}
                      contentStyle={{ fontSize: 12 }}
                      labelStyle={{ fontWeight: "bold" }}
                    />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    {reversedCols.map((col) => {
                      const isWon = wonColumnIds.includes(col.id);
                      const isLost = lostColumnIds.includes(col.id);
                      const originalIndex = sortedCols.findIndex((c) => c.id === col.id);
                      const color = isWon
                        ? WON_COLOR
                        : isLost
                          ? LOST_COLOR
                          : col.color || CHART_COLORS[originalIndex % CHART_COLORS.length];
                      return (
                        <Area
                          key={col.id}
                          type="monotone"
                          dataKey={col.id}
                          name={col.name}
                          stackId="1"
                          stroke={color}
                          fill={color}
                          fillOpacity={isWon || isLost ? 0.75 : 0.6}
                        />
                      );
                    })}
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            )}
            <p className="text-xs text-muted-foreground mt-2">
              Gagné et Perdu cumulent les affaires closes sur la période ; les autres colonnes montrent l’encours à chaque date. Les clôtures sans date sont comptées uniquement dans « Tout ».
            </p>
          </TabsContent>

          {hasValues && (
            <TabsContent value="value-cfd" className="mt-4">
              <div className="flex flex-wrap items-center gap-1 mb-3" role="group" aria-label="Période">
              <span className="text-xs text-muted-foreground mr-1">Période :</span>
              {CFD_RANGES.map((r) => (
                <Button key={r.key} type="button" size="sm" variant={cfdRangeKey === r.key ? "default" : "outline"} className="h-7 px-2 text-xs" onClick={() => setCfdRangeKey(r.key)}>
                  {r.label}
                </Button>
              ))}
            </div>
              {valueCfdData.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-8">
                  Pas encore de données pour le diagramme de flux cumulé de valeur.
                </p>
              ) : (
                <div className="h-[350px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={valueCfdData} margin={{ top: 5, right: 10, left: 0, bottom: 5 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                      <XAxis
                        dataKey="date"
                        tick={{ fontSize: 11 }}
                        interval="preserveStartEnd"
                      />
                      <YAxis
                        tick={{ fontSize: 11 }}
                        width={70}
                        tickFormatter={(v: number) => formatValue(v)}
                      />
                      <Tooltip
                        itemSorter={tooltipItemSorter}
                        contentStyle={{ fontSize: 12 }}
                        labelStyle={{ fontWeight: "bold" }}
                        formatter={(value: number, name: string) => [formatValue(value), name]}
                      />
                      <Legend wrapperStyle={{ fontSize: 11 }} />
                      {reversedCols.map((col) => {
                        const isWon = wonColumnIds.includes(col.id);
                        const isLost = lostColumnIds.includes(col.id);
                        const originalIndex = sortedCols.findIndex((c) => c.id === col.id);
                        const color = isWon
                          ? WON_COLOR
                          : isLost
                            ? LOST_COLOR
                            : col.color || CHART_COLORS[originalIndex % CHART_COLORS.length];
                        return (
                          <Area
                            key={col.id}
                            type="monotone"
                            dataKey={col.id}
                            name={col.name}
                            stackId="1"
                            stroke={color}
                            fill={color}
                            fillOpacity={isWon || isLost ? 0.75 : 0.6}
                          />
                        );
                      })}
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              )}
              <p className="text-xs text-muted-foreground mt-2">
                Gagné et Perdu cumulent les montants des affaires closes sur la période ; les autres colonnes montrent la valeur de l’encours à chaque date.
              </p>
            </TabsContent>
          )}

          <TabsContent value="control" className="mt-4">
            <div className="flex flex-wrap items-center gap-1 mb-3" role="group" aria-label="Période">
              <span className="text-xs text-muted-foreground mr-1">Période :</span>
              {CFD_RANGES.map((r) => (
                <Button key={r.key} type="button" size="sm" variant={cfdRangeKey === r.key ? "default" : "outline"} className="h-7 px-2 text-xs" onClick={() => setCfdRangeKey(r.key)}>
                  {r.label}
                </Button>
              ))}
            </div>
            {controlChart.points.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-8">
                Aucun élément terminé sur cette période.
              </p>
            ) : (
              <div className="h-[350px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <ScatterChart data={controlChart.points} margin={{ top: 5, right: 10, left: 0, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                    <XAxis
                      dataKey="date"
                      type="number"
                      scale="time"
                      domain={["dataMin", "dataMax"]}
                      tickFormatter={(v: number) => format(new Date(v), "dd/MM/yy", { locale: fr })}
                      tick={{ fontSize: 11 }}
                      name="Date"
                    />
                    <YAxis
                      dataKey="cycleTime"
                      tick={{ fontSize: 11 }}
                      name="Cycle (jours)"
                      label={{ value: "jours", angle: -90, position: "insideLeft", style: { fontSize: 11 } }}
                    />
                    <ZAxis range={[40, 40]} />
                    <Tooltip
                      contentStyle={{ fontSize: 12 }}
                      formatter={(value: number, name: string) => name === "Date" ? [format(new Date(value), "dd/MM/yyyy", { locale: fr }), "Clôture"] : [`${value} jours`, "Temps de cycle"]}
                    />
                    <Legend verticalAlign="top" height={30} />
                    <ReferenceLine
                      y={controlChart.mean}
                      stroke="#3b82f6"
                      strokeWidth={2}
                      shape={<HoverableLine hoverLabel={`Moyenne : ${controlChart.mean.toFixed(1)} jours`} />}
                      label={{ value: `Moy: ${controlChart.mean.toFixed(1)}j`, position: "right", fill: "#3b82f6", fontSize: 11 }}
                    />
                    <ReferenceLine
                      y={controlChart.ucl}
                      stroke="#ef4444"
                      strokeDasharray="5 5"
                      shape={<HoverableLine hoverLabel={`Limite haute (UCL) : ${controlChart.ucl.toFixed(1)} jours`} />}
                      label={{ value: `UCL: ${controlChart.ucl.toFixed(1)}j`, position: "right", fill: "#ef4444", fontSize: 11 }}
                    />
                    {controlChart.lcl > 0 && (
                      <ReferenceLine
                        y={controlChart.lcl}
                        stroke="#22c55e"
                        strokeDasharray="5 5"
                        shape={<HoverableLine hoverLabel={`Limite basse (LCL) : ${controlChart.lcl.toFixed(1)} jours`} />}
                        label={{ value: `LCL: ${controlChart.lcl.toFixed(1)}j`, position: "right", fill: "#22c55e", fontSize: 11 }}
                      />
                    )}
                    <Scatter
                      name="Temps de cycle"
                      data={controlChart.points}
                      fill="#3b82f6"
                    />
                  </ScatterChart>
                </ResponsiveContainer>
              </div>
            )}
            <p className="text-xs text-muted-foreground mt-2">
              La carte de contrôle montre le temps de cycle de chaque élément terminé, avec la moyenne et les limites de contrôle (2 écarts-types).
            </p>
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}
