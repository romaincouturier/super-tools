import { describe, expect, it } from "vitest";
import { TRAVEL_MCP_TOOLS, TRAVEL_MCP_TOOL_NAMES, runTravelTool, tripFieldsFromArgs } from "./travel-tools";
import { TravelError } from "./travel-trips";

const deps = { calendar: async () => { throw new Error("agenda non appelé"); }, today: "2027-01-01" };
const actor = { userId: "u1", source: "mcp" as const };

describe("outils déplacements de l'assistant", () => {
  it("couvre lister, créer, modifier, annuler, cocher, parking, frais, kilomètres, pas de déplacement, dossiers sans déplacement", () => {
    expect(TRAVEL_MCP_TOOL_NAMES).toEqual([
      "list_travel_trips", "list_travel_alerts", "create_travel_trip", "update_travel_trip", "cancel_travel_trip", "mark_no_travel",
      "set_travel_checklist_item", "get_parking_request_text", "add_travel_expense", "update_travel_expense", "set_travel_kilometers",
    ]);
    for (const tool of TRAVEL_MCP_TOOLS) {
      expect(tool.description.length).toBeGreaterThan(40);
      expect(tool.inputSchema.type).toBe("object");
    }
  });
  it("ne change que les champs fournis ; une chaîne vide vide un horaire ou un texte", () => {
    expect(tripFieldsFromArgs({ trip_id: "x", mode: "train", outbound_departure: "", notes: "", kilometers: 120, autre: 1 }))
      .toEqual({ mode: "train", outbound_departure: null, notes: null, kilometers: 120 });
    expect(tripFieldsFromArgs({ trip_id: "x" })).toEqual({});
  });
  it("refuse une demande incomplète avec un message lisible, sans toucher à la base", async () => {
    const db = { from: () => { throw new Error("base non appelée"); } };
    await expect(runTravelTool(db, deps, actor, "create_travel_trip", { entity_type: "training" })).rejects.toThrow(TravelError);
    await expect(runTravelTool(db, deps, actor, "set_travel_checklist_item", { trip_id: "t", item_key: "tickets_booked" })).rejects.toThrow("done requis");
    await expect(runTravelTool(db, deps, actor, "outil_inconnu", {})).rejects.toThrow("Outil inconnu");
  });
});
