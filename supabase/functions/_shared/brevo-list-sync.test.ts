import { describe, expect, it } from "vitest";
import type { BrevoFetch } from "./brevo-contacts.ts";
import { ACADEMY_NEWSLETTER_CONSENT_TEXT, parseBrevoListId } from "./academy-newsletter-consent.ts";
import {
  BREVO_MAX_ATTEMPTS, isPaidGraphicFacilitation, reserveCustomerAdds, parisHour, recordNewsletterConsent, runBrevoSync, runDailyBrevoRetry,
  type BrevoSyncRow, type BrevoSyncStore, type ConsentPorts, type DailyRetryPorts, type PermanentFailure,
} from "./brevo-list-sync.ts";
import { isGraphicFacilitationCustomer, isGraphicFacilitationExpertise, loadCourseIsGraphicFacilitation, loadCustomerFacts, type CustomerFacts } from "./graphic-facilitation-customer.ts";

const COURSE = "ddee5bf3-75fd-4025-87f1-56d32ae02e4e";

/** Base et Brevo simulés : aucun appel réseau, tout est compté. */
type TestRow = BrevoSyncRow & { last_error?: string | null; last_attempt_at?: string | null; reported?: boolean };
function world(opts: {
  listId?: number | null; customersListId?: number | null; enrolled?: boolean; brevoDown?: boolean | number;
  contact?: Record<string, unknown> | null; apiKey?: string | null;
  newsletterListId?: number | null; facts?: Partial<CustomerFacts>; customerCheckDown?: boolean;
  /** Expertise du cours gratuit (par défaut : facilitation graphique) et de la formation du catalogue liée. */
  courseExpertise?: string | null; catalogExpertise?: string | null; expertiseDown?: boolean;
} = {}) {
  const courseExpertise = opts.courseExpertise === undefined ? "facilitation_graphique" : opts.courseExpertise;
  const checks = { customer: 0 };
  const facts: CustomerFacts = { participations: opts.facts?.participations ?? [], enrollments: opts.facts?.enrollments ?? [] };
  const rows: TestRow[] = [];
  const state = { listId: opts.listId === undefined ? 103 : opts.listId, customersListId: opts.customersListId === undefined ? 200 : opts.customersListId,
    newsletterListId: opts.newsletterListId === undefined ? 300 : opts.newsletterListId, expertiseDown: opts.expertiseDown ?? false };
  const reports: PermanentFailure[][] = [];
  const consents: Record<string, unknown>[] = [];
  const brevoCalls: { method: string; path: string }[] = [];
  let down = opts.brevoDown ?? false;
  const fetchImpl: BrevoFetch = async (url, init) => {
    const method = init?.method ?? "GET";
    const path = url.replace("https://api.brevo.com/v3", "");
    brevoCalls.push({ method, path });
    if (down) return new Response("panne", { status: typeof down === "number" ? down : 503 });
    if (method === "GET" && path === "/contacts/attributes") return new Response(JSON.stringify({ attributes: [{ name: "PRENOM", category: "normal", type: "text" }] }), { status: 200 });
    if (method === "GET") return opts.contact === undefined || opts.contact === null
      ? new Response("{}", { status: 404 }) : new Response(JSON.stringify(opts.contact), { status: 200 });
    return new Response(method === "PUT" ? null : "{}", { status: method === "PUT" ? 204 : 201 });
  };
  const store: BrevoSyncStore = {
    async insert(row) {
      if (rows.some((r) => r.email === row.email && r.reason === row.reason && (row.reason !== "course_consent" || r.course_id === row.course_id))) return null;
      const created = { ...row, id: `sync-${rows.length + 1}`, status: "pending", attempts: 0 };
      rows.push(created);
      return { ...created };
    },
    async claim(row, listId) {
      const current = rows.find((r) => r.id === row.id)!;
      if (current.status !== row.status || current.attempts !== row.attempts) return false;
      current.status = "processing"; current.attempts++; current.last_attempt_at = "now";
      if (listId) current.list_id = listId;
      return true;
    },
    async finish(id, outcome) {
      const current = rows.find((r) => r.id === id)!;
      current.status = outcome.status;
      if (outcome.status.startsWith("failed")) current.last_error = outcome.detail;
    },
    async abandon(row, detail) {
      const current = rows.find((r) => r.id === row.id)!;
      if (current.status === row.status) { current.status = "skipped"; current.last_error = detail; }
    },
    async apiKey() { return opts.apiKey === undefined ? "test-key" : opts.apiKey; },
    async firstName() { return "Léa"; },
    async due(limit, includePermanent = false) {
      return rows.filter((r) => r.status === "pending" || r.status === "failed" || r.status === "processing" || (includePermanent && r.status === "failed_permanent"))
        .slice(0, limit).map((r) => ({ ...r }));
    },
  };
  const customerPorts = {
    store,
    async customersListId() { return state.customersListId; },
    async newsletterListId() { return state.newsletterListId; },
    async isCustomer(email: string) {
      checks.customer++;
      if (opts.customerCheckDown) throw new Error("base injoignable");
      return isGraphicFacilitationCustomer(email, facts);
    },
    async isGraphicFacilitationCourse() {
      if (state.expertiseDown) throw new Error("expertise illisible");
      return isGraphicFacilitationExpertise({ courseExpertise, catalogExpertise: opts.catalogExpertise });
    },
  };
  const daily: DailyRetryPorts = {
    ...customerPorts,
    async courseListId() { return state.listId; },
    async hasConsent(email, courseId) { return consents.some((c) => c.email === email && c.course_id === courseId && c.granted === true); },
    async hasNewsletterConsent(email) { return consents.some((c) => c.email === email && c.granted === true && /newsletter/i.test(String(c.consent_text ?? ""))); },
    async unreportedFailures() {
      return rows.filter((r) => r.status === "failed_permanent" && !r.reported)
        .map((r) => ({ id: r.id, email: r.email, list_id: r.list_id, reason: r.reason, attempts: r.attempts, last_attempt_at: r.last_attempt_at ?? null, last_error: r.last_error ?? null }));
    },
    async report(failures) { reports.push(failures); return true; },
    async markReported(ids) { for (const r of rows) if (ids.includes(r.id)) r.reported = true; },
  };
  const ports: ConsentPorts = {
    ...customerPorts,
    async course(id) { return id === COURSE ? { id, title: "Premiers pas en pensée visuelle", access_type: "gratuit", brevo_list_id: state.listId } : null; },
    async enrolled() { return opts.enrolled ?? true; },
    async saveConsent(row) {
      if (consents.some((c) => c.email === row.email && c.course_id === row.course_id)) return false;
      consents.push(row);
      return true;
    },
  };
  const writes = () => brevoCalls.filter((c) => c.method !== "GET");
  /** Ce que fait la fonction : enregistrer la réponse, puis lancer l'ajout réservé. */
  const answer = async (granted: boolean, origin: "signup_form" | "course_home" = "signup_form") => {
    const result = await recordNewsletterConsent(ports, { email: " Lea@Example.com ", userId: "u1", courseId: COURSE, granted, origin });
    if (result.status === "recorded") for (const sync of result.syncs) await runBrevoSync(store, sync, fetchImpl);
    return result;
  };
  const nextDay = () => runDailyBrevoRetry(daily, { fetchImpl });
  return { checks, rows, consents, brevoCalls, writes, store, fetchImpl, answer, nextDay, state, reports, facts, customerPorts, repair: () => { down = false; } };
}

