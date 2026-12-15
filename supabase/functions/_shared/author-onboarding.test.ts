import { describe, it, expect } from "vitest";
import {
  sanitizeForm, missingForSubmit, fileKindAllowed, formatCommission, buildContractPayload,
  otpSendRefusal, otpCheckRefusal, reminderDue, authorPostalAddress, invitationGameTitle, invitationGameName, authorSirenError, distributorContractImage,
  signerFirstName, signedContractRecipients, productSheetUserId,
  FORM_FIELDS, fieldMax, textLimitErrors, weightWarning, parsePackageDimensions, gamePhotoFields, normalizeJourneyEvents,
  finalizationStuck, mergeProductSheet, PRODUCT_SHEET_FIELDS, productSheetUpdatedEmail, productSheetEmail as sheetEmail,
  productSheetMissing, productSheetErrors, shippingDelayLabel, shippingDelayDays, formValueLabel,
} from "./author-onboarding";

/** Réponse d'avant la section « Fiche produit » : aucun des nouveaux champs, délai en texte libre. */
const legacyInput = {
  legal_name: "Lean SAS", postal_address: "1 rue X", postal_code: "75001", city: "Paris", siren: "540035854", legal_rep_first_name: "Édouard", legal_rep_last_name: "Vuillemin",
  phone: "0600000000", game_name: "Lean TPS", author_email: "e@x.fr", pitch: "p", price_ht: "1 200",
  long_description: "d", credits: "c", weight_g: 4000, package_dimensions: "50x40x20", shipping_fee: 25, shipping_delay: "3 jours",
  game_page_url: "https://x.fr",
};
const sheet = {
  players_min: 4, players_max: 12, duration_formats: "Demi-journée", audience_contexts: "Managers ; formation", objectives: "Vivre le flux tiré",
  box_contents: "36 cartes, 20 cubes, 1 guide d'animation", facilitation_guide: "yes", languages: "Français", facilitators_count: 0, usage_rights: "internal",
  shipping_delay_days: 3,
};
const complete = () => sanitizeForm({ ...legacyInput, ...sheet });
const files = [{ kind: "logo" }, { kind: "photo" }];

