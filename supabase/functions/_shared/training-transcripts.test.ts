import { describe, expect, it } from "vitest";
import { trainingLinkLog, trainingLinkRow } from "./training-transcripts";

describe("training-transcripts", () => {
  it("enregistre l'utilisateur MCP autorisé comme auteur", () => {
    expect(trainingLinkRow("tr", "tx", "u1")).toEqual({ training_id: "tr", transcript_id: "tx", created_by: "u1" });
  });
  it("journalise comme la RPC de l'app", () => {
    expect(trainingLinkLog("tr", "tx", "l1", "u1")).toEqual({
      action_type: "training_transcript_linked",
      recipient_email: "mcp",
      user_id: "u1",
      details: { training_id: "tr", transcript_id: "tx", link_id: "l1" },
    });
  });
});