describe("case newsletter et ajout à la liste Brevo", () => {
  it("case non cochée : la réponse est gardée, aucun appel à Brevo", async () => {
    const w = world();
    expect((await w.answer(false)).status).toBe("recorded");
    expect(w.consents).toHaveLength(1);
    expect(w.consents[0]).toMatchObject({ granted: false, email: "lea@example.com" });
    expect(w.brevoCalls).toEqual([]);
    expect(w.rows).toEqual([]);
  });

  it("case cochée mais cours sans liste : rien n'est proposé, aucun appel à Brevo", async () => {
    const w = world({ listId: null });
    expect((await w.answer(true)).status).toBe("not_offered");
    expect(w.brevoCalls).toEqual([]);
    expect(w.consents).toEqual([]);
  });

  it("case cochée et liste renseignée : un seul ajout, même si la réponse est rejouée", async () => {
    const w = world();
    expect((await w.answer(true)).status).toBe("recorded");
    expect((await w.answer(true, "course_home")).status).toBe("already_answered");
    await w.nextDay();
    expect(w.writes()).toEqual([{ method: "POST", path: "/contacts" }]);
    expect(w.rows.map((r) => r.status)).toEqual(["added"]);
  });

  it("garde la preuve : e-mail, cours, texte exact, origine", async () => {
    const w = world();
    await w.answer(true, "course_home");
    expect(w.consents[0]).toEqual({
      email: "lea@example.com", user_id: "u1", course_id: COURSE, course_title: "Premiers pas en pensée visuelle",
      granted: true, consent_text: ACADEMY_NEWSLETTER_CONSENT_TEXT, origin: "course_home",
    });
    expect(ACADEMY_NEWSLETTER_CONSENT_TEXT).toBe("Je souhaite recevoir des conseils pour progresser et la newsletter de SuperTilt. Je peux me désinscrire à tout moment.");
  });

  it("personne non inscrite au cours : ni preuve ni appel à Brevo", async () => {
    const w = world({ enrolled: false });
    expect((await w.answer(true)).status).toBe("not_enrolled");
    expect(w.consents).toEqual([]);
    expect(w.brevoCalls).toEqual([]);
  });

  it("contact désinscrit dans Brevo : non réabonné, et pas de nouvel essai", async () => {
    const w = world({ contact: { emailBlacklisted: true, listIds: [] } });
    await w.answer(true);
    await w.nextDay();
    expect(w.writes()).toEqual([]);
    expect(w.rows.map((r) => r.status)).toEqual(["skipped"]);
  });

  it("panne de Brevo : la réponse aboutit quand même, l'échec est tracé puis repris", async () => {
    const w = world({ brevoDown: true });
    expect((await w.answer(true)).status).toBe("recorded");
    expect(w.consents).toHaveLength(1);
    expect(w.rows.map((r) => r.status)).toEqual(["failed"]);
    w.repair();
    expect(await w.nextDay()).toMatchObject({ due: 1, added: 1, failed: 0 });
    expect(w.rows.map((r) => r.status)).toEqual(["added"]);
    expect(w.writes()).toEqual([{ method: "POST", path: "/contacts" }]);
  });

  it("une ligne déjà prise par une autre exécution n'est pas rejouée", async () => {
    const w = world();
    const row = (await w.store.insert({ email: "lea@example.com", list_id: 103, reason: "course_consent", course_id: COURSE }))!;
    await runBrevoSync(w.store, row, w.fetchImpl);
    expect(await runBrevoSync(w.store, row, w.fetchImpl)).toBeNull();
    expect(w.writes()).toHaveLength(1);
  });
});