describe("author onboarding", () => {
  it("uses the general company stamp as the distributor image even when a separate signature exists", async () => {
    const stamp = "https://example.org/company-stamp.png";
    const image = await distributorContractImage(async (key) => key === "company_stamp_url" ? stamp : "settings/old-signature.png", async () => "old-signature");
    const payload = buildContractPayload({ reference: "TEST", form: complete(), commissionRate: 0.15, date: new Date(), distributorSignature: image });
    expect(payload.SIGNATURE_DISTRIBUTEUR).toBe(stamp);
  });
  it("keeps the stored signature fallback when the company stamp is absent", async () => {
    const image = await distributorContractImage(async (key) => key === "company_stamp_url" ? null : "settings/signature.png", async (path) => path === "settings/signature.png" ? "data:image/png;base64,c2ln" : "");
    expect(image).toBe("data:image/png;base64,c2ln");
  });
  it("drops unknown fields and unsafe urls", () => {
    const f = sanitizeForm({ evil: "x", video_url: "javascript:alert(1)", price_ht: "1 200,5" });
    expect("evil" in f).toBe(false);
    expect(f.video_url).toBeNull();
    expect(f.price_ht).toBe(1200.5);
  });
  it("complete form is submittable", () => {
    expect(missingForSubmit(complete(), files)).toEqual([]);
  });
  it("location requires its four values when checked", () => {
    const f = { ...complete(), location_enabled: true };
    expect(missingForSubmit(f, files)).toHaveLength(3);
  });
  it.each([null, "", "   "])("allows an optional empty SIREN: %s", (siren) => {
    expect(missingForSubmit(sanitizeForm({ ...complete(), siren }), files)).toEqual([]);
  });
  it("rejects the reported invalid Luhn key", () => {
    expect(authorSirenError("123456689")).toContain("clé de contrôle incorrecte");
    expect(missingForSubmit({ ...complete(), siren: "123456689" }, files)).toHaveLength(1);
  });
  it.each(["54003585", "5400358540", "54003585A", "540-035-854"])("rejects malformed SIREN %s", (siren) => {
    expect(authorSirenError(siren)).toContain("exactement 9 chiffres");
  });
  it("accepts a valid Luhn key and removes spaces", () => {
    const f = sanitizeForm({ ...complete(), siren: " 540 035\u00a0854 " });
    expect(f.siren).toBe("540035854");
    expect(authorSirenError(f.siren)).toBeNull();
    expect(missingForSubmit(f, files)).toEqual([]);
  });
  it.each(["55 chemin du Moulin du Got, 69340 Francheville", "55 chemin du Moulin du Got\n69340 FRANCHEVILLE", "55 chemin du Moulin du Got, 69340", "55 chemin du Moulin du Got"])("deduplicates contract address from %s", (postal_address) => {
    const f = { ...complete(), postal_address, postal_code: "69340", city: "Francheville" };
    expect(buildContractPayload({ reference: "DIST-2026-002", form: f, commissionRate: 0.15, date: new Date(), distributorSignature: "" }).ADRESSE).toBe("55 chemin du Moulin du Got\n69340 Francheville");
  });
  it("preserves street names containing a city or postcode", () => {
    expect(authorPostalAddress({ postal_address: "1 rue de Paris", postal_code: "75001", city: "Paris" })).toBe("1 rue de Paris\n75001 Paris");
  });
  it("requires separate postal code and city and keeps them in the contract address", () => {
    expect(missingForSubmit({ ...complete(), postal_code: null, city: null }, files)).toEqual(["Code postal", "Ville"]);
    expect(authorPostalAddress(complete())).toBe("1 rue X\n75001 Paris");
  });
  it("uses 30 renewable days for rentals even if a different duration is submitted", () => {
    const f = sanitizeForm({ ...complete(), location_enabled: true, location_duration_days: 90 });
    expect(f.location_duration_days).toBe(30);
    expect(buildContractPayload({ reference: "TEST", form: f, commissionRate: 0.15, date: new Date(), distributorSignature: "" }).LOCATION_DUREE).toBe("30 jours renouvelables");
  });
  it("rental-only does not require a selling price", () => {
    const f = sanitizeForm({ ...complete(), sale_enabled: false, price_ht: null, location_enabled: true,
      location_price_ht: 100, location_late_fee_month: 20, location_replacement_price: 1200 });
    expect(missingForSubmit(f, files)).toEqual([]);
  });
  it("requires a price only when selling and at least one distribution mode", () => {
    expect(missingForSubmit({ ...complete(), price_ht: null }, files)).toContain("Prix de vente HT");
    expect(missingForSubmit({ ...complete(), sale_enabled: false, location_enabled: false }, files)).toContain("Vente ou location");
  });
  it("accepts an unnamed invitation without putting its internal title in the email", () => {
    const title = invitationGameTitle("", "Édouard", "Vuillemin");
    expect(title).toBe("Jeu à renseigner — Édouard Vuillemin");
    expect(invitationGameName(title)).toBe("");
    expect(invitationGameName(invitationGameTitle("Lean TPS", "Édouard", "Vuillemin"))).toBe("Lean TPS");
  });
  it("requires page url or pdf", () => {
    const f = { ...complete(), game_page_url: null };
    expect(missingForSubmit(f, files)).toContain("URL de la page du jeu ou PDF");
    expect(missingForSubmit(f, [...files, { kind: "pdf" }])).toEqual([]);
  });
  it("rejects bad file types and over 10 MB", () => {
    expect(fileKindAllowed("photo", "image/svg+xml", 10, [])).not.toBeNull();
    expect(fileKindAllowed("pdf", "application/pdf", 11 * 1024 * 1024, [])).not.toBeNull();
    expect(fileKindAllowed("photo", "image/png", 1000, [])).toBeNull();
  });
  it("formats 15 % commission", () => {
    expect(formatCommission(0.15)).toBe("15 %");
    expect(formatCommission(0.125)).toBe("12,5 %");
  });
  it("location variables empty when not offered", () => {
    const p = buildContractPayload({ reference: "DIST-2026-001", form: complete(), commissionRate: 0.15, date: new Date(), distributorSignature: "" });
    expect(p.LOCATION_ACTIVE).toBe(false);
    expect(p.LOCATION_TARIF_HT).toBe("");
    expect(p.NOM_REPRESENTANT).toBe("Édouard Vuillemin");
  });
  it("OTP: one minute between sends, 5 attempts, 10 min", () => {
    const now = Date.now();
    expect(otpSendRefusal(1, new Date(now - 30_000).toISOString(), now)).not.toBeNull();
    expect(otpSendRefusal(1, new Date(now - 61_000).toISOString(), now)).toBeNull();
    expect(otpCheckRefusal({ otp_hash: "h", otp_expires_at: new Date(now + 1000).toISOString(), otp_attempts: 5 }, now)).not.toBeNull();
    expect(otpCheckRefusal({ otp_hash: "h", otp_expires_at: new Date(now - 1).toISOString(), otp_attempts: 0 }, now)).not.toBeNull();
  });
  it("reminders at J+3 then J+7", () => {
    const now = Date.now(); const d = (n: number) => new Date(now - n * 86_400_000).toISOString();
    expect(reminderDue(0, d(2), now)).toBe(false);
    expect(reminderDue(0, d(3), now)).toBe(true);
    expect(reminderDue(1, d(6), now)).toBe(false);
    expect(reminderDue(1, d(7), now)).toBe(true);
    expect(reminderDue(2, d(30), now)).toBe(false);
  });
});

