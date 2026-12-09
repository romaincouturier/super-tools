import { useState, useEffect, useRef, useCallback } from "react";
import { MediaItem, useDeleteMedia, deleteMediaFile } from "@/hooks/useMedia";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ImageIcon, Video, Play, Trash2, Briefcase, Download, GraduationCap, CalendarDays, HandCoins, Tag, Loader2 } from "lucide-react";
import { toast } from "@/lib/toast";
import { formatFileSize } from "@/lib/file-utils";
import MediaTagEditor from "./MediaTagEditor";
import { useDemoMode } from "@/contexts/DemoModeContext";
import { maskFileName, maskText } from "@/lib/demoMask";
import { useResolvedStorageUrl } from "@/hooks/useResolvedStorageUrl";
import { resolveStorageUrl, storageThumbnailUrl } from "@/lib/storageUrl";
import { canStoreMediaThumbnail, storeMediaThumbnail } from "@/services/mediaThumbnails";

const sourceIcon = (sourceType: string) => {
  switch (sourceType) {
    case "training": return <GraduationCap className="h-2.5 w-2.5" />;
    case "event": return <CalendarDays className="h-2.5 w-2.5" />;
    case "crm": return <HandCoins className="h-2.5 w-2.5" />;
    default: return <Briefcase className="h-2.5 w-2.5" />;
  }
};

const sourceIconLarge = (sourceType: string) => {
  switch (sourceType) {
    case "training": return <GraduationCap className="h-3 w-3 flex-shrink-0" />;
    case "event": return <CalendarDays className="h-3 w-3 flex-shrink-0" />;
    case "crm": return <HandCoins className="h-3 w-3 flex-shrink-0" />;
    default: return <Briefcase className="h-3 w-3 flex-shrink-0" />;
  }
};

/** Vignette image : vignette mémorisée, sinon vignette calculée, sinon fichier d'origine. */
export const MediaThumb = ({ item, thumbnail = false }: { item: MediaItem; thumbnail?: boolean }) => {
  const original = useResolvedStorageUrl(item.file_url);
  const candidates = thumbnail
    ? [item.thumbnail_url, storageThumbnailUrl(item.file_url)].filter((u): u is string => !!u)
    : [];
  const [step, setStep] = useState(0);
  const onOriginal = step >= candidates.length;
  // La vignette calculée a échoué (photo trop grande) : on mémorise celle de l'original.
  const heal = thumbnail && onOriginal && candidates.length > 0 && canStoreMediaThumbnail(item);
  return (
    <img
      key={onOriginal ? "original" : candidates[step]}
      src={(onOriginal ? original : candidates[step]) ?? undefined}
      crossOrigin={heal ? "anonymous" : undefined}
      onError={() => { if (!onOriginal) setStep((s) => s + 1); }}
      onLoad={heal ? (e) => { void storeMediaThumbnail(item.id, e.currentTarget); } : undefined}
      decoding="async"
      alt={item.file_name}
      className="w-full h-full object-cover will-change-transform"
      loading="lazy"
    />
  );
};

/** Image figée d'une vidéo, chargée seulement quand la tuile approche de l'écran. */
const LazyVideoFrame = ({ item }: { item: MediaItem }) => {
  const src = useResolvedStorageUrl(item.file_url);
  const holderRef = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);
  const heal = canStoreMediaThumbnail(item);

  useEffect(() => {
    const holder = holderRef.current;
    if (!holder || near) return;
    const observer = new IntersectionObserver(
      (entries) => { if (entries.some((e) => e.isIntersecting)) setNear(true); },
      { rootMargin: "200px" },
    );
    observer.observe(holder);
    return () => observer.disconnect();
  }, [near]);

  return (
    <div ref={holderRef} className="w-full h-full">
      {near && src && (
        <video
          src={`${src}#t=0.1`}
          crossOrigin={heal ? "anonymous" : undefined}
          className="w-full h-full object-cover"
          preload="metadata"
          muted
          playsInline
          onLoadedData={heal ? (e) => { void storeMediaThumbnail(item.id, e.currentTarget); } : undefined}
          onError={(e) => {
            e.currentTarget.style.display = "none";
          }}
        />
      )}
    </div>
  );
};

/** Vignette vidéo : image mémorisée si elle existe, sinon image figée à 0,1 s. */
export const MediaVideoThumb = ({ item }: { item: MediaItem }) => {
  const [posterFailed, setPosterFailed] = useState(false);
  if (item.thumbnail_url && !posterFailed) {
    return (
      <img
        src={item.thumbnail_url}
        alt={item.file_name}
        className="w-full h-full object-cover"
        loading="lazy"
        decoding="async"
        onError={() => setPosterFailed(true)}
      />
    );
  }
  return <LazyVideoFrame item={item} />;
};

interface MediaGridProps {
  items: MediaItem[];
  onOpenLightbox: (item: MediaItem) => void;
  allTags: string[];
}

const PAGE_SIZE = 40;