describe("reprise quotidienne des ajouts à Brevo", () => {
  const CUSTOMER = { email: "lea@example.com", list_id: 200, reason: "paid_customer" as const, course_id: null };
  const ONLINE = { email: "lea@example.com", status: "active", courseExpertise: "facilitation_graphique", courseAccessType: "payant" };

  it("échec un jour, réussite le lendemain : un seul ajout, puis plus rien", async () => {
    const w = world({ brevoDown: true });
    await w.answer(true);
    expect(await w.nextDay()).toMatchObject({ due: 1, failed: 1, added: 0 });
    expect(w.rows[0]).toMatchObject({ status: "failed", attempts: 2, last_attempt_at: "now" });
    expect(w.rows[0].last_error).toContain("503");
    w.repair();
    expect(await w.nextDay()).toMatchObject({ due: 1, added: 1 });
    expect(await w.nextDay()).toMatchObject({ due: 0, added: 0 });
    expect(w.writes()).toEqual([{ method: "POST", path: "/contacts" }]);
    expect(w.reports).toEqual([]);
  });

  it("contact déjà ajouté avec succès : jamais renvoyé", async () => {
    const w = world();
    await w.answer(true);
    expect(w.rows[0].status).toBe("added");
    const calls = w.brevoCalls.length;
    for (let day = 0; day < 3; day++) expect(await w.nextDay()).toMatchObject({ due: 0 });
    expect(w.brevoCalls).toHaveLength(calls);
  });

  it("essai abouti sans avoir été noté : le contact déjà dans la liste n'est pas réécrit", async () => {
    const w = world({ contact: { emailBlacklisted: false, listIds: [103] } });
    const row = (await w.store.insert({ email: "lea@example.com", list_id: 103, reason: "course_consent", course_id: COURSE }))!;
    w.consents.push({ email: "lea@example.com", course_id: COURSE, granted: true });
    await w.store.claim(row);
    expect(await w.nextDay()).toMatchObject({ added: 1 });
    expect(w.writes()).toEqual([]);
  });

  it("sans consentement enregistré : jamais ajouté à la liste du cours, aucun essai compté", async () => {
    const w = world();
    await w.store.insert({ email: "lea@example.com", list_id: 103, reason: "course_consent", course_id: COURSE });
    expect(await w.nextDay()).toMatchObject({ skipped: 1, added: 0 });
    expect(w.rows[0]).toMatchObject({ status: "skipped", attempts: 0 });
    expect(w.brevoCalls).toEqual([]);
  });

  it("consentement refusé : pas mieux qu'une absence de consentement", async () => {
    const w = world();
    w.consents.push({ email: "lea@example.com", course_id: COURSE, granted: false });
    await w.store.insert({ email: "lea@example.com", list_id: 103, reason: "course_consent", course_id: COURSE });
    await w.nextDay();
    expect(w.brevoCalls).toEqual([]);
  });

  it("devenue cliente entre-temps : listes newsletter et Client·es, jamais la liste du cours", async () => {
    const w = world({ brevoDown: true });
    await w.answer(true);
    w.facts.enrollments.push(ONLINE);
    w.repair();
    expect(await w.nextDay()).toMatchObject({ added: 1, skipped: 2 });
    // Absente de Brevo : créée dans la liste newsletter ; la liste Client·es ne crée jamais de contact.
    expect(w.writes()).toEqual([{ method: "POST", path: "/contacts" }]);
    expect(w.rows.map((r) => [r.reason, r.list_id, r.status])).toEqual([
      ["course_consent", 103, "skipped"], ["newsletter", 300, "added"], ["paid_customer", 200, "skipped"],
    ]);
    await w.nextDay();
    expect(w.writes()).toHaveLength(1);
  });

  it("arrêt après 7 tentatives : échec définitif, signalé une seule fois, plus jamais retenté", async () => {
    const w = world({ brevoDown: true });
    await w.answer(true);
    for (let day = 0; day < 5; day++) await w.nextDay();
    expect(w.rows[0]).toMatchObject({ status: "failed", attempts: 6 });
    expect(w.reports).toEqual([]);
    expect(await w.nextDay()).toMatchObject({ permanent: 1, reported: 1 });
    expect(w.rows[0]).toMatchObject({ status: "failed_permanent", attempts: BREVO_MAX_ATTEMPTS });
    expect(BREVO_MAX_ATTEMPTS).toBe(7);
    const calls = w.brevoCalls.length;
    w.repair();
    expect(await w.nextDay()).toMatchObject({ due: 0, reported: 0 });
    expect(w.brevoCalls).toHaveLength(calls);
    expect(w.reports).toHaveLength(1);
    expect(w.reports[0][0]).toMatchObject({ email: "lea@example.com", attempts: 7 });
    expect(w.reports[0][0].last_error).toContain("503");
  });

  it("erreur qui ne se corrige pas seule (adresse refusée, liste inexistante) : échec définitif dès le premier essai", async () => {
    const w = world({ brevoDown: 400 });
    await w.answer(true);
    expect(w.rows[0]).toMatchObject({ status: "failed_permanent", attempts: 1 });
    expect(await w.nextDay()).toMatchObject({ due: 0, reported: 1 });
  });

  it("limite d'appels (429) : à réessayer, pas un échec définitif", async () => {
    const w = world({ brevoDown: 429 });
    await w.answer(true);
    expect(w.rows[0]).toMatchObject({ status: "failed", attempts: 1 });
  });

  it("liste du cours vidée : rien n'est fait, aucun essai compté ; reprise quand elle est renseignée", async () => {
    const w = world({ brevoDown: true });
    await w.answer(true);
    w.repair();
    w.state.listId = null;
    const calls = w.brevoCalls.length;
    expect(await w.nextDay()).toMatchObject({ untouched: 1 });
    expect(w.rows[0]).toMatchObject({ status: "failed", attempts: 1 });
    expect(w.brevoCalls).toHaveLength(calls);
    w.state.listId = 104;
    expect(await w.nextDay()).toMatchObject({ added: 1 });
    expect(w.rows[0].list_id).toBe(104);
  });

  it("liste Client·es non réglée : rien n'est fait, aucun essai compté", async () => {
    const w = world({ customersListId: null, contact: { emailBlacklisted: false, listIds: [] } });
    await w.store.insert(CUSTOMER);
    expect(await w.nextDay()).toMatchObject({ untouched: 1 });
    expect(w.rows[0]).toMatchObject({ status: "pending", attempts: 0 });
    expect(w.brevoCalls).toEqual([]);
  });

  it("clé Brevo absente : rien n'est tenté", async () => {
    const w = world({ apiKey: null });
    await w.store.insert(CUSTOMER);
    expect(await w.nextDay()).toMatchObject({ due: 0 });
    expect(w.rows[0].attempts).toBe(0);
  });

  it("n'agit qu'à 6 h, heure de Paris, été comme hiver", () => {
    expect(parisHour(new Date("2026-12-17T05:11:00Z"))).toBe(6);
    expect(parisHour(new Date("2026-12-17T04:11:00Z"))).toBe(5);
    expect(parisHour(new Date("2027-07-01T04:11:00Z"))).toBe(6);
    expect(parisHour(new Date("2027-07-01T05:11:00Z"))).toBe(7);
  });
});

