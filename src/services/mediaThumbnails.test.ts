import { describe, expect, it, vi } from "vitest";

vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));
vi.mock("@/lib/sentry", () => ({ reportHandledError: vi.fn() }));

import { canStoreMediaThumbnail, thumbnailSize } from "./mediaThumbnails";

const base = "https://x.supabase.co/storage/v1/object/public";

describe("vignettes de médias", () => {
  it("réduit une très grande photo sans la déformer", () => {
    expect(thumbnailSize(22592, 11396)).toEqual({ width: 480, height: 242 });
    expect(thumbnailSize(1080, 1920)).toEqual({ width: 270, height: 480 });
  });

  it("n'agrandit pas une petite image et ignore une source vide", () => {
    expect(thumbnailSize(200, 100)).toEqual({ width: 200, height: 100 });
    expect(thumbnailSize(0, 0)).toBeNull();
  });

  it("ne mémorise jamais la vignette d'un fichier privé ou déjà pourvu", () => {
    expect(canStoreMediaThumbnail({ id: "a", file_url: `${base}/mission-media/m/a.mov` })).toBe(true);
    expect(canStoreMediaThumbnail({ id: "a", file_url: `${base}/crm-attachments/c/a.jpg` })).toBe(false);
    expect(canStoreMediaThumbnail({ id: "a", file_url: `${base}/media/a.jpg`, thumbnail_url: `${base}/media/thumbs/a.jpg` })).toBe(false);
    expect(canStoreMediaThumbnail({ id: "a", file_url: "https://youtu.be/abc" })).toBe(false);
  });
});
