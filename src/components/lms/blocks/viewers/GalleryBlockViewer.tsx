import DOMPurify from "dompurify";
import { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import type { GalleryBlockContent } from "@/types/lms-blocks";

interface Props {
  content: GalleryBlockContent;
}

export default function GalleryBlockViewer({ content }: Props) {
  const images = (content.images ?? []).filter((img) => img.url);
  if (images.length === 0) return null;

  if (content.mode === "carousel") {
    return <CarouselView images={images} />;
  }

  return <GridView images={images} columns={content.columns ?? 3} />;
}

type GalleryImage = { url: string | null; caption_html?: string | null };

function GridView({ images, columns }: { images: GalleryImage[]; columns: number }) {
  const [zoomed, setZoomed] = useState<number | null>(null);
  const style = {
    "--gallery-cols": columns,
    "--gallery-cols-mobile": Math.min(columns, 2),
  } as React.CSSProperties;
  const current = zoomed === null ? null : images[zoomed];

  return (
    <>
      <div className="academy-gallery-grid" style={style}>
        {images.map((img, idx) => (
          <figure key={idx} className="academy-gallery-item">
            <button
              type="button"
              className="academy-gallery-frame"
              onClick={() => setZoomed(idx)}
              aria-label={`Agrandir l'image ${idx + 1} sur ${images.length}`}
            >
              <img src={img.url!} alt="" loading="lazy" />
            </button>
            {img.caption_html && (
              <figcaption
                className="academy-gallery-caption"
                dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(img.caption_html) }}
              />
            )}
          </figure>
        ))}
      </div>

      <Dialog open={current !== null} onOpenChange={(open) => !open && setZoomed(null)}>
        <DialogContent className="w-full max-w-5xl p-4">
          <DialogTitle className="sr-only">Image agrandie</DialogTitle>
          {current && (
            <>
              <img src={current.url!} alt="" className="w-full max-h-[80vh] object-contain" />
              {current.caption_html && (
                <div
                  className="academy-gallery-caption"
                  dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(current.caption_html) }}
                />
              )}
            </>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}

function CarouselView({ images }: { images: { url: string | null; caption_html?: string | null }[] }) {
  const [current, setCurrent] = useState(0);
  const prev = () => setCurrent((c) => (c - 1 + images.length) % images.length);
  const next = () => setCurrent((c) => (c + 1) % images.length);

  return (
    <div className="relative select-none">
      <div className="rounded-xl overflow-hidden bg-muted aspect-video relative">
        <img
          src={images[current].url!}
          alt=""
          className="w-full h-full object-contain"
        />

        {images.length > 1 && (
          <>
            <button
              type="button"
              onClick={prev}
              className="absolute left-3 top-1/2 -translate-y-1/2 w-9 h-9 flex items-center justify-center rounded-full"
              style={{ background: "rgba(16,24,32,0.5)", color: "#fff" }}
              aria-label="Image précédente"
            >
              <ChevronLeft size={18} />
            </button>
            <button
              type="button"
              onClick={next}
              className="absolute right-3 top-1/2 -translate-y-1/2 w-9 h-9 flex items-center justify-center rounded-full"
              style={{ background: "rgba(16,24,32,0.5)", color: "#fff" }}
              aria-label="Image suivante"
            >
              <ChevronRight size={18} />
            </button>
            <div className="absolute bottom-3 inset-x-0 flex justify-center gap-1.5">
              {images.map((_, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setCurrent(idx)}
                  className="w-2 h-2 rounded-full transition-colors"
                  style={{
                    background: idx === current ? "#fff" : "rgba(255,255,255,0.4)",
                  }}
                  aria-label={`Image ${idx + 1}`}
                />
              ))}
            </div>
          </>
        )}
      </div>

      {images[current].caption_html && (
        <div
          className="mt-2 text-sm text-center"
          style={{ color: "var(--st-ink-60)" }}
          dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(images[current].caption_html!) }}
        />
      )}

      {images.length > 1 && (
        <p className="mt-1 text-xs text-center" style={{ color: "var(--st-ink-50)" }}>
          {current + 1} / {images.length}
        </p>
      )}
    </div>
  );
}