describe("parseBrevoListId", () => {
  it("n'accepte qu'un entier strictement positif", () => {
    expect(parseBrevoListId("103")).toBe(103);
    expect(parseBrevoListId(103)).toBe(103);
    for (const value of ["", "  ", null, undefined, "0", "-3", "12.5", "abc", "10 3"]) expect(parseBrevoListId(value)).toBeNull();
  });
});

describe("isPaidGraphicFacilitation", () => {
  it("retient une formation payante de facilitation graphique", () => {
    expect(isPaidGraphicFacilitation({ trainingIsFree: false, courseExpertise: "facilitation_graphique", courseAccessType: "payant" })).toBe(true);
    expect(isPaidGraphicFacilitation({ trainingIsFree: false, catalogExpertise: "Facilitation graphique" })).toBe(true);
  });
  it("écarte le gratuit et les autres expertises", () => {
    expect(isPaidGraphicFacilitation({ trainingIsFree: true, courseExpertise: "facilitation_graphique", courseAccessType: "payant" })).toBe(false);
    expect(isPaidGraphicFacilitation({ trainingIsFree: false, courseExpertise: "facilitation_graphique", courseAccessType: "gratuit" })).toBe(false);
    expect(isPaidGraphicFacilitation({ trainingIsFree: false, courseExpertise: "agilite", courseAccessType: "payant", catalogExpertise: "Facilitation graphique" })).toBe(false);
    expect(isPaidGraphicFacilitation({ trainingIsFree: false })).toBe(false);
  });
});