const MediaGrid = ({ items, onOpenLightbox, allTags }: MediaGridProps) => {
  const deleteMutation = useDeleteMedia();
  const { isDemoMode } = useDemoMode();
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const sentinelRef = useRef<HTMLDivElement>(null);

  // Reset visible count when items change (e.g. filter applied)
  useEffect(() => {
    setVisibleCount(PAGE_SIZE);
  }, [items]);

  const loadMore = useCallback(() => {
    setVisibleCount((prev) => Math.min(prev + PAGE_SIZE, items.length));
  }, [items.length]);

  // IntersectionObserver for infinite scroll
  useEffect(() => {
    const sentinel = sentinelRef.current;
    if (!sentinel) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting) {
          loadMore();
        }
      },
      { rootMargin: "200px" }
    );

    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [loadMore]);

  const visibleItems = items.slice(0, visibleCount);
  const hasMore = visibleCount < items.length;

  const downloadFile = async (url: string, fileName: string) => {
    try {
      const response = await fetch(await resolveStorageUrl(url));
      const blob = await response.blob();
      const blobUrl = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = blobUrl;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(blobUrl);
    } catch {
      toast.error("Erreur lors du téléchargement");
    }
  };

  const handleDelete = async (e: React.MouseEvent, item: MediaItem) => {
    e.stopPropagation();
    if (!confirm(`Supprimer ${isDemoMode ? maskFileName(item.file_name) : item.file_name} ?`)) return;

    try {
      await deleteMediaFile(item.file_url);
      await deleteMutation.mutateAsync({
        id: item.id,
        sourceType: item.source_type,
        sourceId: item.source_id,
      });
      toast.success("Fichier supprimé");
    } catch (error) {
      console.error("Delete error:", error);
      toast.error("Erreur lors de la suppression");
    }
  };

  if (items.length === 0) {
    return (
      <div className="text-center py-16 text-muted-foreground">
        <ImageIcon className="h-12 w-12 mx-auto mb-3 opacity-50" />
        <p className="text-sm">Aucun média trouvé</p>
      </div>
    );
  }

  return (
    <>
    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
      {visibleItems.map((item) => (
        <div
          key={item.id}
          className="group relative aspect-square rounded-lg overflow-hidden border bg-muted cursor-pointer"
          onClick={() => onOpenLightbox(item)}
        >
          {item.file_type === "image" ? (
            <MediaThumb item={item} thumbnail />
          ) : (
            <div className="w-full h-full relative bg-muted">
              <MediaVideoThumb item={item} />
              <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/20">
                <Play className="h-10 w-10 text-white drop-shadow" />
                {item.file_name.toLowerCase().endsWith(".mov") && (
                  <span className="text-white/70 text-[10px] mt-1">MOV</span>
                )}
              </div>
            </div>
          )}

          {/* Overlay */}
          <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity will-change-[opacity] flex flex-col justify-end p-2">
            <div className="flex items-center justify-between mb-1">
              <div className="flex items-center gap-1 text-white text-xs truncate">
                {item.file_type === "image" ? (
                  <ImageIcon className="h-3 w-3 flex-shrink-0" />
                ) : (
                  <Video className="h-3 w-3 flex-shrink-0" />
                )}
                <span className="truncate">{isDemoMode ? maskFileName(item.file_name) : item.file_name}</span>
              </div>
              <div className="flex items-center gap-1 flex-shrink-0">
                <MediaTagEditor mediaId={item.id} tags={item.tags} allTags={allTags} compact triggerClassName="h-6 w-6 bg-secondary text-secondary-foreground hover:bg-secondary/80" />
                <Button
                  variant="secondary"
                  size="icon"
                  className="h-6 w-6"
                  onClick={(e) => {
                    e.stopPropagation();
                    downloadFile(item.file_url, item.file_name);
                  }}
                >
                  <Download className="h-3 w-3" />
                </Button>
                <Button
                  variant="destructive"
                  size="icon"
                  className="h-6 w-6"
                  onClick={(e) => handleDelete(e, item)}
                >
                  <Trash2 className="h-3 w-3" />
                </Button>
              </div>
            </div>
            <div className="flex items-center gap-1 text-white/80 text-xs truncate">
              {sourceIconLarge(item.source_type)}
              <span className="truncate">
                {item.source_emoji ? `${item.source_emoji} ` : ""}
                {isDemoMode ? maskText(item.source_label) : item.source_label}
              </span>
            </div>
            {item.file_size && (
              <span className="text-white/60 text-xs">{formatFileSize(item.file_size)}</span>
            )}
          </div>

          {/* Source tag (always visible) */}
          <div className="absolute top-2 left-2">
            <Badge
              variant="secondary"
              className="text-[10px] px-1.5 py-0 bg-black/50 text-white border-0 "
            >
              {item.source_emoji || sourceIcon(item.source_type)}
              <span className="ml-1 max-w-[80px] truncate">{isDemoMode ? maskText(item.source_label) : item.source_label}</span>
            </Badge>
          </div>

          {/* Media tags (always visible) */}
          {(item.tags || []).length > 0 && (
            <div className="absolute top-2 right-2 flex flex-col items-end gap-0.5">
              {(item.tags || []).slice(0, 2).map((tag) => (
                <Badge
                  key={tag}
                  variant="secondary"
                  className="text-[10px] px-1.5 py-0 bg-primary/80 text-primary-foreground border-0 "
                >
                  {tag}
                </Badge>
              ))}
              {(item.tags || []).length > 2 && (
                <Badge
                  variant="secondary"
                  className="text-[10px] px-1.5 py-0 bg-black/50 text-white border-0 "
                >
                  +{(item.tags || []).length - 2}
                </Badge>
              )}
            </div>
          )}
        </div>
      ))}
    </div>
    {hasMore && (
      <div ref={sentinelRef} className="flex items-center justify-center py-6">
        <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
        <span className="ml-2 text-sm text-muted-foreground">
          {visibleCount} / {items.length} médias
        </span>
      </div>
    )}
    </>
  );
};

export default MediaGrid;
