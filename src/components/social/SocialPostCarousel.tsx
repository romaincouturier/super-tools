import { useState } from "react";
import { ArrowLeft, ArrowRight, ImageIcon, Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import SocialMediaPicker, { SocialMediaThumb, mediaDisplayName } from "@/components/social/SocialMediaPicker";
import { useDemoMode } from "@/contexts/DemoModeContext";
import { useToast } from "@/hooks/use-toast";
import { useMediaByIds } from "@/hooks/useMedia";
import { useSetSocialPostMedia, useSocialPostMedia } from "@/hooks/useSocialContents";
import { moveItem } from "@/services/socialContents";
import { toastError } from "@/lib/toastError";

/**
 * Série d'images ordonnée d'une déclinaison enregistrée (carrousel). L'image 1 est
 * la couverture : chaque modification la renvoie au formulaire via onCoverChange.
 */
export default function SocialPostCarousel({ postId, coverId, readOnly, onCoverChange }: {
  postId: string | null;
  coverId: string | null;
  readOnly?: boolean;
  onCoverChange: (mediaId: string | null) => void;
}) {
  const { isDemoMode } = useDemoMode();
  const { toast } = useToast();
  const [pickerOpen, setPickerOpen] = useState(false);
  const list = useSocialPostMedia(postId);
  const ids = list.data ?? [];
  const media = useMediaByIds(ids, { enabled: ids.length > 0 });
  const byId = new Map((media.data ?? []).map((m) => [m.id, m]));
  const save = useSetSocialPostMedia();

  if (!coverId) return null;
  if (!postId) {
    return <p className="text-xs text-muted-foreground">Carrousel : disponible une fois le contenu enregistré.</p>;
  }
  // Couverture changée mais pas encore enregistrée : la série affichée serait fausse.
  const pending = list.isPending || (ids.length > 0 && ids[0] !== coverId);
  const disabled = readOnly || pending || save.isPending;

  const write = async (next: string[]) => {
    try {
      const saved = await save.mutateAsync({ postId, mediaIds: next });
      onCoverChange(saved[0] ?? null);
    } catch (e) {
      toastError(toast, e);
    }
  };

  return (
    <div className="space-y-1" data-testid="social-carousel">
      <div className="flex items-center justify-between">
        <span className="text-xs text-muted-foreground">
          Carrousel{ids.length > 1 ? ` (${ids.length} images)` : ""}{pending && !list.isPending ? " : enregistrement en cours…" : ""}
        </span>
        {!readOnly && (
          <Button type="button" variant="ghost" size="sm" disabled={disabled} onClick={() => setPickerOpen(true)}>
            <Plus className="h-4 w-4 mr-1" /> Ajouter une image
          </Button>
        )}
      </div>
      {ids.length > 0 && (
        <ol className="flex gap-2 overflow-x-auto pb-1">
          {ids.map((id, i) => {
            const item = byId.get(id);
            return (
              <li key={id} className="w-24 shrink-0 space-y-1" aria-label={`Image ${i + 1}`}>
                <div className="relative h-24 w-24 overflow-hidden rounded border bg-muted">
                  {item ? <SocialMediaThumb item={item} /> : <ImageIcon className="m-auto mt-9 h-6 w-6 text-muted-foreground" />}
                  <span className="absolute left-1 top-1 rounded bg-background/80 px-1 text-xs">{i + 1}</span>
                </div>
                <p className="truncate text-xs" title={item ? mediaDisplayName(item, isDemoMode) : undefined}>
                  {item ? mediaDisplayName(item, isDemoMode) : "Image"}
                </p>
                {!readOnly && (
                  <div className="flex justify-between">
                    <Button type="button" variant="ghost" size="icon" className="h-6 w-6" aria-label={`Avancer l'image ${i + 1}`}
                      disabled={disabled || i === 0} onClick={() => write(moveItem(ids, i, i - 1))}>
                      <ArrowLeft className="h-3 w-3" />
                    </Button>
                    <Button type="button" variant="ghost" size="icon" className="h-6 w-6" aria-label={`Retirer l'image ${i + 1}`}
                      disabled={disabled} onClick={() => write(ids.filter((x) => x !== id))}>
                      <X className="h-3 w-3" />
                    </Button>
                    <Button type="button" variant="ghost" size="icon" className="h-6 w-6" aria-label={`Reculer l'image ${i + 1}`}
                      disabled={disabled || i === ids.length - 1} onClick={() => write(moveItem(ids, i, i + 1))}>
                      <ArrowRight className="h-3 w-3" />
                    </Button>
                  </div>
                )}
              </li>
            );
          })}
        </ol>
      )}
      <SocialMediaPicker
        open={pickerOpen}
        onOpenChange={setPickerOpen}
        onSelect={(mediaId) => { if (!ids.includes(mediaId)) void write([...ids, mediaId]); }}
      />
    </div>
  );
}
