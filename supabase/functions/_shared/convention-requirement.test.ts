import { describe, expect, it } from "vitest";
import { isConventionRequired } from "./convention-requirement.ts";

describe("isConventionRequired", () => {
  it("exige une convention pour une formation payante dans le BPF", () => {
    expect(isConventionRequired({ is_free: false, excluded_from_bpf_and_audit: false })).toBe(true);
    expect(isConventionRequired({})).toBe(true);
    expect(isConventionRequired({ is_free: null, excluded_from_bpf_and_audit: null })).toBe(true);
  });

  it("n'exige rien pour une formation exclue du BPF et de l'audit", () => {
    expect(isConventionRequired({ is_free: false, excluded_from_bpf_and_audit: true })).toBe(false);
  });

  it("n'exige rien pour une formation gratuite", () => {
    expect(isConventionRequired({ is_free: true, excluded_from_bpf_and_audit: false })).toBe(false);
  });
});