describe("personne déjà cliente en facilitation graphique", () => {
  const FG_ONLINE = { status: "active", courseExpertise: "facilitation_graphique", courseAccessType: "payant" };
  const FG_SESSION = { trainingIsFree: false, catalogExpertise: "Facilitation graphique" };
  const FREE_COURSE = { status: "active", courseExpertise: "facilitation_graphique", courseAccessType: "gratuit" };
  const inBrevo = { contact: { emailBlacklisted: false, listIds: [] } };
  const lists = (w: ReturnType<typeof world>) => w.rows.map((r) => [r.reason, r.list_id, r.status]);

  it("cliente en ligne : newsletter et Client·es dès l'essai immédiat, jamais la liste du cours", async () => {
    const w = world({ ...inBrevo, facts: { enrollments: [{ email: "lea@example.com", ...FG_ONLINE }] } });
    expect((await w.answer(true)).status).toBe("recorded");
    expect(lists(w)).toEqual([["newsletter", 300, "added"], ["paid_customer", 200, "added"]]);
    expect(w.writes()).toEqual([{ method: "PUT", path: "/contacts/lea%40example.com" }, { method: "POST", path: "/contacts/lists/200/contacts/add" }]);
    expect(w.consents).toHaveLength(1);
    await w.nextDay();
    expect(w.writes()).toHaveLength(2);
  });

  it("participante en présentiel : reconnue cliente par sa session de formation", async () => {
    const w = world({ ...inBrevo, facts: { participations: [{ email: "lea@example.com", ...FG_SESSION }] } });
    await w.answer(true);
    expect(lists(w)).toEqual([["newsletter", 300, "added"], ["paid_customer", 200, "added"]]);
  });

  it("personne non cliente : comportement inchangé, liste du cours seulement", async () => {
    const w = world({ facts: { participations: [{ email: "lea@example.com", trainingIsFree: false, catalogExpertise: "Agilité" }, { email: "autre@example.com", ...FG_SESSION }] } });
    await w.answer(true);
    expect(lists(w)).toEqual([["course_consent", 103, "added"]]);
  });

  it("inscrite seulement à un cours gratuit, même de facilitation graphique : pas cliente", async () => {
    const w = world({ facts: {
      enrollments: [{ email: "lea@example.com", ...FREE_COURSE }],
      participations: [{ email: "lea@example.com", trainingIsFree: true, catalogExpertise: "Facilitation graphique" }],
    } });
    await w.answer(true);
    expect(lists(w)).toEqual([["course_consent", 103, "added"]]);
  });

  it("e-mail enregistré avec majuscules et espaces : même personne", async () => {
    const w = world({ ...inBrevo, facts: { participations: [{ email: "  Lea@Example.COM ", ...FG_SESSION }] } });
    await w.answer(true);
    expect(lists(w)).toEqual([["newsletter", 300, "added"], ["paid_customer", 200, "added"]]);
    expect(w.rows.every((r) => r.email === "lea@example.com")).toBe(true);
  });

  it("session annulée ou inscription en ligne inactive : pas cliente", () => {
    expect(isGraphicFacilitationCustomer("lea@example.com", {
      participations: [{ email: "lea@example.com", ...FG_SESSION, trainingCancelled: true }],
      enrollments: [{ email: "lea@example.com", ...FG_ONLINE, status: "cancelled" }],
    })).toBe(false);
  });

  it("listes non réglées : rien n'est réservé, aucun essai, aucun appel", async () => {
    const w = world({ customersListId: null, newsletterListId: null, facts: { enrollments: [{ email: "lea@example.com", ...FG_ONLINE }] } });
    expect((await w.answer(true)).status).toBe("recorded");
    expect(w.rows).toEqual([]);
    expect(w.brevoCalls).toEqual([]);
  });

  it("cliente qui refuse la case : aucun ajout", async () => {
    const w = world({ facts: { enrollments: [{ email: "lea@example.com", ...FG_ONLINE }] } });
    await w.answer(false);
    expect(w.rows).toEqual([]);
    expect(w.brevoCalls).toEqual([]);
  });

  it("texte accepté sans mention de la newsletter : pas d'ajout à la liste newsletter", async () => {
    const w = world();
    const rows = await reserveCustomerAdds(w.customerPorts, "lea@example.com", COURSE, false);
    expect(rows.map((r) => r.reason)).toEqual(["paid_customer"]);
  });

  it("panne de Brevo pour une cliente : repris le lendemain, puis échec définitif signalé après 7 tentatives", async () => {
    const w = world({ brevoDown: true, facts: { enrollments: [{ email: "lea@example.com", ...FG_ONLINE }] } });
    await w.answer(true);
    expect(lists(w)).toEqual([["newsletter", 300, "failed"], ["paid_customer", 200, "failed"]]);
    for (let day = 0; day < 6; day++) await w.nextDay();
    expect(w.rows.map((r) => [r.status, r.attempts])).toEqual([["failed_permanent", 7], ["failed_permanent", 7]]);
    expect(w.reports).toHaveLength(1);
    expect(w.reports[0]).toHaveLength(2);
  });

  it("liste newsletter vidée ensuite : rien n'est fait, aucun essai compté", async () => {
    const w = world({ brevoDown: true, customersListId: null, facts: { enrollments: [{ email: "lea@example.com", ...FG_ONLINE }] } });
    await w.answer(true);
    w.repair();
    w.state.newsletterListId = null;
    expect(await w.nextDay()).toMatchObject({ untouched: 1 });
    expect(w.rows[0]).toMatchObject({ reason: "newsletter", status: "failed", attempts: 1 });
  });

  it("vérification « cliente » en panne : rien ne part tout de suite, la reprise revérifie", async () => {
    const w = world({ customerCheckDown: true });
    expect((await w.answer(true)).status).toBe("recorded");
    expect(lists(w)).toEqual([["course_consent", 103, "pending"]]);
    expect(w.brevoCalls).toEqual([]);
    expect(await w.nextDay()).toMatchObject({ untouched: 1 });
    expect(w.rows[0].attempts).toBe(0);
  });

  it("lecture en base : retrouve les inscriptions malgré la casse et écarte les adresses voisines", async () => {
    const tables: Record<string, Record<string, unknown>[]> = {
      training_participants: [
        { email: " LEA@example.com", training_id: "t1" },
        { email: "xlea@example.com", training_id: "t2" },
      ],
      lms_enrollments: [{ learner_email: "lea@example.com", course_id: "free", status: "active" }],
      trainings: [
        { id: "t1", is_free: false, is_cancelled: false, supports_lms_course_id: null, catalog_id: "cfg" },
        { id: "t2", is_free: false, is_cancelled: false, supports_lms_course_id: null, catalog_id: "cfg" },
      ],
      lms_courses: [{ id: "free", expertise: "facilitation_graphique", access_type: "gratuit", formation_config_id: null }],
      formation_configs: [{ id: "cfg", expertise: "Facilitation graphique" }],
    };
    const supabase = {
      from(table: string) {
        let rows = tables[table];
        const query = {
          select: () => query,
          order: () => query,
          limit: () => query,
          ilike(column: string, pattern: string) {
            const needle = pattern.slice(1, -1).replace(/\\(.)/g, "$1");
            rows = rows.filter((r) => String(r[column]).toLowerCase().includes(needle));
            return query;
          },
          in(column: string, values: unknown[]) { rows = rows.filter((r) => values.includes(r[column])); return query; },
          then(resolve: (value: { data: unknown[]; error: null }) => void) { resolve({ data: rows, error: null }); },
        };
        return query;
      },
    };
    const facts = await loadCustomerFacts(supabase, "Lea@Example.com ");
    expect(facts.participations).toHaveLength(1);
    expect(isGraphicFacilitationCustomer("lea@example.com", facts)).toBe(true);
    expect(isGraphicFacilitationCustomer("lea@example.com", { ...facts, participations: [] })).toBe(false);
    expect(isGraphicFacilitationCustomer("x_ea@example.com", await loadCustomerFacts(supabase, "x_ea@example.com"))).toBe(false);
  });
});

