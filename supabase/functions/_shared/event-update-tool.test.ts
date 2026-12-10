import { describe, expect, it } from "vitest";
import { createEvent, updateEvent } from "./event-update-tool.ts";

const ID = "5959b8bf-dfc2-4725-a96f-1cca35d3817d";
const noop = async () => {};

function fakeDb(existing: Record<string, unknown> | null = null) {
  const writes: Record<string, unknown>[] = [];
  const write = (row: Record<string, unknown>) => {
    writes.push(row);
    const done = { select: () => ({ single: async () => ({ data: { ...existing, ...row }, error: null }) }) };
    return { ...done, eq: () => done };
  };
  const db = {
    from: () => ({
      select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: existing, error: null }) }) }),
      update: write,
      insert: write,
    }),
  };
  // deno-lint-ignore no-explicit-any
  return { db: db as any, writes };
}

describe("update_event : champs CFP", () => {
  const existing = { id: ID, title: "Agile Tour", event_time: null, event_end_time: null };

  it("ne modifie que les champs CFP fournis", async () => {
    const { db, writes } = fakeDb(existing);
    await updateEvent(db, ID, { cfp_deadline: "2027-01-15", cfp_url: " https://cfp.example " }, noop);
    expect(writes).toEqual([{ cfp_deadline: "2027-01-15", cfp_url: "https://cfp.example" }]);
  });

  it("accepte une date ou un horodatage pour cfp_submitted_at, et null pour l'annuler", async () => {
    const { db, writes } = fakeDb(existing);
    await updateEvent(db, ID, { cfp_submitted_at: "2026-12-10" }, noop);
    await updateEvent(db, ID, { cfp_submitted_at: "2026-12-10T09:30:00Z" }, noop);
    await updateEvent(db, ID, { cfp_submitted_at: null }, noop);
    expect(writes).toEqual([
      { cfp_submitted_at: "2026-12-10T12:00:00Z" },
      { cfp_submitted_at: "2026-12-10T09:30:00Z" },
      { cfp_submitted_at: null },
    ]);
  });

  it("refuse une date mal formée", async () => {
    const { db, writes } = fakeDb(existing);
    await expect(updateEvent(db, ID, { cfp_deadline: "15/01/2027" }, noop)).rejects.toThrow("cfp_deadline");
    await expect(updateEvent(db, ID, { cfp_submitted_at: "hier" }, noop)).rejects.toThrow("cfp_submitted_at");
    expect(writes).toEqual([]);
  });
});

describe("create_event", () => {
  it("crée un événement actif, externe dès qu'il porte un CFP", async () => {
    const { db, writes } = fakeDb();
    const out = JSON.parse(await createEvent(db, { title: " Agile Tour ", event_date: "2027-03-12", location: "Lyon", cfp_deadline: "2027-01-15" }, "user-1", noop));
    expect(writes).toEqual([{
      title: "Agile Tour", event_date: "2027-03-12", status: "active", created_by: "user-1",
      location: "Lyon", cfp_deadline: "2027-01-15", event_type: "external",
    }]);
    expect(out.saved).toBe(true);
  });

  it("exige un titre et une date, et refuse un champ inconnu", async () => {
    const { db, writes } = fakeDb();
    await expect(createEvent(db, { event_date: "2027-03-12" }, "u", noop)).rejects.toThrow("title");
    await expect(createEvent(db, { title: "X" }, "u", noop)).rejects.toThrow("event_date");
    await expect(createEvent(db, { title: "X", event_date: "2027-03-12", status: "cancelled" }, "u", noop)).rejects.toThrow("status");
    expect(writes).toEqual([]);
  });
});
