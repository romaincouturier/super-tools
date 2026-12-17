import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, renderHook } from "@testing-library/react";

const service = vi.hoisted(() => ({
  load: vi.fn(),
  saveDraft: vi.fn(),
  publish: vi.fn(),
  session: { notify: (_signedIn: boolean) => {} },
}));

vi.mock("@/services/trainingRegulation", () => ({
  loadTrainingRegulation: service.load,
  saveRegulationDraft: service.saveDraft,
  publishRegulation: service.publish,
  watchRegulationSession: (onChange: (signedIn: boolean) => void) => {
    service.session.notify = onChange;
    return () => {};
  },
}));
vi.mock("@/lib/trainingRegulationPdf", () => ({ generateRegulationPdf: vi.fn() }));
vi.mock("@/lib/sentry", () => ({ reportHandledError: vi.fn() }));
vi.mock("@/assets/training-regulation.md?raw", () => ({ default: "Texte par défaut" }));

import { useTrainingRegulation } from "./useTrainingRegulation";

const noDraft = { url: "", draft: "", hasDraft: false, versions: [] };
const mount = async () => {
  const view = renderHook(() => useTrainingRegulation(() => {}));
  await act(async () => { await vi.advanceTimersByTimeAsync(0); });
  return view;
};
const wait = (ms: number) => act(async () => { await vi.advanceTimersByTimeAsync(ms); });

describe("useTrainingRegulation, enregistrement automatique", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    service.load.mockReset().mockResolvedValue(noDraft);
    service.saveDraft.mockReset().mockResolvedValue(undefined);
  });

  it("n'enregistre rien quand un admin sans brouillon ouvre la page sans rien modifier", async () => {
    const view = await mount();
    expect(view.result.current.content).toBe("Texte par défaut");
    await wait(5000);
    window.dispatchEvent(new Event("pagehide"));
    view.unmount();
    await wait(0);
    expect(service.saveDraft).not.toHaveBeenCalled();
  });

  it("enregistre une fois le texte modifié par un admin", async () => {
    const view = await mount();
    act(() => view.result.current.change("Texte modifié"));
    await wait(1500);
    expect(service.saveDraft).toHaveBeenCalledTimes(1);
    expect(service.saveDraft).toHaveBeenCalledWith("Texte modifié", "");
    view.unmount();
    await wait(0);
    expect(service.saveDraft).toHaveBeenCalledTimes(1);
  });

  it("enregistre la modification en cours quand l'admin quitte la page", async () => {
    const view = await mount();
    act(() => view.result.current.change("Saisie en cours"));
    view.unmount();
    await wait(0);
    expect(service.saveDraft).toHaveBeenCalledTimes(1);
    expect(service.saveDraft).toHaveBeenCalledWith("Saisie en cours", "");
  });

  it("n'enregistre rien au démontage ni sur pagehide après déconnexion", async () => {
    const view = await mount();
    act(() => view.result.current.change("Saisie en cours"));
    service.session.notify(false);
    window.dispatchEvent(new Event("pagehide"));
    view.unmount();
    await wait(0);
    expect(service.saveDraft).not.toHaveBeenCalled();
  });

  it("garde l'enregistrement manuel du texte par défaut", async () => {
    const view = await mount();
    await act(async () => { await view.result.current.save(); });
    expect(service.saveDraft).toHaveBeenCalledTimes(1);
    expect(service.saveDraft).toHaveBeenCalledWith("Texte par défaut", "");
  });
});