import { parseInviteInput, invitationLinkToken, sendInvitationContentError } from "./author-onboarding.ts";

describe("entrées invite_game_author / send_author_invitation", () => {
  it("normalise l'email et applique 15 % par défaut", () => {
    expect(parseInviteInput({ email: " Ed@Ex.FR ", first_name: "Édouard", last_name: "Vuillemin" }))
      .toEqual({ email: "ed@ex.fr", first: "Édouard", last: "Vuillemin", gameName: "", rate: 0.15 });
  });
  it("refuse email invalide, nom manquant et commission hors 0-1", () => {
    expect(parseInviteInput({ email: "x", first_name: "a", last_name: "b" })).toEqual({ error: "Email, prénom et nom requis" });
    expect(parseInviteInput({ email: "a@b.fr", first_name: "a" })).toEqual({ error: "Email, prénom et nom requis" });
    expect(parseInviteInput({ email: "a@b.fr", first_name: "a", last_name: "b", commission_rate: 1.5 })).toEqual({ error: "Commission invalide" });
    expect(parseInviteInput({ email: "a@b.fr", first_name: "a", last_name: "b", commission_rate: -0.1 })).toEqual({ error: "Commission invalide" });
  });
  it("extrait le jeton du lien et exige le bouton d'invitation", () => {
    expect(invitationLinkToken("https://academy.supertilt.fr/proposer-mon-jeu/ab%2Dc")).toBe("ab-c");
    expect(invitationLinkToken("https://academy.supertilt.fr/autre")).toBeNull();
    expect(sendInvitationContentError("Objet", "Bonjour")).toBe("Objet et bouton d'invitation requis");
    expect(sendInvitationContentError("Objet", "Clique {{invitation_button}}")).toBeNull();
  });
});

import { parseDelegateInput, delegateRepresentative, buildContractPayload as buildPayload } from "./author-onboarding.ts";
describe("transmission de signature", () => {
  it("exige nom, fonction et email d'une autre personne", () => {
    expect(parseDelegateInput({ delegate_name: "Céline Stauder", delegate_role: "Gérante", delegate_email: "Celine@Goood.com " }, "gregory.alexandre@goood.com"))
      .toEqual({ name: "Céline Stauder", role: "Gérante", email: "celine@goood.com" });
    expect(parseDelegateInput({ delegate_name: "C", delegate_role: "Gérante", delegate_email: "a@b.fr" }, "x@y.fr")).toHaveProperty("error");
    expect(parseDelegateInput({ delegate_name: "Céline", delegate_role: "", delegate_email: "a@b.fr" }, "x@y.fr")).toHaveProperty("error");
    expect(parseDelegateInput({ delegate_name: "Céline", delegate_role: "Gérante", delegate_email: "pas-un-email" }, "x@y.fr")).toHaveProperty("error");
    expect(parseDelegateInput({ delegate_name: "Céline", delegate_role: "Gérante", delegate_email: "X@y.fr" }, "x@y.fr")).toHaveProperty("error");
  });
  it("le signataire réel remplace le représentant saisi dans le contrat", () => {
    const p = buildPayload({ reference: "DIST-2026-003", form: { legal_rep_first_name: "Grégory", legal_rep_last_name: "Alexandre" }, commissionRate: 0.15, date: new Date(), distributorSignature: "", representative: delegateRepresentative("Céline Stauder", "Représentante légale") });
    expect(p.NOM_REPRESENTANT).toBe("Céline Stauder, Représentante légale");
    expect(buildPayload({ reference: "R", form: { legal_rep_first_name: "Grégory", legal_rep_last_name: "Alexandre" }, commissionRate: 0.15, date: new Date(), distributorSignature: "" }).NOM_REPRESENTANT).toBe("Grégory Alexandre");
  });
});

