import type { ReactNode } from "react";
import { useDraggable } from "@dnd-kit/core";
import { FileText, ImageOff } from "lucide-react";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cardChannels } from "@/components/social/ChannelIcons";
import { STATUS_DOT_CLASSES } from "@/components/social/ContentCard";
import { useDemoMode } from "@/contexts/DemoModeContext";
import { maskText } from "@/lib/demoMask";
import { cn } from "@/lib/utils";
import {
  DISPLAY_STATUS_LABELS, cardLabel, groupThemeIds, stripChannelPrefix,
  type CalendarCard, type SocialChannel, type SocialTheme,
} from "@/services/socialContents";

interface VisualTileProps {
  card: CalendarCard;
  channelsById: Map<string, SocialChannel>;
  themesById?: ReadonlyMap<string, SocialTheme>;
  onOpen: (groupId: string) => void;
  /** Accroché au coin bas-droit de la vignette (badge « +N »). */
  overlay?: ReactNode;
}

export function useTileTitle(card: CalendarCard) {
  const { isDemoMode } = useDemoMode();
  const raw = cardLabel(card.group, card.posts[0]?.text ?? "");
  return raw ? stripChannelPrefix(isDemoMode ? maskText(raw) : raw) : "Sans texte";
}

/** Vignette au format du visuel (4:5 post, 9:16 story), sans recadrage, statut, expertise et réseaux visibles. */
export default function VisualTile({ card, channelsById, themesById, onOpen, overlay }: VisualTileProps) {
  const published = card.group.posts.length > 0 && card.group.posts.every((p) => p.publication_status === "published");
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id: `${card.group.id}@${card.scheduledAt ?? ""}`, data: { card }, disabled: published });
  const title = useTileTitle(card);
  const withMedia = card.posts.find((p) => p.media_id);
  const cover = withMedia ? (withMedia.cover ?? { file_url: null, mime_type: null }) : null;
  const isPdf = cover?.mime_type === "application/pdf";
  const vertical = card.group.format !== "post";
  const theme = themesById ? groupThemeIds(card.group).map((id) => themesById.get(id)).find(Boolean) : undefined;
  const channels = cardChannels(card.posts, channelsById);

  return (
    <div
      ref={setNodeRef}
      {...attributes}
      {...listeners}
      role="button"
      tabIndex={0}
      aria-label={title}
      data-testid={`social-card-${card.group.id}`}
      onClick={() => onOpen(card.group.id)}
      onKeyDown={(e) => {
        listeners?.onKeyDown?.(e);
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onOpen(card.group.id); }
      }}
      className={cn("min-w-0 space-y-0.5", published ? "cursor-pointer" : "cursor-grab active:cursor-grabbing", isDragging && "opacity-50")}
    >
      <div className="flex h-[10.5rem] w-full justify-center rounded-md bg-muted/60">
        <div className="relative h-full">
        <div
          className={cn("relative h-full overflow-hidden rounded-md border border-border", vertical ? "aspect-[9/16]" : "aspect-[4/5]")}
          data-status={card.status}
        >
          {cover?.file_url && !isPdf ? (
            <img src={cover.file_url ?? ""} alt="" loading="lazy" className="h-full w-full bg-muted object-contain" draggable={false} />
          ) : cover ? (
            <div className="flex h-full w-full items-center justify-center bg-muted text-muted-foreground"><FileText className="h-6 w-6" /></div>
          ) : (
            <div
              className="flex h-full w-full flex-col items-center justify-center gap-1 rounded-md border-2 border-dashed border-amber-400 bg-amber-50 p-1 text-center text-amber-800 dark:bg-amber-950/40 dark:text-amber-300"
              data-testid="social-tile-missing"
            >
              <ImageOff className="h-4 w-4 shrink-0" aria-label="Pas de visuel" />
              <span className="line-clamp-2 text-[10px] font-medium leading-tight">{title}</span>
            </div>
          )}
          <span
            className={cn("absolute left-1 top-1 h-3.5 w-3.5 rounded-full border-2 border-white shadow", STATUS_DOT_CLASSES[card.status])}
            role="img"
            aria-label={DISPLAY_STATUS_LABELS[card.status]}
            title={DISPLAY_STATUS_LABELS[card.status]}
          />
          {theme && (
            <span
              className="absolute bottom-0 left-0 right-0 h-1"
              style={{ backgroundColor: theme.color }}
              title={theme.name}
              data-testid="social-tile-theme"
            />
          )}
          <div className="absolute right-0.5 top-0.5 flex flex-col items-end gap-0.5">
            {channels.map((c) => (
              <Tooltip key={c.id}>
                <TooltipTrigger asChild>
                  <span role="img" aria-label={c.name} className="rounded bg-background/95 px-1 text-[11px] font-bold leading-4 text-foreground shadow ring-1 ring-border">
                    {c.abbreviation}
                  </span>
                </TooltipTrigger>
                <TooltipContent>{c.name}</TooltipContent>
              </Tooltip>
            ))}
          </div>
        </div>
        {overlay}
        </div>
      </div>
      {cover && <p className="truncate text-[11px] leading-tight">{title}</p>}
    </div>
  );
}
