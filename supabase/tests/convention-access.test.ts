import { beforeEach, describe, expect, it, vi } from "vitest";

const { internal, staff } = vi.hoisted(() => ({ internal: vi.fn(), staff: vi.fn() }));
vi.mock("../functions/_shared/cron-auth.ts", () => ({ isCronOrServiceRole: internal, isStaffCaller: staff }));
import { canGenerateConvention } from "../functions/generate-convention-formation/access.ts";

describe("Droits de génération des conventions", () => {
  const req = new Request("https://example.test", { method: "POST" });
  beforeEach(() => {
    internal.mockReset().mockResolvedValue(false);
    staff.mockReset().mockResolvedValue(false);
  });
  it("refuse les appels sans droit formations", async () => {
    expect(await canGenerateConvention(req)).toBe(false);
    expect(staff).toHaveBeenCalledWith(req, "formations");
  });
  it("autorise le staff avec le droit formations", async () => {
    staff.mockResolvedValue(true);
    expect(await canGenerateConvention(req)).toBe(true);
    expect(staff).toHaveBeenCalledWith(req, "formations");
  });
  it("préserve les appels internes vérifiés", async () => {
    internal.mockResolvedValue(true);
    expect(await canGenerateConvention(req)).toBe(true);
    expect(staff).not.toHaveBeenCalled();
  });
});