describe("exclusion des clientes limitée aux cours de facilitation graphique", () => {
  const CLIENTE = { facts: { enrollments: [{ email: "lea@example.com", status: "active", courseExpertise: "facilitation_graphique", courseAccessType: "payant" }] } };
  const inBrevo = { contact: { emailBlacklisted: false, listIds: [] } };
  const lists = (w: ReturnType<typeof world>) => w.rows.map((r) => [r.reason, r.list_id, r.status]);
  /** Reprise : la ligne du cours et sa preuve existent déjà, rien n'est encore parti. */
  const pending = async (w: ReturnType<typeof world>, granted: boolean | null = true) => {
    await w.store.insert({ email: "lea@example.com", list_id: 103, reason: "course_consent", course_id: COURSE });
    if (granted !== null) w.consents.push({ email: "lea@example.com", course_id: COURSE, granted, consent_text: ACADEMY_NEWSLETTER_CONSENT_TEXT });
  };
  const OTHER: [string, Parameters<typeof world>[0]][] = [
    ["cours d'intelligence collective", { courseExpertise: "intelligence_collective" }],
    ["cours sans expertise", { courseExpertise: null }],
    ["cours sans expertise lié à une formation d'une autre expertise", { courseExpertise: null, catalogExpertise: "Intelligence collective" }],
  ];

  for (const [label, course] of OTHER) {
    it(`inscription, cliente + ${label} : ajoutée à la liste du cours seulement, sans vérification « cliente »`, async () => {
      const w = world({ ...CLIENTE, ...course });
      expect((await w.answer(true)).status).toBe("recorded");
      expect(lists(w)).toEqual([["course_consent", 103, "added"]]);
      expect(w.writes()).toEqual([{ method: "POST", path: "/contacts" }]);
      expect(w.checks.customer).toBe(0);
      await w.nextDay();
      expect(lists(w)).toEqual([["course_consent", 103, "added"]]);
    });

    it(`reprise, cliente + ${label} : ajoutée à la liste du cours seulement, sans vérification « cliente »`, async () => {
      const w = world({ ...CLIENTE, ...course });
      await pending(w);
      expect(await w.nextDay()).toMatchObject({ due: 1, added: 1, skipped: 0 });
      expect(lists(w)).toEqual([["course_consent", 103, "added"]]);
      expect(w.checks.customer).toBe(0);
    });
  }

  it("inscription, cliente + cours de facilitation graphique : inchangé, newsletter et Client·es, jamais la liste du cours", async () => {
    const w = world({ ...CLIENTE, ...inBrevo });
    await w.answer(true);
    expect(lists(w)).toEqual([["newsletter", 300, "added"], ["paid_customer", 200, "added"]]);
  });

  it("inscription, cliente + cours sans expertise lié à une formation de facilitation graphique : écartée aussi", async () => {
    const w = world({ ...CLIENTE, ...inBrevo, courseExpertise: null, catalogExpertise: "Facilitation graphique" });
    await w.answer(true);
    expect(lists(w)).toEqual([["newsletter", 300, "added"], ["paid_customer", 200, "added"]]);
  });

  it("reprise, cliente + cours de facilitation graphique : inchangé, newsletter et Client·es, jamais la liste du cours", async () => {
    const w = world({ ...CLIENTE, ...inBrevo });
    await pending(w);
    expect(await w.nextDay()).toMatchObject({ added: 2, skipped: 1 });
    expect(lists(w)).toEqual([["course_consent", 103, "skipped"], ["newsletter", 300, "added"], ["paid_customer", 200, "added"]]);
  });

  for (const course of [{}, { courseExpertise: "intelligence_collective" }]) {
    const label = course.courseExpertise ?? "facilitation graphique";
    it(`inscription, non-cliente (${label}) : inchangé, liste du cours seulement`, async () => {
      const w = world(course);
      await w.answer(true);
      expect(lists(w)).toEqual([["course_consent", 103, "added"]]);
    });

    it(`reprise, non-cliente (${label}) : inchangé, liste du cours seulement`, async () => {
      const w = world(course);
      await pending(w);
      expect(await w.nextDay()).toMatchObject({ added: 1, skipped: 0 });
      expect(lists(w)).toEqual([["course_consent", 103, "added"]]);
    });

    it(`inscription, cliente sans consentement (${label}) : rien`, async () => {
      const w = world({ ...CLIENTE, ...course });
      await w.answer(false);
      expect(w.rows).toEqual([]);
      expect(w.brevoCalls).toEqual([]);
    });

    it(`reprise, cliente sans consentement enregistré (${label}) : rien, aucun essai compté`, async () => {
      for (const granted of [null, false]) {
        const w = world({ ...CLIENTE, ...course });
        await pending(w, granted);
        expect(await w.nextDay()).toMatchObject({ added: 0, skipped: 1 });
        expect(lists(w)).toEqual([["course_consent", 103, "skipped"]]);
        expect(w.rows[0].attempts).toBe(0);
        expect(w.brevoCalls).toEqual([]);
      }
    });
  }

  it("inscription, expertise du cours illisible : rien n'est envoyé, l'ajout attend la reprise", async () => {
    const w = world({ ...CLIENTE, expertiseDown: true });
    expect((await w.answer(true)).status).toBe("recorded");
    expect(lists(w)).toEqual([["course_consent", 103, "pending"]]);
    expect(w.rows[0].attempts).toBe(0);
    expect(w.brevoCalls).toEqual([]);
    expect(w.consents).toHaveLength(1);
  });

  it("reprise, expertise du cours illisible : rien n'est envoyé, aucun essai compté, repris quand elle se lit", async () => {
    const w = world({ courseExpertise: "intelligence_collective", expertiseDown: true });
    await w.answer(true);
    expect(await w.nextDay()).toMatchObject({ due: 1, untouched: 1, added: 0 });
    expect(w.rows[0]).toMatchObject({ status: "pending", attempts: 0 });
    expect(w.brevoCalls).toEqual([]);
    w.state.expertiseDown = false;
    expect(await w.nextDay()).toMatchObject({ added: 1 });
    expect(lists(w)).toEqual([["course_consent", 103, "added"]]);
  });

  it("lecture en base de l'expertise : cours, à défaut formation du catalogue liée ; panne signalée", async () => {
    const tables: Record<string, Record<string, unknown>[]> = {
      lms_courses: [
        { id: "fg", expertise: "facilitation_graphique", formation_config_id: null },
        { id: "ic", expertise: "intelligence_collective", formation_config_id: "cfg-fg" },
        { id: "via-catalogue", expertise: null, formation_config_id: "cfg-fg" },
        { id: "sans", expertise: null, formation_config_id: null },
      ],
      formation_configs: [{ id: "cfg-fg", expertise: "Facilitation graphique" }],
    };
    const client = (broken = false) => ({
      from(table: string) {
        let rows = tables[table];
        const query = {
          select: () => query,
          eq(column: string, value: unknown) { rows = rows.filter((r) => r[column] === value); return query; },
          maybeSingle: async () => broken ? { data: null, error: new Error("base injoignable") } : { data: rows[0] ?? null, error: null },
        };
        return query;
      },
    });
    expect(await loadCourseIsGraphicFacilitation(client(), "fg")).toBe(true);
    expect(await loadCourseIsGraphicFacilitation(client(), "via-catalogue")).toBe(true);
    expect(await loadCourseIsGraphicFacilitation(client(), "ic")).toBe(false);
    expect(await loadCourseIsGraphicFacilitation(client(), "sans")).toBe(false);
    expect(await loadCourseIsGraphicFacilitation(client(), "inconnu")).toBe(false);
    expect(await loadCourseIsGraphicFacilitation(client(), null)).toBe(false);
    await expect(loadCourseIsGraphicFacilitation(client(true), "fg")).rejects.toThrow("base injoignable");
  });
});
