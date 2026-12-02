import type { ReactNode } from "react";
import { useDroppable } from "@dnd-kit/core";
import { ChevronLeft, ChevronRight, StickyNote } from "lucide-react";
import CalendarNote from "@/components/social/CalendarNote";
import SocialListView from "@/components/social/SocialListView";
import VisualTile, { useTileTitle } from "@/components/social/VisualTile";
import { cardChannels } from "@/components/social/ChannelIcons";
import { STATUS_DOT_CLASSES } from "@/components/social/ContentCard";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useState } from "react";
import ContentCard from "@/components/social/ContentCard";
import { Button } from "@/components/ui/button";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { cn } from "@/lib/utils";
import {
  collapseEmptyWeeks,
  type CalendarCard,
  type CalendarDay,
  type SocialCalendarNote,
  type SocialChannel,
  type SocialTheme,
} from "@/services/socialContents";

export type CalendarView = "month" | "week";

export type CalendarDisplay = "visuals" | "list";

export const DAY_DROP_PREFIX = "day:";

const dayLabel = (key: string, withMonth: boolean) =>
  new Intl.DateTimeFormat("fr-FR", withMonth ? { day: "numeric", month: "long", timeZone: "UTC" } : { day: "numeric", timeZone: "UTC" })
    .format(new Date(`${key}T12:00:00Z`));
const rangeLabel = (from: string, to: string) =>
  from === to ? dayLabel(from, true) : `${dayLabel(from, from.slice(0, 7) !== to.slice(0, 7))} → ${dayLabel(to, true)}`;

const WEEKDAYS = ["Lun.", "Mar.", "Mer.", "Jeu.", "Ven.", "Sam.", "Dim."];

interface SocialCalendarProps {
  view: CalendarView;
  onViewChange: (view: CalendarView) => void;
  display: CalendarDisplay;
  onDisplayChange: (display: CalendarDisplay) => void;
  /** Synthèse et accès aux non planifiés, sous la barre de navigation. */
  summary?: ReactNode;
  title: string;
  weeks: CalendarDay[][];
  todayKey: string;
  cardsByDay: Map<string, CalendarCard[]>;
  /** Notes par jour : jamais filtrées. */
  notesByDay: Map<string, SocialCalendarNote[]>;
  channelsById: Map<string, SocialChannel>;
  themesById: ReadonlyMap<string, SocialTheme>;
  onPrevious: () => void;
  onNext: () => void;
  onToday: () => void;
  onOpen: (groupId: string) => void;
  onAddNote: (dayKey: string) => void;
  onOpenNote: (note: SocialCalendarNote) => void;
}

function MoreTitle({ card }: { card: CalendarCard }) {
  return <span className="truncate">{useTileTitle(card)}</span>;
}

function MoreCards({ cards, channelsById, onOpen }: { cards: CalendarCard[]; channelsById: Map<string, SocialChannel>; onOpen: (groupId: string) => void }) {
  const [open, setOpen] = useState(false);
  // Rendu dans la vignette : les événements (portail compris) ne doivent pas l'ouvrir ni la déplacer.
  const stop = (e: { stopPropagation: () => void }) => e.stopPropagation();
  return (
    <span onClick={stop} onPointerDown={stop} onKeyDown={stop}>
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label={`${cards.length} autres publications`}
          onMouseEnter={() => setOpen(true)}
          onPointerDown={(e) => e.stopPropagation()}
          className="absolute -bottom-1.5 -right-1.5 z-10 rounded-full bg-foreground px-1.5 text-[11px] font-semibold leading-5 text-background shadow ring-2 ring-background"
        >
          +{cards.length}
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-64 space-y-1 p-2" onMouseLeave={() => setOpen(false)}>
        {cards.map((card) => (
          <button
            key={`${card.group.id}@${card.scheduledAt ?? ""}`}
            type="button"
            onClick={() => { setOpen(false); onOpen(card.group.id); }}
            className="flex w-full items-center gap-2 rounded px-1.5 py-1 text-left text-xs hover:bg-accent"
          >
            <span className={cn("h-2 w-2 shrink-0 rounded-full", STATUS_DOT_CLASSES[card.status])} aria-hidden="true" />
            <MoreTitle card={card} />
            <span className="ml-auto shrink-0 text-[10px] font-bold text-muted-foreground">
              {cardChannels(card.posts, channelsById).map((c) => c.abbreviation).join(" ")}
            </span>
          </button>
        ))}
      </PopoverContent>
    </Popover>
    </span>
  );
}

