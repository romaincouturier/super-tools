import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("./app-urls.ts", () => ({ getAppUrls: vi.fn().mockResolvedValue({ app_url: "https://app.example.com" }) }));
vi.mock("./signitic.ts", () => ({ getSigniticSignature: vi.fn().mockResolvedValue("<p>Signature</p>") }));
vi.mock("./email-settings.ts", () => ({ getBccList: vi.fn().mockResolvedValue([]) }));
const sendEmailMock = vi.fn();
vi.mock("./resend.ts", () => ({
  sendEmail: (...args: unknown[]) => sendEmailMock(...args),
  escapeHtml: (v: string) => v.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"),
}));

import { COURSE_NOTICE_ACTION, linkedCourseId, notifyCourseAccess } from "./training-course-access.ts";
import { passwordLinkForLearner } from "./learner-account.ts";
import { learnerSessionFormal } from "./lms-enrollment-tools.ts";
import { supportsNotSent } from "./post-training-actions.ts";

const TRAINING = "7586fbfe-dbbc-4fc6-b8bd-9e362953989f";
const COURSE = "ea41ce14-d064-4f42-b5bc-11659d20e1d4";

/** Base en mémoire : comptes, journal d'activité, quota des liens. */
function makeDb(accounts: Record<string, { passwordSet: boolean }> = {}, known: string[] = []) {
  const users = new Map(Object.entries(accounts));
  const logs: Array<{ action_type: string; recipient_email: string; details: Record<string, unknown> }> = [];
  const quotaCalls: string[] = [];
  const createUser = vi.fn(async ({ email }: { email: string }) => {
    if (users.has(email)) return { data: null, error: { message: "User already registered" } };
    users.set(email, { passwordSet: false });
    return { data: { user: { id: `user-${users.size}` } }, error: null };
  });
  const generateLink = vi.fn(async ({ email }: { email: string }) =>
    users.has(email) ? { data: { properties: { hashed_token: "native" } }, error: null } : { data: null, error: { message: "User not found" } });
  const rpc = vi.fn(async (name: string, args: Record<string, string>) => {
    if (name === "learner_password_set") return { data: users.get(args.p_email)?.passwordSet ?? null, error: null };
    if (name === "is_known_learner") return { data: known.includes(args.p_email), error: null };
    if (name === "check_link_quota") { quotaCalls.push(args.p_email_hash); return { data: quotaCalls.length <= 10, error: null }; }
    throw new Error(`RPC inattendue : ${name}`);
  });
  const from = vi.fn((table: string) => {
    if (table === "learner_profiles" || table === "training_participants" || table === "email_templates") {
      const query = {
        select: () => query,
        eq: () => query,
        order: () => query,
        limit: () => query,
        maybeSingle: async () => ({ data: null, error: null }),
        in: async () => ({ data: null, error: null }),
      };
      return query;
    }
    if (table !== "activity_logs") return { insert: vi.fn().mockResolvedValue({ error: null }), upsert: vi.fn().mockResolvedValue({ error: null }) };
    return {
      insert: async (row: (typeof logs)[number]) => { logs.push(row); return { error: null }; },
      select: () => ({ eq: (_c: string, action: string) => ({ in: (_c2: string, keys: string[]) => ({
        limit: async () => ({ data: logs.filter((l) => l.action_type === action && keys.includes(l.recipient_email)), error: null }),
      }) }) }),
    };
  });
  // deno-lint-ignore no-explicit-any
  const admin = { auth: { admin: { createUser, generateLink } }, rpc, from } as any;
  return { admin, users, logs, quotaCalls, createUser };
}

const access = (formal: boolean | null) => ({ trainingName: "Faciliter en confiance", courseId: COURSE, formal, hasLives: false, community: {} });
const notify = (db: ReturnType<typeof makeDb>, email: string, formal: boolean | null = true, quotaExempt = true) =>
  notifyCourseAccess(db.admin, { trainingId: TRAINING, courseId: COURSE, email, participantId: "p-1", access: access(formal), quotaExempt, via: "course_linked" });
const lastMail = () => sendEmailMock.mock.calls.at(-1)![0];

