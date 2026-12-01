import ChannelIcons, { cardChannels } from "@/components/social/ChannelIcons";
import { Badge } from "@/components/ui/badge";
import { useDemoMode } from "@/contexts/DemoModeContext";
import { maskText } from "@/lib/demoMask";
import {
  cardLabel,
  cardNeedsAction,
  stripChannelPrefix,
  type CalendarCard,
  type CalendarDay,
  type SocialChannel,
} from "@/services/socialContents";

const fmt = (key: string, opts: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat("fr-FR", { ...opts, timeZone: "UTC" }).format(new Date(`${key}T12:00:00Z`));

interface SocialListViewProps {
  weeks: CalendarDay[][];
  cardsByDay: Map<string, CalendarCard[]>;
  channelsById: Map<string, SocialChannel>;
  onOpen: (groupId: string) => void;
}

/** Une ligne par publication, regroupée par semaine. */
export default function SocialListView({ weeks, cardsByDay, channelsById, onOpen }: SocialListViewProps) {
  const { isDemoMode } = useDemoMode();
  return (
    <div className="space-y-3" data-testid="social-list-view">
      {weeks.map((week) => {
        const rows = week.flatMap((d) => (cardsByDay.get(d.key) ?? []).map((card) => ({ day: d.key, card })));
        return (
          <section key={week[0].key} className="rounded border">
            <h3 className="flex items-center gap-2 border-b bg-muted/40 px-3 py-1.5 text-xs font-medium">
              Semaine du {fmt(week[0].key, { day: "numeric", month: "long" })}
              <span className="text-muted-foreground">· {rows.length} publication{rows.length > 1 ? "s" : ""}</span>
            </h3>
            {rows.length === 0 ? (
              <p className="px-3 py-2 text-xs text-muted-foreground">Rien de prévu</p>
            ) : (
              <ul className="divide-y">
                {rows.map(({ day, card }) => {
                  const raw = cardLabel(card.group, card.posts[0]?.text ?? "");
                  const title = raw ? stripChannelPrefix(isDemoMode ? maskText(raw) : raw) : "Sans texte";
                  const action = cardNeedsAction(card);
                  return (
                    <li key={card.group.id}>
                      <button
                        type="button"
                        onClick={() => onOpen(card.group.id)}
                        className="flex w-full items-center gap-3 px-3 py-1.5 text-left text-sm hover:bg-accent/50"
                      >
                        <span className="w-20 shrink-0 text-xs tabular-nums text-muted-foreground first-letter:uppercase">
                          {fmt(day, { weekday: "short", day: "numeric", month: "short" })}
                        </span>
                        <ChannelIcons channels={cardChannels(card.posts, channelsById)} className="w-16 shrink-0" />
                        <span className="min-w-0 flex-1">{title}</span>
                        {action === "alert" && <Badge variant="outline" className="shrink-0 border-amber-400 text-amber-700">À traiter</Badge>}
                        {action === "to_validate" && <Badge variant="secondary" className="shrink-0">À valider</Badge>}
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        );
      })}
    </div>
  );
}
