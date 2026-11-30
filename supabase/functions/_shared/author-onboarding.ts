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

type FieldType = "text" | "longtext" | "email" | "url" | "number" | "int" | "bool";
export const FORM_FIELDS: Record<string, { type: FieldType; max?: number }> = {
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
  shipping_delay: { type: "text", max: 100 },
  location_enabled: { type: "bool" },
  sale_enabled: { type: "bool" },
  location_duration_days: { type: "int" },
  location_price_ht: { type: "number" },
  location_late_fee_month: { type: "number" },
  location_replacement_price: { type: "number" },
  testimonials: { type: "longtext", max: 5000 },
  other_info: { type: "longtext", max: 5000 },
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
    if (def.type === "number" || def.type === "int") {
      const n = typeof raw === "number" ? raw : Number(String(raw).replace(",", ".").replace(/\s/g, ""));
      out[key] = Number.isFinite(n) && n >= 0 && n < 1e7 ? (def.type === "int" ? Math.round(n) : Math.round(n * 100) / 100) : null;
      continue;
    }
    let s = String(raw).replace(CONTROL, "").trim().slice(0, def.max ?? 500);
    if (def.type !== "longtext") s = s.replace(/[\r\n]+/g, " ");
    if (def.type === "url" && !/^https?:\/\/[^\s<>"]+$/i.test(s)) { out[key] = null; continue; }
    if (def.type === "email" && !/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(s)) { out[key] = null; continue; }
    out[key] = (key === "siren" ? normalizeAuthorSiren(s) : s) || null;
  }
  if (out.location_enabled) out.location_duration_days = 30;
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
  ["shipping_delay", "Délai d'expédition"],
];
const REQUIRED_LOCATION: [string, string][] = [
  ["location_price_ht", "Tarif de location HT"],
  ["location_late_fee_month", "Pénalité de retard par mois"],
  ["location_replacement_price", "Prix de remplacement"],
];

/** Liste des libellés manquants pour la soumission (vide = soumissible). */
export function missingForSubmit(form: FormData, files: { kind: string }[]): string[] {
  const absent = (k: string) => form[k] === null || form[k] === undefined || form[k] === "";
  const missing = REQUIRED.filter(([k]) => absent(k)).map(([, l]) => l);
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
    ["Délai d'expédition", String(f.shipping_delay ?? "")],
    ["Page du jeu", String(f.game_page_url ?? "")],
    ["Vidéo", String(f.video_url ?? "")],
    ["Photos et fichiers", `${o.photoCount} photo(s), ${o.fileCount} fichier(s) au total`],
  ];
  const list = rows.filter(([, v]) => v.trim()).map(([k, v]) => `<li><strong>${PS_ESC(k)} :</strong> ${PS_ESC(v)}</li>`).join("");
  const subject = `Nouveau jeu signé : fiche produit à créer pour ${o.gameName}`;
  const html = `<p>Bonjour,</p><p>Le contrat <strong>${PS_ESC(o.contractRef)}</strong> vient d'être signé. Il faut créer la fiche produit de <strong>${PS_ESC(o.gameName)}</strong> sur le site SuperTilt.</p><ul>${list}</ul><p>La description longue, les crédits, les témoignages, les photos et tous les fichiers sont sur la fiche du jeu :</p><p><a href="${PS_ESC(o.link)}" style="display:inline-block;padding:10px 18px;background:#111;color:#fff;border-radius:6px;text-decoration:none">Voir la synthèse du jeu</a></p><p style="font-size:12px;color:#666">${PS_ESC(o.link)}</p>`;
  return { subject, html };
}
