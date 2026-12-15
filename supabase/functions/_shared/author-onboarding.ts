/**
 * Onboarding auteur dropshipping : règles pures partagées par la fonction
 * `author-onboarding`, les relances et leurs tests. Aucun import réseau.
 */

export const INVITATION_DAYS = 30;
export const OTP_TTL_MS = 10 * 60_000;
export const OTP_MAX_ATTEMPTS = 5;
export const OTP_MIN_INTERVAL_MS = 60_000;
export const OTP_MAX_SENDS = 5;
export const MAX_FILE_BYTES = 10 * 1024 * 1024;
export const MAX_PHOTOS = 20;
export const MAX_PDFS = 3;
export const FILE_MIME: Record<string, string[]> = {
  logo: ["image/png", "image/jpeg", "image/webp"],
  photo: ["image/png", "image/jpeg", "image/webp"],
  pdf: ["application/pdf"],
};

export const AUTHOR_STATUSES = ["invited", "form_in_progress", "form_submitted", "contract_sent", "signed", "online"] as const;
export type AuthorStatus = typeof AUTHOR_STATUSES[number];
export const AUTHOR_STATUS_LABELS: Record<AuthorStatus, string> = {
  invited: "Invité",
  form_in_progress: "Formulaire en cours",
  form_submitted: "Formulaire soumis",
  contract_sent: "Contrat envoyé",
  signed: "Contrat signé",
  online: "Fiche en ligne",
};

type FieldType = "text" | "longtext" | "email" | "url" | "number" | "int" | "bool" | "choice";
export const FORM_FIELDS: Record<string, { type: FieldType; max?: number; min?: number; options?: readonly string[] }> = {
  legal_name: { type: "text", max: 200 },
  postal_address: { type: "longtext", max: 500 },
  postal_code: { type: "text", max: 20 },
  city: { type: "text", max: 150 },
  legal_rep_first_name: { type: "text", max: 100 },
  legal_rep_last_name: { type: "text", max: 100 },
  siren: { type: "text", max: 20 },
  phone: { type: "text", max: 30 },
  game_name: { type: "text", max: 150 },
  author_email: { type: "email", max: 254 },
  pitch: { type: "longtext", max: 1000 },
  price_ht: { type: "number" },
  game_page_url: { type: "url", max: 500 },
  video_url: { type: "url", max: 500 },
  long_description: { type: "longtext", max: 10000 },
  credits: { type: "longtext", max: 2000 },
  weight_g: { type: "int" },
  package_dimensions: { type: "text", max: 100 },
  shipping_fee: { type: "number" },
  // Texte libre historique : conservé tel quel, plus jamais saisi. Le délai se saisit en jours ouvrés.
  shipping_delay: { type: "text", max: 100 },
  shipping_delay_days: { type: "int", min: 1 },
  location_enabled: { type: "bool" },
  sale_enabled: { type: "bool" },
  location_duration_days: { type: "int" },
  location_price_ht: { type: "number" },
  location_late_fee_month: { type: "number" },
  location_replacement_price: { type: "number" },
  testimonials: { type: "longtext", max: 5000 },
  other_info: { type: "longtext", max: 5000 },
  // Fiche produit
  players_min: { type: "int", min: 1 },
  players_max: { type: "int", min: 1 },
  duration_formats: { type: "text", max: 200 },
  audience_contexts: { type: "longtext", max: 2000 },
  objectives: { type: "longtext", max: 2000 },
  box_contents: { type: "longtext", max: 3000 },
  facilitation_guide: { type: "choice", options: ["yes", "no"] },
  languages: { type: "text", max: 200 },
  facilitators_count: { type: "int" },
  usage_rights: { type: "choice", options: ["internal", "internal_clients", "other"] },
  usage_rights_other: { type: "longtext", max: 1000 },
  facilitation_prerequisites: { type: "longtext", max: 2000 },
  variants: { type: "longtext", max: 2000 },
  accessibility: { type: "longtext", max: 2000 },
  publisher: { type: "text", max: 200 },
  publication_year: { type: "text", max: 50 },
  isbn: { type: "text", max: 50 },
  material_format: { type: "text", max: 300 },
  space_equipment: { type: "longtext", max: 2000 },
  spare_parts: { type: "longtext", max: 2000 },
};

export type FormData = Record<string, string | number | boolean | null>;

export function normalizeAuthorSiren(value: unknown): string {
  return String(value ?? "").replace(/\s/g, "");
}