describe("copie du contrat signé et tâche fiche produit", () => {
  it("salue Céline par son prénom même si le nom complet est saisi nom puis prénom", () => {
    expect(signerFirstName("Stauder Céline", { legal_rep_first_name: "Céline", legal_rep_last_name: "Stauder" })).toBe("Céline");
    expect(signerFirstName("Céline Stauder", { legal_rep_first_name: "Céline", legal_rep_last_name: "Stauder" })).toBe("Céline");
  });
  it("utilise le premier prénom saisi pour un tiers différent du représentant initial", () => {
    expect(signerFirstName("Marie Dupont", { legal_rep_first_name: "Céline", legal_rep_last_name: "Stauder" })).toBe("Marie");
  });
  it("met Romain et NoCRM en copie cachée, jamais en destinataire direct", () => {
    expect(signedContractRecipients({
      signerEmail: "c.stauder@goood.com",
      ownerEmail: "romain@supertilt.fr",
      originalRecipientEmail: "gregory.alexandre@goood.com",
      delegated: true,
      bcc: ["romain@supertilt.fr", "supertilt@bcc.nocrm.io"],
    })).toEqual({
      to: ["c.stauder@goood.com", "gregory.alexandre@goood.com"],
      bcc: ["romain@supertilt.fr", "supertilt@bcc.nocrm.io"],
    });
  });
  it("affecte la fiche produit au compte de connexion et conserve le repli sur le créateur", () => {
    expect(productSheetUserId({ user_id: "c894a7ec-4680-4a9e-bed7-4aad7af12909" }, "81d0328b-7651-4deb-95c0-c7ac81eb952e")).toBe("c894a7ec-4680-4a9e-bed7-4aad7af12909");
    expect(productSheetUserId(null, "81d0328b-7651-4deb-95c0-c7ac81eb952e")).toBe("81d0328b-7651-4deb-95c0-c7ac81eb952e");
  });
});

import { productSheetEmail } from "./author-onboarding";
describe("productSheetEmail", () => {
  it("résume le formulaire, échappe et pointe vers la fiche", () => {
    const r = productSheetEmail({ gameName: "Jeu <b>", contractRef: "DIST-1", form: { legal_name: "Greg SAS", sale_enabled: true, price_ht: 40, location_enabled: false, weight_g: null }, photoCount: 3, fileCount: 5, link: "https://x/dropshipping/auteurs/1" });
    expect(r.subject).toContain("Jeu <b>");
    expect(r.html).toContain("Jeu &lt;b&gt;");
    expect(r.html).toContain("Greg SAS");
    expect(r.html).toContain("Location :</strong> non");
    expect(r.html).not.toContain("Poids");
    expect(r.html).toContain("3 photo(s)");
    expect(r.html).toContain('href="https://x/dropshipping/auteurs/1"');
  });
});

describe("limites de texte du formulaire auteur", () => {
  it("annonce la limite de chaque champ long, dont 1000 caractères pour le pitch", () => {
    expect(fieldMax("pitch")).toBe(1000);
    for (const key of ["pitch", "long_description", "credits", "testimonials", "other_info"]) expect(fieldMax(key)).toBe(FORM_FIELDS[key].max);
    expect(fieldMax("weight_g")).toBeNull();
    expect(fieldMax("inconnu")).toBeNull();
  });
  it("accepte un pitch de 1000 caractères exactement", () => {
    expect(textLimitErrors({ pitch: "a".repeat(1000) })).toEqual([]);
    expect(sanitizeForm({ pitch: "a".repeat(1000) }).pitch).toHaveLength(1000);
  });
  it("refuse un pitch trop long avec son décompte au lieu de le couper", () => {
    const errors = textLimitErrors({ pitch: "a".repeat(1042) });
    expect(errors).toHaveLength(1);
    expect(errors[0]).toContain("Pitch");
    expect(errors[0]).toContain("1042 caractères pour 1000 maximum");
  });
  it("signale chaque champ long qui dépasse", () => {
    const errors = textLimitErrors({ long_description: "d".repeat(10001), credits: "c".repeat(2001), testimonials: "t".repeat(5001), other_info: "o".repeat(5001), pitch: "court" });
    expect(errors).toHaveLength(4);
  });
  it("ne compte pas les espaces de début et de fin", () => {
    expect(textLimitErrors({ pitch: `  ${"a".repeat(1000)}\n\n` })).toEqual([]);
  });
});