describe("Accès au cours rattaché à une formation en présentiel ou en classe virtuelle", () => {
  beforeEach(() => { sendEmailMock.mockReset().mockResolvedValue({ success: true, id: "mail-1" }); });

  it("participant sans compte : compte créé, puis un seul mail « Créer mon mot de passe »", async () => {
    const db = makeDb();
    const result = await notify(db, "Nadia@Example.org");
    expect(result).toMatchObject({ status: "sent", kind: "create_password", accountCreated: true });
    expect(db.users.get("nadia@example.org")).toEqual({ passwordSet: false });
    expect(sendEmailMock).toHaveBeenCalledTimes(1);
    expect(lastMail().subject).toBe("Créez votre mot de passe SuperTilt Academy");
    expect(lastMail().html).toMatch(/https:\/\/app\.example\.com\/connexion\/reinitialisation\?link=[a-f0-9]{64}/);
    expect(lastMail().html).toContain("Créer mon mot de passe");
    expect(lastMail().html).not.toContain("SuperTools");
    expect(lastMail()).toMatchObject({ to: "nadia@example.org", _trainingId: TRAINING, _participantId: "p-1" });
  });

  it("compte existant sans mot de passe : aucun compte recréé, mail de création du mot de passe", async () => {
    const db = makeDb({ "paul@example.org": { passwordSet: false } });
    const result = await notify(db, "paul@example.org");
    expect(result).toMatchObject({ status: "sent", kind: "create_password", accountCreated: false });
    expect(db.users.size).toBe(1);
    expect(lastMail().html).toContain("Créer mon mot de passe");
  });

  it("mot de passe déjà défini : mail « accès ouvert » avec un bouton vers le cours, sans lien de mot de passe", async () => {
    const db = makeDb({ "lea@example.org": { passwordSet: true } });
    const result = await notify(db, "lea@example.org");
    expect(result).toMatchObject({ status: "sent", kind: "course_access" });
    expect(lastMail().subject).toBe("Votre accès à « Faciliter en confiance » est ouvert");
    expect(lastMail().html).toContain(`https://app.example.com/lms/${COURSE}/home`);
    expect(lastMail().html).not.toContain("reinitialisation?link=");
    expect(lastMail()._emailType).toBe("learner_course_access_email");
  });

  it("deuxième rattachement du même cours : aucun nouvel envoi", async () => {
    const db = makeDb();
    await notify(db, "nadia@example.org");
    expect(await notify(db, "nadia@example.org")).toMatchObject({ status: "already_sent" });
    expect(sendEmailMock).toHaveBeenCalledTimes(1);
    expect(db.logs).toHaveLength(1);
    expect(db.logs[0]).toMatchObject({
      action_type: COURSE_NOTICE_ACTION,
      recipient_email: `nadia@example.org:${TRAINING}:${COURSE}`,
      details: { training_id: TRAINING, support_key: COURSE, email_kind: "create_password", account_created: true, via: "course_linked" },
    });
  });

  it("aucun envoi rétroactif : une personne déjà prévenue par l'ancien mail n'est pas recontactée", async () => {
    const db = makeDb();
    db.logs.push({ action_type: COURSE_NOTICE_ACTION, recipient_email: `Nadia@Example.org:${TRAINING}:${COURSE}`, details: {} });
    expect(await notify(db, "Nadia@Example.org")).toMatchObject({ status: "already_sent" });
    expect(db.createUser).not.toHaveBeenCalled();
    expect(sendEmailMock).not.toHaveBeenCalled();
  });

  it("tutoiement et vouvoiement suivent le réglage de la formation", async () => {
    const db = makeDb({ "lea@example.org": { passwordSet: true } });
    await notify(db, "tu@example.org", false);
    expect(lastMail().subject).toBe("Crée ton mot de passe SuperTilt Academy");
    await notify(db, "vous@example.org", true);
    expect(lastMail().subject).toBe("Créez votre mot de passe SuperTilt Academy");
    await notify(db, "lea@example.org", false);
    expect(lastMail().subject).toBe("Ton accès à « Faciliter en confiance » est ouvert");
  });

  it("un échec sur un participant ne bloque pas les suivants et reste rejouable", async () => {
    const db = makeDb();
    sendEmailMock.mockResolvedValueOnce({ success: false, error: "adresse refusée" });
    const results = [];
    for (const email of ["ko@example.org", "ok@example.org"]) results.push(await notify(db, email));
    expect(results.map((r) => r.status)).toEqual(["failed", "sent"]);
    expect(results[0].error).toContain("adresse refusée");
    expect(db.logs.map((l) => l.details.email)).toEqual(["ok@example.org"]);
    expect(await notify(db, "ko@example.org")).toMatchObject({ status: "sent" });
  });

  it("groupe : le service ou un administrateur n'est pas arrêté par le quota, les autres le restent", async () => {
    const db = makeDb();
    for (let i = 0; i < 12; i++) expect((await notify(db, `p${i}@example.org`, true, true)).status).toBe("sent");
    expect(db.quotaCalls).toHaveLength(0);
    const limited = makeDb();
    const statuses = [];
    for (let i = 0; i < 12; i++) statuses.push((await notify(limited, `p${i}@example.org`, true, false)).status);
    expect(statuses.filter((s) => s === "sent")).toHaveLength(10);
    expect(statuses.slice(10)).toEqual(["failed", "failed"]);
  });

  it("adresse provisoire d'un brouillon : ni compte ni mail", async () => {
    const db = makeDb();
    expect(await notify(db, "brouillon-1a2b3c4d@a-completer.local")).toMatchObject({ status: "skipped" });
    expect(db.createUser).not.toHaveBeenCalled();
    expect(sendEmailMock).not.toHaveBeenCalled();
  });
});