export function authorSirenError(value: unknown): string | null {
  const siren = normalizeAuthorSiren(value);
  if (!siren) return null;
  if (!/^\d{9}$/.test(siren)) return "Le SIREN doit contenir exactement 9 chiffres (espaces autorisés).";
  const sum = [...siren].reduce((total, digit, index) => {
    const n = Number(digit) * (index % 2 === 1 ? 2 : 1);
    return total + (n > 9 ? n - 9 : n);
  }, 0);
  return sum % 10 === 0 ? null : "Ce SIREN n’est pas valide : vérifie les 9 chiffres (clé de contrôle incorrecte).";
}

// deno-lint-ignore no-control-regex
const CONTROL = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g;

/** Garde uniquement les champs connus, bornés et typés. Valeurs invalides → null. */
export function sanitizeForm(input: unknown): FormData {
  const src = (input && typeof input === "object" ? input : {}) as Record<string, unknown>;
  const out: FormData = {};
  for (const [key, def] of Object.entries(FORM_FIELDS)) {
    const raw = src[key];
    if (key === "sale_enabled" && raw === undefined) { out[key] = true; continue; }
    if (raw === undefined || raw === null || raw === "") { out[key] = def.type === "bool" ? false : null; continue; }
    if (def.type === "bool") { out[key] = raw === true || raw === "true"; continue; }
    if (def.type === "choice") { out[key] = def.options?.includes(String(raw)) ? String(raw) : null; continue; }
    if (def.type === "number" || def.type === "int") {
      const n = typeof raw === "number" ? raw : Number(String(raw).replace(",", ".").replace(/\s/g, ""));
      out[key] = Number.isFinite(n) && n >= (def.min ?? 0) && n < 1e7 ? (def.type === "int" ? Math.round(n) : Math.round(n * 100) / 100) : null;
      continue;
    }
    let s = String(raw).replace(CONTROL, "").trim().slice(0, def.max ?? 500);
    if (def.type !== "longtext") s = s.replace(/[\r\n]+/g, " ");
    if (def.type === "url" && !/^https?:\/\/[^\s<>"]+$/i.test(s)) { out[key] = null; continue; }
    if (def.type === "email" && !/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(s)) { out[key] = null; continue; }
    out[key] = (key === "siren" ? normalizeAuthorSiren(s) : s) || null;
  }
  if (out.location_enabled) out.location_duration_days = 30;
  if (out.shipping_delay_days === null) out.shipping_delay_days = legacyDelayDays(out.shipping_delay);
  return out;
}

export function authorPostalAddress(form: FormData): string {
  let street = String(form.postal_address ?? "").trim();
  const postalCode = String(form.postal_code ?? "").trim();
  const city = String(form.city ?? "").trim();
  const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/\s+/g, "\\s+");
  for (const suffix of [postalCode && city ? `${postalCode} ${city}` : "", postalCode]) {
    if (suffix) street = street.replace(new RegExp(`(?:^|[\\s,;]+)${escape(suffix)}[\\s,;]*$`, "i"), "").trim();
  }
  return [street, [postalCode, city].filter(Boolean).join(" ")].filter(Boolean).join("\n");
}

export function invitationGameTitle(name: string, first: string, last: string): string {
  return name.trim() || `Jeu à renseigner — ${first} ${last}`;
}

export function invitationGameName(title: string): string {
  return title.startsWith("Jeu à renseigner — ") ? "" : title;
}

const REQUIRED: [string, string][] = [
  ["legal_name", "Raison sociale"],
  ["postal_address", "Adresse postale"],
  ["postal_code", "Code postal"],
  ["city", "Ville"],
  ["legal_rep_first_name", "Prénom du représentant légal"],
  ["legal_rep_last_name", "Nom du représentant légal"],
  ["phone", "Téléphone"],
  ["game_name", "Nom du jeu"],
  ["author_email", "Email de l'auteur"],
  ["pitch", "Pitch"],
  ["long_description", "Description longue"],
  ["credits", "Mentions des auteurs et crédits"],
  ["weight_g", "Poids"],
  ["package_dimensions", "Dimensions du colis"],
  ["shipping_fee", "Frais de port"],
];

// ── Délai d'expédition : nombre de jours ouvrés ; l'ancien texte libre reste lisible et n'est jamais réécrit ──
/** Jours ouvrés lus dans un ancien texte sans ambiguïté (« 6 », « 3 jours ouvrés »), sinon null. */
export function legacyDelayDays(text: unknown): number | null {
  const m = /^(\d{1,3})(?:\s*(?:j|jours?)\s*ouvr[ée]s?)?\.?$/i.exec(String(text ?? "").trim());
  const n = m ? Number(m[1]) : 0;
  return n >= 1 ? n : null;
}
export function shippingDelayDays(form: FormData): number | null {
  const raw = form.shipping_delay_days;
  const n = typeof raw === "number" ? raw : /^\d+$/.test(String(raw ?? "").trim()) ? Number(raw) : NaN;
  return Number.isInteger(n) && n >= 1 ? n : legacyDelayDays(form.shipping_delay);
}
/** « 6 jours ouvrés », sinon l'ancien texte tel qu'il a été saisi. */
export function shippingDelayLabel(form: FormData): string {
  const days = shippingDelayDays(form);
  if (days) return days > 1 ? `${days} jours ouvrés` : "1 jour ouvré";
  return String(form.shipping_delay ?? "").trim();
}

// ── Fiche produit : champs dédiés, bloquants uniquement pour une nouvelle soumission ──
export const CHOICE_LABELS: Record<string, Record<string, string>> = {
  facilitation_guide: { yes: "Oui", no: "Non" },
  usage_rights: { internal: "Usage interne uniquement", internal_clients: "Usage interne et chez ses propres clients", other: "Autre, à préciser" },
};
const REQUIRED_SHEET: [string, string][] = [
  ["players_min", "Nombre de joueurs minimum"],
  ["players_max", "Nombre de joueurs maximum"],
  ["duration_formats", "Durée et formats"],
  ["audience_contexts", "Public et contextes d'usage"],
  ["objectives", "Objectifs du jeu"],
  ["box_contents", "Contenu exact de la boîte"],
  ["facilitation_guide", "Guide d'animation fourni (oui ou non)"],
  ["languages", "Langues disponibles"],
  ["facilitators_count", "Nombre d'animateur·rices nécessaires"],
  ["usage_rights", "Droits d'utilisation"],
];
const blank = (v: unknown) => v === null || v === undefined || String(v).trim() === "";

/** Champs obligatoires de la fiche produit encore vides (les anciennes réponses n'en ont aucun). */
export function productSheetMissing(form: FormData): string[] {
  return REQUIRED_SHEET.filter(([k]) => blank(form[k])).map(([, label]) => label);
}
/** Incohérences de la fiche produit : toujours refusées, y compris après signature. */
export function productSheetErrors(form: FormData): string[] {
  const errors: string[] = [];
  const min = Number(form.players_min), max = Number(form.players_max);
  if (!blank(form.players_min) && !blank(form.players_max) && min > max) {
    errors.push(`Nombre de joueurs : le maximum (${max}) doit être supérieur ou égal au minimum (${min}).`);
  }
  if (form.usage_rights === "other" && blank(form.usage_rights_other)) errors.push("Droits d'utilisation : précise le cas « Autre ».");
  return errors;
}

/** Valeur lisible d'un champ : choix en clair, délai en jours ouvrés, oui / non. Vide = non renseigné. */
export function formValueLabel(key: string, form: FormData): string {
  if (key === "shipping_delay" || key === "shipping_delay_days") return shippingDelayLabel(form);
  const v = form[key];
  if (typeof v === "boolean") return v ? "Oui" : "Non";
  if (blank(v)) return "";
  if (key === "usage_rights" && v === "other") return `Autre : ${String(form.usage_rights_other ?? "").trim() || "à préciser"}`;
  return CHOICE_LABELS[key]?.[String(v)] ?? String(v);
}
const REQUIRED_LOCATION: [string, string][] = [
  ["location_price_ht", "Tarif de location HT"],
  ["location_late_fee_month", "Pénalité de retard par mois"],
  ["location_replacement_price", "Prix de remplacement"],
];

/** Liste des libellés manquants pour la soumission (vide = soumissible). */
export function missingForSubmit(form: FormData, files: { kind: string }[]): string[] {
  const absent = (k: string) => form[k] === null || form[k] === undefined || form[k] === "";
  const missing = REQUIRED.filter(([k]) => absent(k)).map(([, l]) => l);
  if (shippingDelayDays(form) === null) missing.push("Délai d'expédition (nombre de jours ouvrés)");
  missing.push(...productSheetMissing(form), ...productSheetErrors(form));
  const sirenError = authorSirenError(form.siren);
  if (sirenError) missing.push(sirenError);
  if (form.sale_enabled !== false && absent("price_ht")) missing.push("Prix de vente HT");
  if (form.sale_enabled === false && !form.location_enabled) missing.push("Vente ou location");
  if (form.location_enabled) {
    missing.push(...REQUIRED_LOCATION.filter(([k]) => form[k] === null || form[k] === undefined).map(([, l]) => l));
  }
  if (!files.some((f) => f.kind === "logo")) missing.push("Logo");
  if (!files.some((f) => f.kind === "photo")) missing.push("Au moins une photo");
  if (!form.game_page_url && !files.some((f) => f.kind === "pdf")) missing.push("URL de la page du jeu ou PDF");
  return missing;
}

export function fileKindAllowed(kind: string, mime: string, size: number, existing: { kind: string }[]): string | null {
  const allowed = FILE_MIME[kind];
  if (!allowed) return "Type de fichier inconnu";
  if (!allowed.includes(mime)) return kind === "pdf" ? "Seuls les PDF sont acceptés" : "Formats acceptés : PNG, JPG, WebP";
  if (size <= 0 || size > MAX_FILE_BYTES) return "Fichier trop volumineux (10 Mo maximum)";
  const n = existing.filter((f) => f.kind === kind).length;
  if (kind === "photo" && n >= MAX_PHOTOS) return `${MAX_PHOTOS} photos maximum`;
  if (kind === "pdf" && n >= MAX_PDFS) return `${MAX_PDFS} PDF maximum`;
  return null;
}

export function formatCommission(rate: number): string {
  const pct = Math.round(rate * 10000) / 100;
  return `${String(pct).replace(".", ",")} %`;
}

const eur = (n: number | null | undefined) =>
  n === null || n === undefined ? "" : `${n.toLocaleString("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €`;

export function frDateParis(d: Date): string {
  return new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", day: "2-digit", month: "2-digit", year: "numeric" }).format(d);
}

export async function distributorContractImage(
  readSetting: (key: string) => Promise<string | null>,
  readStoredImage: (path: string | null) => Promise<string>,
): Promise<string> {
  const stamp = (await readSetting("company_stamp_url"))?.trim();
  if (stamp) return stamp;
  return readStoredImage(await readSetting("distributor_signature_path"));
}

/** Variables Liquid du modèle PDFMonkey du contrat de distribution. */
export function buildContractPayload(opts: {
  reference: string;
  form: FormData;
  commissionRate: number;
  date: Date;
  distributorSignature: string;
  supplierSignature?: string;
  supplierSignedAt?: Date;
  /** Signataire réel après transmission (nom, fonction) : remplace le représentant saisi. */
  representative?: string;
}) {
  const f = opts.form;
  const loc = !!f.location_enabled;
  return {
    CONTRAT_REFERENCE: opts.reference,
    SOCIETE: f.legal_name ?? "",
    SIREN: f.siren ?? "",
    ADRESSE: authorPostalAddress(f),
    NOM_REPRESENTANT: opts.representative || [f.legal_rep_first_name, f.legal_rep_last_name].filter(Boolean).join(" "),
    NOM_JEU: f.game_name ?? "",
    COMMISSION: formatCommission(opts.commissionRate),
    LOCATION_ACTIVE: loc,
    LOCATION_DUREE: loc ? "30 jours renouvelables" : "",
    LOCATION_TARIF_HT: loc ? eur(f.location_price_ht as number) : "",
    LOCATION_TARIF_RETARD: loc ? eur(f.location_late_fee_month as number) : "",
    LOCATION_PRIX_REMPLACEMENT: loc ? eur(f.location_replacement_price as number) : "",
    DATE: frDateParis(opts.date),
    SIGNATURE_FOURNISSEUR: opts.supplierSignature ?? "",
    DATE_SIGNATURE_FOURNISSEUR: opts.supplierSignedAt ? frDateParis(opts.supplierSignedAt) : "",
    SIGNATURE_DISTRIBUTEUR: opts.distributorSignature,
  };
}

/** Code OTP : délai minimal entre deux envois et plafond par contrat. */
export function otpSendRefusal(sentCount: number, lastSentAt: string | null, now: number): string | null {
  if (sentCount >= OTP_MAX_SENDS) return "Nombre maximal de codes atteint. Contactez SuperTilt.";
  if (lastSentAt && now - new Date(lastSentAt).getTime() < OTP_MIN_INTERVAL_MS) return "Patientez une minute avant de demander un nouveau code.";
  return null;
}

export function otpCheckRefusal(rec: { otp_hash: string | null; otp_expires_at: string | null; otp_attempts: number }, now: number): string | null {
  if (!rec.otp_hash || !rec.otp_expires_at) return "Demandez d'abord un code de vérification.";
  if (rec.otp_attempts >= OTP_MAX_ATTEMPTS) return "Trop d'essais. Demandez un nouveau code.";
  if (new Date(rec.otp_expires_at).getTime() < now) return "Code expiré. Demandez un nouveau code.";
  return null;
}

/** Relances J+3 puis J+7 après l'envoi du contrat. */
export const REMINDER_STEPS = [3, 7];
export function reminderDue(reminderCount: number, emailSentAt: string | null, now: number): boolean {
  const step = REMINDER_STEPS[reminderCount];
  if (step === undefined || !emailSentAt) return false;
  return now - new Date(emailSentAt).getTime() >= step * 86_400_000;
}

// ── Entrées des actions staff « invite » / « send_invitation » (UI et MCP) ──
export type InviteInput = { email: string; first: string; last: string; gameName: string; rate: number };
export function parseInviteInput(body: Record<string, unknown>): InviteInput | { error: string } {
  const email = String(body.email || "").trim().toLowerCase();
  const first = String(body.first_name || "").trim().slice(0, 100);
  const last = String(body.last_name || "").trim().slice(0, 100);
  const gameName = String(body.game_name || "").trim().slice(0, 150);
  const rate = Number(body.commission_rate ?? 0.15);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !first || !last) return { error: "Email, prénom et nom requis" };
  if (!(rate >= 0 && rate <= 1)) return { error: "Commission invalide" };
  return { email, first, last, gameName, rate };
}

