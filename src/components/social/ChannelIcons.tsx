import { Facebook, Instagram, Linkedin } from "lucide-react";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import type { SocialChannel } from "@/services/socialContents";

function iconFor(channel: SocialChannel) {
  const key = `${channel.slug} ${channel.name}`.toLowerCase();
  if (key.includes("linkedin")) return Linkedin;
  if (key.includes("insta")) return Instagram;
  if (key.includes("facebook")) return Facebook;
  return null;
}

/** Pastilles réseau côte à côte, jamais empilées. */
export default function ChannelIcons({ channels, className }: { channels: SocialChannel[]; className?: string }) {
  return (
    <div className={cn("flex flex-nowrap gap-0.5", className)}>
      {channels.map((c) => {
        const Icon = iconFor(c);
        return (
          <Tooltip key={c.id}>
            <TooltipTrigger asChild>
              <span
                role="img"
                aria-label={c.name}
                className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-background/90 px-1 text-[9px] font-semibold text-foreground shadow-sm ring-1 ring-border"
              >
                {Icon ? <Icon className="h-3 w-3" /> : c.abbreviation}
              </span>
            </TooltipTrigger>
            <TooltipContent>{c.name}</TooltipContent>
          </Tooltip>
        );
      })}
    </div>
  );
}

export function cardChannels(posts: { channel_id: string }[], channelsById: Map<string, SocialChannel>): SocialChannel[] {
  return [...new Map(posts.map((p) => [p.channel_id, channelsById.get(p.channel_id)])).values()]
    .filter((c): c is SocialChannel => !!c)
    .sort((a, b) => a.sort_order - b.sort_order);
}
