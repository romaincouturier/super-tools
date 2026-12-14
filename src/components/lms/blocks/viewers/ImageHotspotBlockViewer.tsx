import DOMPurify from "dompurify";
import { useLayoutEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import type { ImageHotspotBlockContent } from "@/types/lms-blocks";

interface Props {
  content: ImageHotspotBlockContent;
}

export default function ImageHotspotBlockViewer({ content }: Props) {
  const [activeId, setActiveId] = useState<string | null>(null);
  const hotspots = content.hotspots ?? [];
  const activeSpot = hotspots.find((spot) => spot.id === activeId);
  const imageRef = useRef<HTMLDivElement>(null);
  const bubbleRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const image = imageRef.current;
    const bubble = bubbleRef.current;
    if (!image || !bubble || !activeSpot) return;

    const positionBubble = () => {
      const { clientWidth: width, clientHeight: height } = image;
      const x = width * activeSpot.x_pct / 100;
      const y = height * activeSpot.y_pct / 100;
      const preferredTop = y + 36 + bubble.offsetHeight <= height - 8
        ? y + 36
        : y - 36 - bubble.offsetHeight;
      bubble.style.left = `${Math.max(8, Math.min(x - bubble.offsetWidth / 2, width - bubble.offsetWidth - 8))}px`;
      bubble.style.top = `${Math.max(8, Math.min(preferredTop, height - bubble.offsetHeight - 8))}px`;
    };
    positionBubble();
    const observer = new ResizeObserver(positionBubble);
    observer.observe(image);
    observer.observe(bubble);
    return () => observer.disconnect();
  }, [activeSpot]);

  if (!content.image_url) return null;

  return (
    <div ref={imageRef} className="relative w-full select-none" style={{ userSelect: "none", isolation: "isolate" }}>
      <img
        src={content.image_url}
        alt=""
        className="w-full rounded-xl block"
        draggable={false}
        onClick={() => setActiveId(null)}
      />
      {hotspots.map((spot, i) => (
        <div
          key={spot.id}
          style={{
            position: "absolute",
            left: `${spot.x_pct}%`,
            top: `${spot.y_pct}%`,
            transform: "translate(-50%, -50%)",
            zIndex: 2,
          }}
        >
          <button
            type="button"
            onClick={(e) => { e.stopPropagation(); setActiveId(activeId === spot.id ? null : spot.id); }}
            style={{
              width: 28,
              height: 28,
              borderRadius: "50%",
              background: activeId === spot.id ? "#FFD100" : "#101820",
              color: activeId === spot.id ? "#101820" : "#ffffff",
              border: "2.5px solid white",
              boxShadow: "0 2px 8px rgba(0,0,0,0.3)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: "0.75rem",
              fontWeight: 700,
              cursor: "pointer",
              transition: "all 0.15s",
              opacity: activeSpot && activeId !== spot.id ? 0.5 : 1,
              fontFamily: "inherit",
            }}
            aria-label={spot.label}
          >
            {i + 1}
          </button>
        </div>
      ))}
      {activeSpot && (
        <div
          ref={bubbleRef}
          role="region"
          aria-label={activeSpot.label}
          style={{
            position: "absolute",
            zIndex: 10,
            top: 8,
            left: 8,
            background: "#ffffff",
            borderRadius: 12,
            padding: "0.75rem 1rem",
            boxShadow: "0 4px 20px rgba(0,0,0,0.15)",
            border: "1px solid #e5e7eb",
            width: "min(260px, calc(100% - 16px))",
            maxHeight: "calc(100% - 16px)",
            overflow: "auto",
            overflowWrap: "anywhere",
            boxSizing: "border-box",
          }}
        >
          <div className="flex items-start justify-between gap-2 mb-1">
            <p className="font-bold text-sm" style={{ color: "#101820" }}>{activeSpot.label}</p>
            <button
              type="button"
              aria-label="Fermer la description"
              onClick={(e) => { e.stopPropagation(); setActiveId(null); }}
              style={{ background: "none", border: "none", cursor: "pointer", color: "#9ca3af", padding: 0, flexShrink: 0 }}
            >
              <X size={14} />
            </button>
          </div>
          {activeSpot.description_html && (
            <div
              className="prose prose-xs max-w-none text-xs"
              dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(activeSpot.description_html) }}
            />
          )}
        </div>
      )}
    </div>
  );
}
