import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, render, screen } from "@testing-library/react";

const access = vi.hoisted(() => ({ isAdmin: false }));
const service = vi.hoisted(() => ({ load: vi.fn(), saveDraft: vi.fn() }));

vi.mock("@/hooks/useModuleAccess", () => ({ useModuleAccess: () => ({ isAdmin: access.isAdmin, hasAccess: () => true, loading: false }) }));
vi.mock("@/services/trainingRegulation", () => ({
  loadTrainingRegulation: service.load,
  saveRegulationDraft: service.saveDraft,
  publishRegulation: vi.fn(),
  watchRegulationSession: () => () => {},
}));
vi.mock("@/lib/trainingRegulationPdf", () => ({ generateRegulationPdf: vi.fn(() => new Promise(() => {})) }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));
vi.mock("@/lib/sentry", () => ({ reportHandledError: vi.fn(), isSentryActive: () => false, sendSentryTestEvent: vi.fn() }));
vi.mock("@/components/missions/PageTemplateManager", () => ({ default: () => null }));
vi.mock("@/components/settings/SettingsGeneralDelays", () => ({ default: () => null }));
vi.mock("@/components/settings/HandicapPartnerManager", () => ({ default: () => null }));

import SettingsGeneral from "./SettingsGeneral";

const open = async () => {
  const view = render(<SettingsGeneral settings={{}} updateSetting={() => {}} autoSaveStatus="idle" />);
  await act(async () => { await vi.advanceTimersByTimeAsync(5000); });
  return view;
};

describe("SettingsGeneral, règlement intérieur", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    service.load.mockReset().mockResolvedValue({ url: "", draft: "", hasDraft: false, versions: [] });
    service.saveDraft.mockReset();
  });

  it("ne monte ni l'éditeur ni son chargement pour un compte non admin", async () => {
    access.isAdmin = false;
    const view = await open();
    expect(screen.queryByText("Règlement intérieur des formations")).toBeNull();
    view.unmount();
    expect(service.load).not.toHaveBeenCalled();
    expect(service.saveDraft).not.toHaveBeenCalled();
  });

  it("affiche l'éditeur à un admin sans enregistrer à l'ouverture", async () => {
    access.isAdmin = true;
    await open();
    expect(screen.getByText("Règlement intérieur des formations")).toBeTruthy();
    expect(service.load).toHaveBeenCalledTimes(1);
    expect(service.saveDraft).not.toHaveBeenCalled();
  });
});
