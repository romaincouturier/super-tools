import { beforeEach, describe, expect, it, vi } from "vitest";

const { internal, staff } = vi.hoisted(() => ({ internal: vi.fn(), staff: vi.fn() }));
vi.mock("../functions/_shared/cron-auth.ts", () => ({ isCronOrServiceRole: internal, isStaffCaller: staff }));
import { resolveCourseNoticeCaller } from "../functions/send-elearning-available/access.ts";

describe("Droits d'envoi des accès au cours rattaché", () => {
  const req = new Request("https://example.test", { method: "POST" });
  beforeEach(() => {
    internal.mockReset().mockResolvedValue(false);
    staff.mockReset().mockResolvedValue(false);
  });
  it("refuse un appel anonyme ou sans droit formations", async () => {
    expect(await resolveCourseNoticeCaller(req)).toEqual({ allowed: false, quotaExempt: false });
  });
  it("service : autorisé, sans quota", async () => {
    internal.mockResolvedValue(true);
    expect(await resolveCourseNoticeCaller(req)).toEqual({ allowed: true, quotaExempt: true });
    expect(staff).not.toHaveBeenCalled();
  });
  it("administrateur : autorisé, sans quota", async () => {
    staff.mockImplementation(async (_r: Request, module?: string) => module === undefined);
    expect(await resolveCourseNoticeCaller(req)).toEqual({ allowed: true, quotaExempt: true });
  });
  it("équipe avec le droit formations, non administrateur : autorisé, quota conservé", async () => {
    staff.mockImplementation(async (_r: Request, module?: string) => module === "formations");
    expect(await resolveCourseNoticeCaller(req)).toEqual({ allowed: true, quotaExempt: false });
  });
});
