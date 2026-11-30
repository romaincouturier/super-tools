import { describe, it, expect } from "vitest";
import { assertCanvaExportUrl, sniffMime } from "./social-visual-tools";

describe("attach_social_visual", () => {
  it("accepte une URL https d'export Canva", () => {
    expect(assertCanvaExportUrl("https://export-download.canva.com/abc/x.png?sig=1").hostname).toBe("export-download.canva.com");
  });
  it.each([
    "http://export-download.canva.com/x.png",
    "https://evil.com/export-download.canva.com",
    "https://export-download.canva.com.evil.com/x",
    "https://canva.com/x.png",
    "https://export-download.canva.com:8443/x",
    "https://u:p@export-download.canva.com/x",
    "pas une url",
  ])("refuse %s", (u) => {
    expect(() => assertCanvaExportUrl(u)).toThrow();
  });
  it("reconnaît PNG, JPEG, PDF et refuse le reste", () => {
    expect(sniffMime(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))).toBe("image/png");
    expect(sniffMime(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]))).toBe("image/jpeg");
    expect(sniffMime(new TextEncoder().encode("%PDF-1.7"))).toBe("application/pdf");
    expect(sniffMime(new TextEncoder().encode("<svg"))).toBeNull();
  });
});