describe("Ajout d'un participant : cours rattaché ou non", () => {
  it("formation avec cours rattaché : le parcours d'accès s'applique", () => {
    expect(linkedCourseId({ supports_type: "lms", supports_lms_course_id: COURSE })).toBe(COURSE);
  });
  it("formation sans cours rattaché : aucun changement", () => {
    expect(linkedCourseId({ supports_type: "lms", supports_lms_course_id: null })).toBeNull();
    expect(linkedCourseId({ supports_type: "url", supports_lms_course_id: COURSE })).toBeNull();
    expect(linkedCourseId({ supports_type: null, supports_lms_course_id: null })).toBeNull();
    expect(linkedCourseId(null)).toBeNull();
  });
  it("le mail d'accès au cours vaut remise des supports, pas la convocation", () => {
    const training = { id: TRAINING, format_formation: "intra", supports_lms_course_id: COURSE } as Parameters<typeof supportsNotSent>[0];
    expect(supportsNotSent(training, new Set(["welcome"]))).toBe(true);
    expect(supportsNotSent(training, new Set(["learner_access_email"]))).toBe(false);
    expect(supportsNotSent(training, new Set(["learner_course_access_email"]))).toBe(false);
  });
});

describe("Registre du mail d'accès envoyé par enroll_lms_learner", () => {
  const sessions = [
    { id: "s-tu", start_date: "2026-10-01", participants_formal_address: false },
    { id: "s-vous", start_date: "2026-12-15", participants_formal_address: true },
  ];
  const parts = [{ email: "Lea@example.org", training_id: "s-tu" }, { email: "lea@example.org", training_id: "s-vous" }, { email: "tom@example.org", training_id: "s-tu" }];
  it("reprend le réglage de la session reliée au cours", () => {
    expect(learnerSessionFormal("tom@example.org", parts, sessions)).toBe(false);
  });
  it("plusieurs sessions : la session demandée, sinon la plus récente", () => {
    expect(learnerSessionFormal("lea@example.org", parts, sessions, "s-tu")).toBe(false);
    expect(learnerSessionFormal("lea@example.org", parts, sessions)).toBe(true);
  });
  it("sans participation à une session reliée : registre par défaut", () => {
    expect(learnerSessionFormal("autre@example.org", parts, sessions)).toBeNull();
  });
});

describe("Filet de sécurité : redemande du lien de création de mot de passe", () => {
  it("personne inscrite sans compte : compte créé puis lien", async () => {
    const db = makeDb({}, ["nadia@example.org"]);
    expect(await passwordLinkForLearner(db.admin, " Nadia@Example.org ")).toMatch(/\/connexion\/reinitialisation\?link=[a-f0-9]{64}$/);
    expect(db.users.get("nadia@example.org")).toEqual({ passwordSet: false });
  });
  it("compte existant : lien sans création", async () => {
    const db = makeDb({ "paul@example.org": { passwordSet: false } });
    expect(await passwordLinkForLearner(db.admin, "paul@example.org")).toContain("?link=");
    expect(db.createUser).not.toHaveBeenCalled();
  });
  it("adresse inconnue : ni compte ni lien", async () => {
    const db = makeDb();
    expect(await passwordLinkForLearner(db.admin, "inconnu@example.org")).toBeNull();
    expect(db.createUser).not.toHaveBeenCalled();
    expect(db.users.size).toBe(0);
  });
});
