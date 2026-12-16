import { beforeEach, describe, expect, it, vi } from "vitest";
import * as Sentry from "@sentry/react";

vi.mock("@sentry/react", () => ({ init: vi.fn(), captureException: vi.fn(), addBreadcrumb: vi.fn() }));

describe("filtre des scripts injectés Instagram", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.clearAllMocks();
    vi.stubEnv("PROD", true);
    vi.spyOn(navigator, "userAgent", "get").mockReturnValue("Mozilla/5.0 Android Instagram");
  });

  async function options() {
    const { configureSentry } = await import("./sentry");
    configureSentry("https://public@example.com/1");
    return vi.mocked(Sentry.init).mock.calls[0][0]!;
  }

  it("ignore une pile iabjs et la référence aussi dans denyUrls", async () => {
    const config = await options();
    const event: Sentry.ErrorEvent = { type: undefined, exception: { values: [{ stacktrace: { frames: [{ filename: "iabjs://navigation_performance_logger_android" }] } }] } };
    expect(config.beforeSend!(event, {})).toBeNull();
    expect(config.denyUrls?.some((pattern) => pattern instanceof RegExp && pattern.test("iabjs://navigation_performance_logger_android"))).toBe(true);
  });

  it("conserve une erreur applicative dans le navigateur Instagram", async () => {
    const config = await options();
    const event: Sentry.ErrorEvent = { type: undefined, exception: { values: [{ stacktrace: { frames: [{ filename: "https://academy.supertilt.fr/assets/AcademySignup.js" }] } }] } };
    expect(config.beforeSend!(event, {})).toBe(event);
  });

  it("conserve une pile mixte contenant notre code", async () => {
    const config = await options();
    const event: Sentry.ErrorEvent = { type: undefined, exception: { values: [{ stacktrace: { frames: [
      { filename: "iabjs://navigation_performance_logger_android" },
      { filename: "https://academy.supertilt.fr/assets/AcademySignup.js" },
    ] } }] } };
    expect(config.beforeSend!(event, {})).toBe(event);
  });
});