describe("photos reprises sur la fiche du jeu", () => {
  const photos = ["invitations/i/photo-1.png", "invitations/i/photo-2.jpg", "invitations/i/photo-3.jpg"];
  it("rattache toutes les photos et prend la première comme couverture", () => {
    expect(gamePhotoFields(photos, null)).toEqual({ photo_paths: photos, cover_url: photos[0] });
  });
  it("garde une couverture qui fait encore partie des photos", () => {
    expect(gamePhotoFields(photos, photos[2]).cover_url).toBe(photos[2]);
  });
  it("remplace la couverture quand sa photo a été supprimée", () => {
    expect(gamePhotoFields(photos.slice(1), photos[0]).cover_url).toBe(photos[1]);
  });
  it("ne remplace jamais une couverture choisie hors formulaire", () => {
    expect(gamePhotoFields(photos, "https://supertilt.fr/couverture.jpg").cover_url).toBe("https://supertilt.fr/couverture.jpg");
  });
  it("sans photo, le jeu n'a ni photo ni couverture", () => {
    expect(gamePhotoFields([], null)).toEqual({ photo_paths: [], cover_url: null });
    expect(gamePhotoFields([], photos[0]).cover_url).toBeNull();
  });
  it("ignore les doublons", () => {
    expect(gamePhotoFields([photos[0], photos[0], photos[1]], null).photo_paths).toEqual(photos.slice(0, 2));
  });
});

describe("vraisemblance du poids", () => {
  it("lit les dimensions quel que soit le séparateur", () => {
    expect(parsePackageDimensions("54X46X21")).toEqual([54, 46, 21]);
    expect(parsePackageDimensions("50 × 40 × 20 cm")).toEqual([50, 40, 20]);
    expect(parsePackageDimensions("30,5 x 22 x 8")).toEqual([30.5, 22, 8]);
    expect(parsePackageDimensions("300 x 200 x 80 mm")).toEqual([30, 20, 8]);
    expect(parsePackageDimensions("grand carton")).toBeNull();
  });
  it("avertit pour 13 g dans un colis de 54 × 46 × 21 cm", () => {
    const warning = weightWarning(13, "54X46X21");
    expect(warning).toContain("13 g, est-ce bien en grammes ?");
    expect(warning).toContain("54 × 46 × 21 cm");
    expect(warning).toContain("13000");
  });
  it("avertit sous 100 g même sans dimensions", () => {
    expect(weightWarning(99, null)).toContain("99 g, est-ce bien en grammes ?");
    expect(weightWarning("13", "")).toContain("13 g");
    expect(weightWarning(100, null)).toBeNull();
  });
  it("avertit quand le poids est trop léger pour les dimensions", () => {
    expect(weightWarning(500, "54 x 46 x 21")).toContain("très léger");
  });
  it("avertit quand le poids est trop lourd pour les dimensions", () => {
    expect(weightWarning(20000, "10 x 10 x 5")).toContain("très lourd");
  });
  it("laisse passer un poids cohérent ou absent", () => {
    expect(weightWarning(13000, "54X46X21")).toBeNull();
    expect(weightWarning(4000, "50x40x20")).toBeNull();
    expect(weightWarning(800, "30 x 30 x 8")).toBeNull();
    expect(weightWarning(null, "54X46X21")).toBeNull();
    expect(weightWarning("", "54X46X21")).toBeNull();
  });
  it("ne bloque jamais la soumission", () => {
    expect(missingForSubmit({ ...complete(), weight_g: 13, package_dimensions: "54X46X21" }, files)).toEqual([]);
  });
});