function DayCell({ day, isToday, cards, notes, channelsById, themesById, onOpen, onAddNote, onOpenNote, tall, visuals, weekend }: {
  day: CalendarDay;
  isToday: boolean;
  cards: CalendarCard[];
  notes: SocialCalendarNote[];
  channelsById: Map<string, SocialChannel>;
  themesById: ReadonlyMap<string, SocialTheme>;
  onOpen: (groupId: string) => void;
  onAddNote: (dayKey: string) => void;
  onOpenNote: (note: SocialCalendarNote) => void;
  tall: boolean;
  visuals: boolean;
  weekend: boolean;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: `${DAY_DROP_PREFIX}${day.key}` });
  return (
    <div
      ref={setNodeRef}
      data-testid={`day-${day.key}`}
      className={cn(
        "group border-t border-l p-1 space-y-1 min-w-0",
        visuals && !tall ? "h-[13.5rem] overflow-hidden" : tall ? "min-h-[16rem]" : "min-h-[6.5rem]",
        !day.inMonth && "bg-muted/40 text-muted-foreground",
        visuals && weekend && day.inMonth && "bg-muted/20",
        isOver && "bg-primary/10",
      )}
    >
      <div className="flex items-center justify-end gap-1">
        <button
          type="button"
          aria-label={`Ajouter une note le ${day.key}`}
          title="Ajouter une note"
          onClick={() => onAddNote(day.key)}
          className="mr-auto inline-flex h-5 w-5 items-center justify-center rounded text-muted-foreground opacity-0 hover:bg-accent group-hover:opacity-100 focus-visible:opacity-100 [@media(hover:none)]:opacity-100"
        >
          <StickyNote className="h-3 w-3" />
        </button>
        <span
          className={cn(
            "text-xs tabular-nums h-5 min-w-5 px-1 rounded-full inline-flex items-center justify-center",
            isToday && "bg-primary text-primary-foreground font-semibold",
          )}
          aria-current={isToday ? "date" : undefined}
        >
          {Number(day.key.slice(8, 10))}
        </span>
      </div>
      {notes.map((note) => <CalendarNote key={note.id} note={note} onOpen={onOpenNote} />)}
      {visuals ? (
        tall ? (
          <div className="grid grid-cols-1 gap-1.5">
            {cards.map((card) => <VisualTile key={`${card.group.id}@${card.scheduledAt ?? ""}`} card={card} channelsById={channelsById} themesById={themesById} onOpen={onOpen} />)}
          </div>
        ) : cards.length > 0 && (
          <VisualTile
            card={cards[0]}
            channelsById={channelsById}
            themesById={themesById}
            onOpen={onOpen}
            overlay={cards.length > 1 ? <MoreCards cards={cards.slice(1)} channelsById={channelsById} onOpen={onOpen} /> : undefined}
          />
        )
      ) : cards.map((card) => <ContentCard key={`${card.group.id}@${card.scheduledAt ?? ""}`} card={card} channelsById={channelsById} themesById={themesById} onOpen={onOpen} />)}
    </div>
  );
}

export default function SocialCalendar({
  view, onViewChange, display, onDisplayChange, summary, title, weeks, todayKey, cardsByDay, notesByDay, channelsById, themesById, onPrevious, onNext, onToday, onOpen,
  onAddNote, onOpenNote,
}: SocialCalendarProps) {
  const hasContent = (key: string) => (cardsByDay.get(key)?.length ?? 0) > 0 || (notesByDay.get(key)?.length ?? 0) > 0;
  const blocks = view === "month"
    ? collapseEmptyWeeks(weeks, hasContent)
    : weeks.map((days) => ({ kind: "week" as const, days }));
  return (
    <section className="flex-1 min-w-0 space-y-2" aria-label="Calendrier">
      <div className="flex flex-wrap items-center gap-2">
        <Button variant="outline" size="icon" aria-label="Précédent" onClick={onPrevious}><ChevronLeft className="h-4 w-4" /></Button>
        <Button variant="outline" size="icon" aria-label="Suivant" onClick={onNext}><ChevronRight className="h-4 w-4" /></Button>
        <Button variant="outline" size="sm" onClick={onToday}>Aujourd'hui</Button>
        <h2 className="text-base font-semibold first-letter:uppercase">{title}</h2>
        <ToggleGroup
          type="single"
          size="sm"
          value={display}
          onValueChange={(v) => { if (v) onDisplayChange(v as CalendarDisplay); }}
          className="ml-auto"
          aria-label="Affichage"
        >
          <ToggleGroupItem value="visuals">Visuels</ToggleGroupItem>
          <ToggleGroupItem value="list">Liste</ToggleGroupItem>
        </ToggleGroup>
        <ToggleGroup
          type="single"
          size="sm"
          value={view}
          onValueChange={(v) => { if (v) onViewChange(v as CalendarView); }}
          aria-label="Période"
        >
          <ToggleGroupItem value="month">Mois</ToggleGroupItem>
          <ToggleGroupItem value="week">Semaine</ToggleGroupItem>
        </ToggleGroup>
      </div>
      {summary}
      {display === "list" ? (
        <SocialListView weeks={weeks} cardsByDay={cardsByDay} channelsById={channelsById} onOpen={onOpen} />
      ) : (
      <div className="overflow-x-auto">
        <div className="min-w-[44rem] border-r border-b rounded">
          <div className="grid grid-cols-7">
            {WEEKDAYS.map((d) => <div key={d} className="border-l px-1 py-1 text-xs font-medium text-muted-foreground">{d}</div>)}
          </div>
          {blocks.map((block) => block.kind === "empty" ? (
            <div key={block.from} className="border-t border-l px-2 py-1.5 text-xs text-muted-foreground" data-testid="social-empty-weeks">
              {rangeLabel(block.from, block.to)} · rien de prévu
            </div>
          ) : (
            <div key={block.days[0].key} className="grid grid-cols-7">
              {block.days.map((day, i) => (
                <DayCell
                  key={day.key}
                  day={day}
                  isToday={day.key === todayKey}
                  cards={cardsByDay.get(day.key) ?? []}
                  notes={notesByDay.get(day.key) ?? []}
                  channelsById={channelsById}
                  themesById={themesById}
                  onOpen={onOpen}
                  onAddNote={onAddNote}
                  onOpenNote={onOpenNote}
                  tall={view === "week"}
                  visuals
                  weekend={i >= 5}
                />
              ))}
            </div>
          ))}
        </div>
      </div>
      )}
    </section>
  );
}
