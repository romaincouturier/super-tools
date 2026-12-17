import { describe, expect, it } from "vitest";
import { addConsentedContactToList, addExistingContactToList, pickFirstNameAttribute, type BrevoFetch } from "./brevo-contacts.ts";

type Call = { method: string; path: string; body: Record<string, unknown> | null };
const json = (status: number, body: unknown = {}) => new Response(status === 204 ? null : JSON.stringify(body), { status });

/** Brevo simulé : aucun appel réseau. `contact` = fiche renvoyée, null = contact inconnu. */
function brevo(contact: Record<string, unknown> | null, attributes: unknown[] = [{ name: "PRENOM", category: "normal", type: "text" }]) {
  const calls: Call[] = [];
  const fetchImpl: BrevoFetch = async (url, init) => {
    const path = url.replace("https://api.brevo.com/v3", "");
    const method = init?.method ?? "GET";
    calls.push({ method, path, body: init?.body ? JSON.parse(String(init.body)) : null });
    if (method === "GET" && path === "/contacts/attributes") return json(200, { attributes });
    if (method === "GET") return contact ? json(200, contact) : json(404, { code: "document_not_found" });
    return json(method === "PUT" ? 204 : 201, { id: 1 });
  };
  const writes = () => calls.filter((c) => c.method !== "GET");
  return { fetchImpl, calls, writes };
}
const base = { apiKey: "test-key", email: "lea@example.com", listId: 103 };

describe("pickFirstNameAttribute", () => {
  it("reprend le nom exact de l'attribut prénom du compte", () => {
    expect(pickFirstNameAttribute([{ name: "NOM", category: "normal", type: "text" }, { name: "PRENOM", category: "normal", type: "text" }])).toBe("PRENOM");
    expect(pickFirstNameAttribute([{ name: "Prénom", category: "normal", type: "text" }])).toBe("Prénom");
    expect(pickFirstNameAttribute([{ name: "FIRSTNAME", category: "normal", type: "text" }])).toBe("FIRSTNAME");
  });
  it("ne propose rien si le compte n'a pas d'attribut prénom", () => {
    expect(pickFirstNameAttribute([{ name: "NOM", category: "normal", type: "text" }])).toBeNull();
    expect(pickFirstNameAttribute([{ name: "PRENOM", category: "calculated", type: "text" }])).toBeNull();
    expect(pickFirstNameAttribute(undefined)).toBeNull();
  });
});

describe("addConsentedContactToList", () => {
  it("crée le contact inconnu avec son prénom et l'ajoute à la liste, en un seul envoi", async () => {
    const api = brevo(null);
    const outcome = await addConsentedContactToList({ ...base, firstName: "Léa", fetchImpl: api.fetchImpl });
    expect(outcome.status).toBe("added");
    expect(api.writes()).toEqual([{ method: "POST", path: "/contacts", body: { email: "lea@example.com", listIds: [103], attributes: { PRENOM: "Léa" }, updateEnabled: false } }]);
  });

  it("met à jour le contact existant sans toucher à son abonnement", async () => {
    const api = brevo({ emailBlacklisted: false, listIds: [7] });
    const outcome = await addConsentedContactToList({ ...base, firstName: "Léa", fetchImpl: api.fetchImpl });
    expect(outcome.status).toBe("added");
    expect(api.writes()).toEqual([{ method: "PUT", path: "/contacts/lea%40example.com", body: { listIds: [103], attributes: { PRENOM: "Léa" } } }]);
  });

  it("ne réabonne jamais un contact désinscrit ou bloqué : aucune écriture", async () => {
    const api = brevo({ emailBlacklisted: true, listIds: [] });
    const outcome = await addConsentedContactToList({ ...base, firstName: "Léa", fetchImpl: api.fetchImpl });
    expect(outcome.status).toBe("skipped");
    expect(api.writes()).toEqual([]);
  });

  it("n'envoie jamais emailBlacklisted et ne crée aucun attribut", async () => {
    const api = brevo(null, [{ name: "NOM", category: "normal", type: "text" }]);
    await addConsentedContactToList({ ...base, firstName: "Léa", fetchImpl: api.fetchImpl });
    expect(JSON.stringify(api.calls)).not.toContain("emailBlacklisted");
    expect(api.writes()[0].body).toEqual({ email: "lea@example.com", listIds: [103], updateEnabled: false });
    expect(api.calls.some((c) => c.method !== "GET" && c.path.startsWith("/contacts/attributes"))).toBe(false);
  });

  it("rend un échec sans lever quand Brevo est en panne", async () => {
    const down: BrevoFetch = async () => { throw new Error("réseau coupé"); };
    expect((await addConsentedContactToList({ ...base, fetchImpl: down })).status).toBe("failed");
    const error500: BrevoFetch = async () => json(500, { message: "boom" });
    expect((await addConsentedContactToList({ ...base, fetchImpl: error500 })).status).toBe("failed");
  });
});

describe("addExistingContactToList", () => {
  it("n'ajoute que les contacts déjà présents dans Brevo", async () => {
    const absent = brevo(null);
    expect((await addExistingContactToList({ ...base, listId: 200, fetchImpl: absent.fetchImpl })).status).toBe("skipped");
    expect(absent.writes()).toEqual([]);

    const present = brevo({ emailBlacklisted: false, listIds: [103] });
    expect((await addExistingContactToList({ ...base, listId: 200, fetchImpl: present.fetchImpl })).status).toBe("added");
    expect(present.writes()).toEqual([{ method: "POST", path: "/contacts/lists/200/contacts/add", body: { emails: ["lea@example.com"] } }]);
  });

  it("ne touche pas un contact désinscrit ni un contact déjà dans la liste", async () => {
    const blocked = brevo({ emailBlacklisted: true, listIds: [103] });
    expect((await addExistingContactToList({ ...base, listId: 200, fetchImpl: blocked.fetchImpl })).status).toBe("skipped");
    const already = brevo({ emailBlacklisted: false, listIds: [200] });
    expect((await addExistingContactToList({ ...base, listId: 200, fetchImpl: already.fetchImpl })).status).toBe("added");
    expect([...blocked.writes(), ...already.writes()]).toEqual([]);
  });
});