describe("finalisation du contrat signé", () => {
  const event = { event: "page_loaded", timestamp: "2026-12-12T11:21:00Z" };
  it("accepte la liste d'événements comme la référence React envoyée par erreur", () => {
    expect(normalizeJourneyEvents([event])).toEqual([event]);
    expect(normalizeJourneyEvents({ current: [event] })).toEqual([event]);
  });
  it("ne plante jamais sur un parcours absent ou invalide", () => {
    for (const raw of [undefined, null, {}, "x", 3, { current: "x" }]) expect(normalizeJourneyEvents(raw)).toEqual([]);
    expect(normalizeJourneyEvents([event, null, "x", { timestamp: "t" }])).toEqual([event]);
  });
  it("alerte après une heure sans PDF signé, pas avant", () => {
    const signedAt = "2026-12-12T11:28:05Z";
    const at = (minutes: number) => new Date(signedAt).getTime() + minutes * 60_000;
    expect(finalizationStuck({ status: "signed", signed_at: signedAt, signed_pdf_url: null }, at(59))).toBe(false);
    expect(finalizationStuck({ status: "signed", signed_at: signedAt, signed_pdf_url: null }, at(61))).toBe(true);
    expect(finalizationStuck({ status: "signed", signed_at: signedAt, signed_pdf_url: "contracts/x-signe.pdf" }, at(600))).toBe(false);
    expect(finalizationStuck({ status: "pending", signed_at: null, signed_pdf_url: null }, at(600))).toBe(false);
  });
});

describe("fiche produit modifiable après signature", () => {
  const signed = () => ({ ...complete(), location_enabled: true, location_price_ht: 300, pitch: "Les dema" });
  it("met à jour les champs de fiche produit", () => {
    const r = mergeProductSheet(signed(), { pitch: "Les demandes clients au cœur du jeu.", weight_g: "13000", testimonials: "Top !" });
    expect(r.errors).toEqual([]);
    expect(r.changed.sort()).toEqual(["pitch", "testimonials", "weight_g"]);
    expect(r.data.pitch).toBe("Les demandes clients au cœur du jeu.");
    expect(r.data.weight_g).toBe(13000);
  });
  it("ne touche jamais aux champs contractuels, même s'ils sont envoyés", () => {
    const before = signed();
    const r = mergeProductSheet(before, {
      pitch: "Nouveau", legal_name: "Autre SAS", siren: "123456782", legal_rep_first_name: "X", legal_rep_last_name: "Y",
      price_ht: 1, location_enabled: false, location_price_ht: 1, sale_enabled: false, game_name: "Autre jeu", author_email: "pirate@x.fr",
    });
    expect(r.changed).toEqual(["pitch"]);
    for (const key of Object.keys(before)) if (key !== "pitch") expect(r.data[key]).toEqual(before[key]);
    for (const key of ["legal_name", "siren", "legal_rep_first_name", "legal_rep_last_name", "price_ht", "location_enabled", "location_price_ht", "game_name"]) {
      expect((PRODUCT_SHEET_FIELDS as readonly string[]).includes(key)).toBe(false);
    }
  });
  it("ne signale aucun changement quand rien ne change", () => {
    const before = signed();
    expect(mergeProductSheet(before, { pitch: before.pitch, weight_g: before.weight_g }).changed).toEqual([]);
  });
  it("refuse un texte trop long, un champ obligatoire vidé ou une vidéo invalide", () => {
    expect(mergeProductSheet(signed(), { pitch: "a".repeat(1001) }).errors[0]).toContain("1001 caractères pour 1000 maximum");
    expect(mergeProductSheet(signed(), { pitch: "" }).errors[0]).toContain("Pitch");
    expect(mergeProductSheet(signed(), { video_url: "pas une adresse" }).errors[0]).toContain("URL de la vidéo");
    expect(mergeProductSheet(signed(), { video_url: "" }).errors).toEqual([]);
  });
  it("résume les changements pour SuperTilt sans laisser passer de HTML", () => {
    const r = mergeProductSheet(signed(), { pitch: "<b>Nouveau</b> pitch" });
    const mail = productSheetUpdatedEmail({ gameName: "Objectif Lean", contractRef: "DIST-2026-004", form: r.data, changed: r.changed, newPhotos: 2, photoCount: 8, link: "https://x/dropshipping/auteurs/1" });
    expect(mail.subject).toBe("Fiche produit mise à jour par l'auteur : Objectif Lean");
    expect(mail.html).toContain("&lt;b&gt;Nouveau&lt;/b&gt; pitch");
    expect(mail.html).toContain("2 nouvelle(s), 8 au total");
    expect(mail.html).toContain("DIST-2026-004");
  });
});