export function invitationLinkToken(link: string): string | null {
  const t = link.split("/proposer-mon-jeu/")[1];
  if (!t) return null;
  try { return decodeURIComponent(t); } catch { return null; }
}

export function sendInvitationContentError(subject: string, content: string): string | null {
  return !subject || !content.includes("{{invitation_button}}") ? "Objet et bouton d'invitation requis" : null;
}

/** Transmission de la signature à un tiers : nom, fonction et email requis. */
export type DelegateInput = { name: string; role: string; email: string };
export function parseDelegateInput(body: Record<string, unknown>, currentEmail: string): DelegateInput | { error: string } {
  const name = String(body.delegate_name ?? "").replace(/\s+/g, " ").trim();
  const role = String(body.delegate_role ?? "").replace(/\s+/g, " ").trim();
  const email = String(body.delegate_email ?? "").trim().toLowerCase();
  if (name.length < 2 || name.length > 150) return { error: "Nom du signataire requis" };
  if (role.length < 2 || role.length > 150) return { error: "Fonction du signataire requise" };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) return { error: "Email du signataire invalide" };
  if (email === currentEmail.trim().toLowerCase()) return { error: "Indiquez l'email d'une autre personne" };
  return { name, role, email };
}
export function delegateRepresentative(name: string, role: string | null | undefined): string {
  return role ? `${name}, ${role}` : name;
}

