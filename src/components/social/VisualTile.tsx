import { useDraggable } from "@dnd-kit/core";
import { FileText, ImageOff } from "lucide-react";
import ChannelIcons, { cardChannels } from "@/components/social/ChannelIcons";
import { useDemoMode } from "@/contexts/DemoModeContext";
import { maskText } from "@/lib/demoMask";
import { cn } from "@/lib/utils";
import { cardLabel, stripChannelPrefix, type CalendarCard, type SocialChannel } from "@/services/socialContents";

interface VisualTileProps {
  card: CalendarCard;
  channelsById: Map<string, SocialChannel>;
  onOpen: (groupId: string) => void;
}

/** Vignette carrée : visuel de couverture en grand, réseaux en coin, titre court dessous. */
export default function VisualTile({ card, channelsById, onOpen }: VisualTileProps) {
  const { isDemoMode } = useDemoMode();
  const published = card.group.posts.length > 0 && card.group.posts.every((p) => p.publication_status === "published");
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id: card.group.id, data: { card }, disabled: published });
  const raw = cardLabel(card.group, card.posts[0]?.text ?? "");
  const title = raw ? stripChannelPrefix(isDemoMode ? maskText(raw) : raw) : "Sans texte";
  const withMedia = card.posts.find((p) => p.media_id);
  const cover = withMedia ? (withMedia.cover ?? { file_url: null, mime_type: null }) : null;
  const isPdf = cover?.mime_type === "application/pdf";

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
      <div className="relative aspect-square w-full overflow-hidden rounded-md bg-muted">
        {cover?.file_url && !isPdf ? (
          <img src={cover.file_url ?? ""} alt="" loading="lazy" className="h-full w-full object-cover" draggable={false} />
        ) : cover ? (
          <div className="flex h-full w-full items-center justify-center text-muted-foreground"><FileText className="h-6 w-6" /></div>
        ) : (
          <div
            className="flex h-full w-full flex-col items-center justify-center gap-0.5 rounded-md border-2 border-dashed border-amber-400 bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-400"
            data-testid="social-tile-missing"
          >
            <ImageOff className="h-5 w-5" />
            <span className="text-[10px] font-medium">à faire</span>
          </div>
        )}
        <ChannelIcons channels={cardChannels(card.posts, channelsById)} className="absolute right-1 top-1" />
      </div>
      <p className="truncate text-[11px] leading-tight">{title}</p>
    </div>
  );
}