describe("section « Fiche produit » du formulaire auteur", () => {
  it("accepte une fiche complète, 0 animateur compris", () => {
    expect(missingForSubmit(complete(), files)).toEqual([]);
    expect(complete().facilitators_count).toBe(0);
  });
  it("refuse un minimum de joueurs supérieur au maximum", () => {
    const f = sanitizeForm({ ...legacyInput, ...sheet, players_min: 8, players_max: 4 });
    expect(missingForSubmit(f, files)).toEqual(["Nombre de joueurs : le maximum (4) doit être supérieur ou égal au minimum (8)."]);
    expect(productSheetErrors({ players_min: "4", players_max: "4" })).toEqual([]);
    expect(productSheetErrors({ players_min: "10", players_max: "9" })).toHaveLength(1);
  });
  it("liste chaque champ obligatoire manquant à la soumission", () => {
    expect(missingForSubmit(sanitizeForm(legacyInput), files)).toEqual([
      "Délai d'expédition (nombre de jours ouvrés)",
      "Nombre de joueurs minimum", "Nombre de joueurs maximum", "Durée et formats", "Public et contextes d'usage", "Objectifs du jeu",
      "Contenu exact de la boîte", "Guide d'animation fourni (oui ou non)", "Langues disponibles", "Nombre d'animateur·rices nécessaires", "Droits d'utilisation",
    ]);
  });
  it("n'invente aucune valeur par défaut pour le guide d'animation et refuse 0 joueur", () => {
    const f = sanitizeForm({ ...legacyInput, ...sheet, facilitation_guide: undefined, players_min: 0 });
    expect(f.facilitation_guide).toBeNull();
    expect(missingForSubmit(f, files)).toEqual(["Nombre de joueurs minimum", "Guide d'animation fourni (oui ou non)"]);
    expect(sanitizeForm({ facilitation_guide: "peut-être", usage_rights: "tout" })).toMatchObject({ facilitation_guide: null, usage_rights: null });
  });
  it("refuse « Autre » sans précision et l'accepte avec", () => {
    const other = sanitizeForm({ ...legacyInput, ...sheet, usage_rights: "other" });
    expect(missingForSubmit(other, files)).toEqual(["Droits d'utilisation : précise le cas « Autre »."]);
    const detailed = sanitizeForm({ ...legacyInput, ...sheet, usage_rights: "other", usage_rights_other: "Usage en école uniquement" });
    expect(missingForSubmit(detailed, files)).toEqual([]);
    expect(formValueLabel("usage_rights", detailed)).toBe("Autre : Usage en école uniquement");
    expect(formValueLabel("usage_rights", complete())).toBe("Usage interne uniquement");
    expect(formValueLabel("facilitation_guide", complete())).toBe("Oui");
  });
  it("refuse un texte trop long au lieu de le couper", () => {
    expect(textLimitErrors({ box_contents: "a".repeat(3001) })[0]).toContain("Contenu exact de la boîte : 3001 caractères pour 3000 maximum");
    expect(mergeProductSheet(complete(), { objectives: "o".repeat(2001) }).errors[0]).toContain("Objectifs du jeu");
  });
});

describe("délai d'expédition en jours ouvrés", () => {
  it("affiche « 6 » et un nombre saisi en jours ouvrés", () => {
    expect(shippingDelayLabel({ shipping_delay: "6" })).toBe("6 jours ouvrés");
    expect(shippingDelayLabel({ shipping_delay_days: 1 })).toBe("1 jour ouvré");
    expect(shippingDelayLabel({ shipping_delay_days: "8", shipping_delay: "6" })).toBe("8 jours ouvrés");
    expect(formValueLabel("shipping_delay", { shipping_delay: "6" })).toBe("6 jours ouvrés");
  });
  it("garde lisible un ancien texte, sans le réécrire ni l'effacer", () => {
    expect(shippingDelayLabel({ shipping_delay: "3 jours ouvrés" })).toBe("3 jours ouvrés");
    expect(shippingDelayLabel({ shipping_delay: "Sous 2 semaines" })).toBe("Sous 2 semaines");
    expect(shippingDelayDays({ shipping_delay: "Sous 2 semaines" })).toBeNull();
    expect(shippingDelayDays({ shipping_delay: "3 jours" })).toBeNull();
    const saved = sanitizeForm({ ...legacyInput, shipping_delay: "Sous 2 semaines", shipping_delay_days: "5" });
    expect(saved.shipping_delay).toBe("Sous 2 semaines");
    expect(shippingDelayLabel(saved)).toBe("5 jours ouvrés");
    const r = mergeProductSheet(sanitizeForm({ ...legacyInput, shipping_delay: "6" }), { shipping_delay_days: "8" });
    expect(r.data.shipping_delay).toBe("6");
    expect(shippingDelayLabel(r.data)).toBe("8 jours ouvrés");
  });
  it("reprend « 6 » comme 6 jours ouvrés à l'enregistrement d'un brouillon", () => {
    expect(sanitizeForm({ shipping_delay: "6" }).shipping_delay_days).toBe(6);
    expect(sanitizeForm({ shipping_delay: "Sous 2 semaines" }).shipping_delay_days).toBeNull();
  });
});