const foldName = (value: unknown) => String(value ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ").trim();

/** Prénom de salutation, y compris quand le nom complet a été saisi nom puis prénom. */
export function signerFirstName(fullName: unknown, form: FormData): string {
  const complete = String(fullName ?? "").replace(/\s+/g, " ").trim();
  const first = String(form.legal_rep_first_name ?? "").trim();
  const last = String(form.legal_rep_last_name ?? "").trim();
  const folded = foldName(complete);
  if (first && folded.includes(foldName(first)) && (!last || folded.includes(foldName(last)))) return first;
  return complete.split(" ")[0] || "";
}

/** daily_actions référence le compte de connexion, pas l'identifiant de la ligne profiles. */
export function productSheetUserId(target: { user_id?: string | null } | null | undefined, invitedBy: string | null | undefined): string | null {
  return target?.user_id || invitedBy || null;
}

/** Le signataire et l'auteur initial restent destinataires ; les adresses BCC générales ne sont jamais en destinataire direct. */
export function signedContractRecipients(input: { signerEmail: unknown; ownerEmail: unknown; originalRecipientEmail?: unknown; delegated: boolean; bcc: string[] }): { to: string[]; bcc: string[] } {
  const clean = (value: unknown) => String(value ?? "").trim();
  const unique = (values: unknown[]) => [...new Map(values.map(clean).filter(Boolean).map((email) => [email.toLowerCase(), email])).values()];
  const bcc = unique(input.bcc);
  const hidden = new Set(bcc.map((email) => email.toLowerCase()));
  const to = unique([input.signerEmail, input.ownerEmail, ...(input.delegated ? [input.originalRecipientEmail] : [])])
    .filter((email) => !hidden.has(email.toLowerCase()));
  return { to, bcc };
}

const PS_ESC = (v: unknown) => String(v ?? "").replace(/[&<>"]/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[ch]!));
const PS_SHORT = (v: unknown) => { const s = String(v ?? "").trim(); return s.length > 300 ? `${s.slice(0, 300)}…` : s; };
const PS_EUR = (v: unknown) => (typeof v === "number" ? `${v.toLocaleString("fr-FR")} € HT` : "");

/** Email interne « fiche produit à créer » : synthèse du formulaire auteur + lien vers la fiche complète (photos, fichiers). */
export function productSheetEmail(o: { gameName: string; contractRef: string; form: FormData; photoCount: number; fileCount: number; link: string }) {
  const f = o.form;
  const rows: [string, string][] = [
    ["Jeu", o.gameName],
    ["Auteur / éditeur", String(f.legal_name ?? "")],
    ["Contact", [f.legal_rep_first_name, f.legal_rep_last_name].filter(Boolean).join(" ") + (f.author_email ? ` (${f.author_email})` : "")],
    ["Accroche", String(f.pitch ?? "")],
    ["Vente", f.sale_enabled ? PS_EUR(f.price_ht) || "oui" : "non"],
    ["Location", f.location_enabled ? `${PS_EUR(f.location_price_ht) || "oui"} pour ${f.location_duration_days ?? 30} jours` : "non"],
    ["Poids", f.weight_g ? `${f.weight_g} g` : ""],
    ["Dimensions du colis", String(f.package_dimensions ?? "")],
    ["Frais de port", PS_EUR(f.shipping_fee)],
    ["Délai d'expédition", shippingDelayLabel(f)],
    ["Page du jeu", String(f.game_page_url ?? "")],
    ["Vidéo", String(f.video_url ?? "")],
    ["Photos et fichiers", `${o.photoCount} photo(s), ${o.fileCount} fichier(s) au total`],
    ...SHEET_EMAIL_FIELDS.map((k): [string, string] => [FIELD_LABELS[k] ?? k, PS_SHORT(formValueLabel(k, f))]),
    ["Fiche produit à compléter", productSheetMissing(f).join(", ")],
  ];
  const list = rows.filter(([, v]) => v.trim()).map(([k, v]) => `<li><strong>${PS_ESC(k)} :</strong> ${PS_ESC(v)}</li>`).join("");
  const subject = `Nouveau jeu signé : fiche produit à créer pour ${o.gameName}`;
  const html = `<p>Bonjour,</p><p>Le contrat <strong>${PS_ESC(o.contractRef)}</strong> vient d'être signé. Il faut créer la fiche produit de <strong>${PS_ESC(o.gameName)}</strong> sur le site SuperTilt.</p><ul>${list}</ul><p>La description longue, les crédits, les témoignages, les photos et tous les fichiers sont sur la fiche du jeu :</p><p><a href="${PS_ESC(o.link)}" style="display:inline-block;padding:10px 18px;background:#111;color:#fff;border-radius:6px;text-decoration:none">Voir la synthèse du jeu</a></p><p style="font-size:12px;color:#666">${PS_ESC(o.link)}</p>`;
  return { subject, html };
}

// ── Limites de texte : visibles par l'auteur, refusées (jamais coupées) par le serveur ──
export const FIELD_LABELS: Record<string, string> = {
  legal_name: "Raison sociale", postal_address: "Adresse postale", postal_code: "Code postal", city: "Ville",
  legal_rep_first_name: "Prénom du représentant légal", legal_rep_last_name: "Nom du représentant légal", siren: "SIREN", phone: "Téléphone",
  game_name: "Nom du jeu", pitch: "Pitch", game_page_url: "URL de la page du jeu", video_url: "URL de la vidéo",
  long_description: "Description longue", credits: "Mentions des auteurs et crédits", weight_g: "Poids", package_dimensions: "Dimensions du colis",
  shipping_fee: "Frais de port", shipping_delay: "Délai d'expédition", shipping_delay_days: "Délai d'expédition", testimonials: "Témoignages de joueurs", other_info: "Autres infos pour la fiche produit",
  players_min: "Nombre de joueurs minimum", players_max: "Nombre de joueurs maximum", duration_formats: "Durée et formats",
  audience_contexts: "Public et contextes d'usage", objectives: "Objectifs du jeu", box_contents: "Contenu exact de la boîte",
  facilitation_guide: "Guide d'animation fourni", languages: "Langues disponibles", facilitators_count: "Nombre d'animateur·rices nécessaires",
  usage_rights: "Droits d'utilisation", usage_rights_other: "Droits d'utilisation (précision)", facilitation_prerequisites: "Prérequis pour animer",
  variants: "Variantes du jeu", accessibility: "Accessibilité", publisher: "Éditeur", publication_year: "Année d'édition", isbn: "ISBN",
  material_format: "Format des cartes ou du matériel", space_equipment: "Place et matériel à prévoir", spare_parts: "Pièces de rechange",
};

/** Champs de la section « Fiche produit », dans l'ordre du formulaire (la précision des droits est lue avec les droits). */
export const SHEET_DETAIL_FIELDS = [
  "players_min", "players_max", "duration_formats", "audience_contexts", "objectives", "box_contents", "facilitation_guide", "languages",
  "facilitators_count", "usage_rights", "facilitation_prerequisites", "variants", "accessibility", "publisher", "publication_year", "isbn",
  "material_format", "space_equipment", "spare_parts",
] as const;
const SHEET_EMAIL_FIELDS: readonly string[] = SHEET_DETAIL_FIELDS;

/** Longueur maximale d'un champ texte, ou null pour un nombre, une case ou un champ inconnu. */
export function fieldMax(key: string): number | null {
  const def = FORM_FIELDS[key];
  return def?.max && !["number", "int", "bool"].includes(def.type) ? def.max : null;
}

/** Messages pour les textes qui dépassent leur limite (vide = tout tient). */
export function textLimitErrors(input: unknown): string[] {
  const src = (input && typeof input === "object" ? input : {}) as Record<string, unknown>;
  const errors: string[] = [];
  for (const key of Object.keys(FORM_FIELDS)) {
    const max = fieldMax(key);
    const raw = src[key];
    if (!max || raw === undefined || raw === null) continue;
    const length = String(raw).replace(CONTROL, "").trim().length;
    if (length > max) errors.push(`${FIELD_LABELS[key] ?? key} : ${length} caractères pour ${max} maximum. Raccourcis ce texte pour qu'il ne soit pas coupé.`);
  }
  return errors;
}

// ── Vraisemblance du poids (avertissement, jamais bloquant) ──
/** Longueur, largeur et hauteur en centimètres lues dans « 54 × 46 × 21 cm », sinon null. */
export function parsePackageDimensions(value: unknown): [number, number, number] | null {
  const text = String(value ?? "");
  const numbers = (text.replace(/,/g, ".").match(/\d+(?:\.\d+)?/g) ?? []).map(Number).filter((n) => n > 0);
  if (numbers.length < 3) return null;
  const scale = /mm/i.test(text) ? 0.1 : 1;
  return [numbers[0] * scale, numbers[1] * scale, numbers[2] * scale];
}

const MIN_WEIGHT_G = 100;
const MIN_G_PER_LITRE = 30;
const MAX_G_PER_LITRE = 1500;

export function weightWarning(weight: unknown, dimensions: unknown): string | null {
  if (weight === null || weight === undefined || weight === "") return null;
  const w = typeof weight === "number" ? weight : Number(String(weight).replace(",", ".").replace(/\s/g, ""));
  if (!Number.isFinite(w) || w <= 0) return null;
  const dims = parsePackageDimensions(dimensions);
  const box = dims ? `${dims.map((n) => String(Math.round(n * 10) / 10).replace(".", ",")).join(" × ")} cm` : "";
  if (w < MIN_WEIGHT_G) {
    return `${w} g, est-ce bien en grammes ?${box ? ` C'est très léger pour un colis de ${box}.` : ""} Pour ${w} kg, saisis ${Math.round(w * 1000)}.`;
  }
  if (!dims) return null;
  const litres = (dims[0] * dims[1] * dims[2]) / 1000;
  if (w < litres * MIN_G_PER_LITRE) return `${w} g pour un colis de ${box}, cela paraît très léger. Vérifie que le poids est bien en grammes (1 kg = 1000 g).`;
  if (w > litres * MAX_G_PER_LITRE) return `${w} g pour un colis de ${box}, cela paraît très lourd. Vérifie le poids et les dimensions.`;
  return null;
}

// ── Photos du formulaire reprises sur la fiche du jeu ──
/** Photos du jeu dans l'ordre de dépôt ; la couverture reste celle choisie hors formulaire, sinon la première photo. */
export function gamePhotoFields(photoPaths: string[], currentCover: string | null | undefined): { photo_paths: string[]; cover_url: string | null } {
  const photo_paths = [...new Set(photoPaths.filter(Boolean))];
  const keep = !!currentCover && (photo_paths.includes(currentCover) || !currentCover.startsWith("invitations/"));
  return { photo_paths, cover_url: keep ? currentCover! : photo_paths[0] ?? null };
}

// ── Parcours de signature envoyé par le navigateur ──
/** Accepte la liste d'événements ou l'objet `{ current: [...] }` d'une référence React ; tout le reste donne une liste vide. */
export function normalizeJourneyEvents(raw: unknown): { event: string; timestamp: string; details?: Record<string, unknown> }[] {
  const list = Array.isArray(raw) ? raw : Array.isArray((raw as { current?: unknown } | null)?.current) ? (raw as { current: unknown[] }).current : [];
  return list
    .filter((e): e is { event: string; timestamp: string } => !!e && typeof e === "object" && typeof (e as { event?: unknown }).event === "string")
    .slice(0, 500);
}

/** Contrat signé dont le PDF signé manque encore une heure après la signature. */
export const FINALIZATION_ALERT_MS = 60 * 60_000;
export function finalizationStuck(c: { status?: string | null; signed_at?: string | null; signed_pdf_url?: string | null }, now: number): boolean {
  return c.status === "signed" && !c.signed_pdf_url && !!c.signed_at && now - new Date(c.signed_at).getTime() > FINALIZATION_ALERT_MS;
}

// ── Fiche produit modifiable après signature (aucun champ contractuel) ──
export const PRODUCT_SHEET_FIELDS = [
  "pitch", "long_description", "video_url", "testimonials", "other_info", "weight_g", "package_dimensions", "shipping_fee", "shipping_delay_days",
  ...SHEET_DETAIL_FIELDS, "usage_rights_other",
] as const;
const SHEET_KEYS = new Set<string>(PRODUCT_SHEET_FIELDS);

/** Applique uniquement les champs de fiche produit ; société, SIREN, représentant, prix, commission et location restent intacts. */
export function mergeProductSheet(current: FormData, input: unknown): { data: FormData; changed: string[]; errors: string[]; incomplete: string[] } {
  const src = (input && typeof input === "object" ? input : {}) as Record<string, unknown>;
  const picked: Record<string, unknown> = {};
  for (const key of PRODUCT_SHEET_FIELDS) if (key in src) picked[key] = src[key];
  const errors = textLimitErrors(picked);
  const clean = sanitizeForm({ ...current, ...picked });
  const data: FormData = { ...current };
  const changed: string[] = [];
  for (const key of Object.keys(picked)) {
    const next = clean[key] ?? null;
    if (next !== (current[key] ?? null)) { data[key] = next; changed.push(key); }
  }
  if (String(picked.video_url ?? "").trim() && !clean.video_url) errors.push("URL de la vidéo : indique une adresse complète commençant par https://");
  errors.push(...REQUIRED.filter(([k]) => SHEET_KEYS.has(k) && (data[k] === null || data[k] === undefined || data[k] === "")).map(([, label]) => `${label} : ce champ ne peut pas être vide`));
  if (!shippingDelayLabel(data)) errors.push("Délai d'expédition : ce champ ne peut pas être vide");
  errors.push(...productSheetErrors(data));
  // Les nouveaux champs de fiche produit restent « à compléter » : une ancienne réponse doit pouvoir corriger son pitch.
  return { data, changed, errors, incomplete: productSheetMissing(data) };
}

/** Email interne : l'auteur a mis à jour sa fiche produit après signature. */
export function productSheetUpdatedEmail(o: { gameName: string; contractRef: string; form: FormData; changed: string[]; newPhotos: number; photoCount: number; link: string }) {
  const short = (v: unknown) => { const s = String(v ?? "").trim(); return s.length > 300 ? `${s.slice(0, 300)}…` : s || "(vide)"; };
  const items = o.changed.map((k) => `<li><strong>${PS_ESC(FIELD_LABELS[k] ?? k)} :</strong> ${PS_ESC(short(formValueLabel(k, o.form)))}</li>`);
  const incomplete = productSheetMissing(o.form);
  if (incomplete.length) items.push(`<li><strong>Fiche produit à compléter :</strong> ${PS_ESC(incomplete.join(", "))}</li>`);
  if (o.newPhotos > 0) items.push(`<li><strong>Photos :</strong> ${o.newPhotos} nouvelle(s), ${o.photoCount} au total</li>`);
  const subject = `Fiche produit mise à jour par l'auteur : ${o.gameName}`;
  const html = `<p>Bonjour,</p><p>L'auteur de <strong>${PS_ESC(o.gameName)}</strong> (contrat ${PS_ESC(o.contractRef)}) a mis à jour sa fiche produit. Le contrat et ses conditions ne changent pas.</p><ul>${items.join("")}</ul><p>La fiche produit du site est à mettre à jour à partir de la synthèse du jeu :</p><p><a href="${PS_ESC(o.link)}" style="display:inline-block;padding:10px 18px;background:#111;color:#fff;border-radius:6px;text-decoration:none">Voir la synthèse du jeu</a></p><p style="font-size:12px;color:#666">${PS_ESC(o.link)}</p>`;
  return { subject, html };
}