describe("ancienne réponse sans les champs de fiche produit", () => {
  // Objectif Lean : réponse signée avant la section « Fiche produit », délai saisi « 6 ».
  const old = () => ({ ...sanitizeForm({ ...legacyInput, shipping_delay: "6" }), shipping_delay_days: undefined }) as ReturnType<typeof sanitizeForm>;
  it("se lit sans planter : champs vides, délai lisible", () => {
    const f = old();
    for (const key of ["players_min", "usage_rights", "facilitation_guide", "box_contents"]) expect(formValueLabel(key, f)).toBe("");
    expect(formValueLabel("shipping_delay", f)).toBe("6 jours ouvrés");
    expect(productSheetMissing(f)).toHaveLength(10);
  });
  it("enregistre une correction du pitch après signature, champs neufs signalés « à compléter » sans bloquer", () => {
    const r = mergeProductSheet(old(), { pitch: "Un pitch corrigé." });
    expect(r.errors).toEqual([]);
    expect(r.changed).toEqual(["pitch"]);
    expect(r.incomplete).toContain("Nombre de joueurs minimum");
    expect(r.incomplete).toHaveLength(10);
    expect(r.data.shipping_delay).toBe("6");
  });
  it("complète la fiche produit après signature et refuse une incohérence", () => {
    const r = mergeProductSheet(old(), { ...sheet, shipping_delay_days: undefined });
    expect(r.errors).toEqual([]);
    expect(r.incomplete).toEqual([]);
    expect(r.changed).toContain("players_max");
    expect(mergeProductSheet(old(), { players_min: 9, players_max: 3 }).errors[0]).toContain("Nombre de joueurs");
    expect(mergeProductSheet(old(), { usage_rights: "other" }).errors[0]).toContain("« Autre »");
  });
  it("garde les nouveaux champs hors du contrat", () => {
    const payload = JSON.stringify(buildContractPayload({ reference: "T", form: complete(), commissionRate: 0.15, date: new Date(), distributorSignature: "s" }));
    for (const text of ["36 cartes", "Vivre le flux tiré", "Demi-journée"]) expect(payload).not.toContain(text);
  });
  it("résume la fiche produit dans les emails internes, anciens dossiers compris", () => {
    const created = sheetEmail({ gameName: "Lean TPS", contractRef: "DIST-1", form: complete(), photoCount: 1, fileCount: 2, link: "https://x/1" });
    expect(created.html).toContain("Contenu exact de la boîte :</strong> 36 cartes, 20 cubes, 1 guide d&#39;animation".replace("&#39;", "'"));
    expect(created.html).toContain("Droits d'utilisation :</strong> Usage interne uniquement");
    expect(created.html).toContain("Délai d'expédition :</strong> 3 jours ouvrés");
    expect(created.html).not.toContain("Fiche produit à compléter");
    const legacyMail = sheetEmail({ gameName: "Objectif Lean", contractRef: "DIST-4", form: old(), photoCount: 1, fileCount: 2, link: "https://x/1" });
    expect(legacyMail.html).toContain("Délai d'expédition :</strong> 6 jours ouvrés");
    expect(legacyMail.html).toContain("Fiche produit à compléter :</strong> Nombre de joueurs minimum");
    const r = mergeProductSheet(old(), { usage_rights: "internal_clients", shipping_delay_days: 4 });
    const updated = productSheetUpdatedEmail({ gameName: "Objectif Lean", contractRef: "DIST-4", form: r.data, changed: r.changed, newPhotos: 0, photoCount: 3, link: "https://x/1" });
    expect(updated.html).toContain("Droits d'utilisation :</strong> Usage interne et chez ses propres clients");
    expect(updated.html).toContain("Délai d'expédition :</strong> 4 jours ouvrés");
    expect(updated.html).toContain("Fiche produit à compléter");
  });
});
