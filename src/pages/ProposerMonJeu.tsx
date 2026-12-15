import { useCallback, useEffect, useRef, useState } from "react";
import { useParams } from "react-router-dom";
import { CheckCircle2, FileText, Info, Trash2, Upload } from "lucide-react";
import SupertiltLogo from "@/components/SupertiltLogo";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { useSignaturePad } from "@/hooks/useSignaturePad";
import { useJourneyTracking } from "@/hooks/useJourneyTracking";
import { publicOnboarding, delegateOnboarding, OnboardingError, type PublicOnboarding, type OnboardingFile } from "@/services/authorOnboarding";
import { authorSirenError, normalizeAuthorSiren, fieldMax, weightWarning, CHOICE_LABELS, legacyDelayDays, productSheetErrors, productSheetMissing } from "../../supabase/functions/_shared/author-onboarding";

type Form = Record<string, string | number | boolean | null>;
type F = { key: string; label: string; long?: boolean; type?: string; hint?: string; optional?: boolean; help?: string };

const SELLER: F[] = [
  { key: "legal_name", label: "Raison sociale", hint: "Apparaît dans le contrat" },
  { key: "postal_address", label: "Adresse (numéro et rue)", hint: "Adresse de ta société pour le contrat." },
  { key: "postal_code", label: "Code postal", hint: "Code postal de ta société." },
  { key: "city", label: "Ville", hint: "Ville de ta société." },
  { key: "legal_rep_first_name", label: "Prénom du représentant légal" },
  { key: "legal_rep_last_name", label: "Nom du représentant légal" },
  { key: "siren", label: "SIREN", optional: true, hint: "9 chiffres en France. Facultatif pour un particulier ou un auteur étranger." },
  { key: "phone", label: "Téléphone", type: "tel" },
];
const GAME: F[] = [
  { key: "game_name", label: "Nom du jeu tel qu'affiché en ligne" },
  { key: "author_email", label: "Email de l'auteur", type: "email" },
  { key: "pitch", label: "Pitch", long: true, hint: "L’accroche de la fiche produit, en quelques phrases. Le détail a sa place dans la description longue." },
  { key: "game_page_url", label: "URL de la page du jeu", type: "url", optional: true, hint: "Lien vers la présentation du jeu ; tu peux aussi joindre un PDF." },
  { key: "video_url", label: "URL de la vidéo de présentation", type: "url", optional: true, hint: "Une vidéo qui présente le jeu est un vrai plus pour sa vente." },
  { key: "long_description", label: "Description longue (mécanique, exemple d'un tour…)", long: true },
  { key: "credits", label: "Mentions des auteurs et crédits", long: true },
];
const LOGISTICS: F[] = [
  { key: "weight_g", label: "Poids (grammes)", type: "number" },
  { key: "package_dimensions", label: "Dimensions du colis", hint: "Ex. 50 × 40 × 20 cm" },
  { key: "shipping_fee", label: "Frais de port pour un jeu (€)", type: "number" },
  { key: "shipping_delay_days", label: "Délai d'expédition (jours ouvrés)", type: "int", hint: "Nombre de jours ouvrés entre la commande et l'expédition. Ex. 3", help: "Indique un nombre entier de jours ouvrés (du lundi au vendredi, hors jours fériés)." },
];
const PRODUCT: F[] = [
  { key: "players_min", label: "Nombre de joueurs minimum", type: "int", hint: "1 ou plus", help: "Le plus petit nombre de joueurs avec lequel le jeu fonctionne." },
  { key: "players_max", label: "Nombre de joueurs maximum", type: "int", hint: "Supérieur ou égal au minimum", help: "Le plus grand nombre de joueurs pour une boîte." },
  { key: "duration_formats", label: "Durée et formats", hint: "Ex. 15 minutes, ou demi-journée / journée complète", help: "Durée d'une partie et formats possibles." },
  { key: "languages", label: "Langues disponibles", hint: "Ex. français, anglais", help: "Langues dans lesquelles le jeu et son matériel existent." },
  { key: "audience_contexts", label: "Public et contextes d'usage", long: true, hint: "Ex. managers et équipes projet ; formation, séminaire, début de réunion", help: "À qui s'adresse le jeu et dans quelles situations l'utiliser." },
  { key: "objectives", label: "Objectifs du jeu", long: true, hint: "Ce que les participant·es apprennent ou vivent.", help: "Ce que les participant·es apprennent ou vivent pendant le jeu." },
  { key: "box_contents", label: "Contenu exact de la boîte", long: true, hint: "Liste chaque élément avec sa quantité. Ex. 36 cartes, 20 cubes, 1 guide d'animation", help: "Tout ce que le client reçoit, élément par élément, avec les quantités." },
  { key: "facilitation_guide", label: "Guide d'animation fourni", type: "choice", help: "Indique si un guide d'animation est livré avec le jeu." },
  { key: "facilitators_count", label: "Nombre d'animateur·rices nécessaires", type: "int", hint: "0 si le jeu se joue sans animateur", help: "Nombre de personnes nécessaires pour animer une partie." },
  { key: "usage_rights", label: "Droits d'utilisation", type: "choice", help: "Ce que l'acheteur a le droit de faire avec le jeu." },
];
const PRODUCT_OPTIONAL: F[] = [
  { key: "facilitation_prerequisites", label: "Prérequis pour animer", long: true, optional: true, hint: "Ex. formation préalable, connaissance d'une méthode" },
  { key: "variants", label: "Variantes du jeu", long: true, optional: true, hint: "Autres façons de jouer, versions courtes ou longues" },
  { key: "accessibility", label: "Accessibilité", long: true, optional: true, hint: "Taille des textes, contrastes, police…" },
  { key: "publisher", label: "Éditeur", optional: true, hint: "Nom de l'éditeur du jeu" },
  { key: "publication_year", label: "Année d'édition", optional: true, hint: "Ex. 2024" },
  { key: "isbn", label: "ISBN", optional: true, hint: "Si le jeu en a un" },
  { key: "material_format", label: "Format des cartes ou du matériel", optional: true, hint: "Ex. cartes 63 × 88 mm, plateau A3" },
  { key: "space_equipment", label: "Place et matériel à prévoir", long: true, optional: true, hint: "Ex. une table par équipe, un mur libre, des feutres" },
  { key: "spare_parts", label: "Pièces de rechange", long: true, optional: true, hint: "Ce qui peut être remplacé et comment l'obtenir" },
];
const LOCATION: F[] = [
  { key: "location_price_ht", label: "Tarif de location HT (€)", type: "number" },
  { key: "location_late_fee_month", label: "Pénalité de retard par mois (€)", type: "number", hint: "Montant facturé par mois de retard si le jeu n’est pas rendu à temps." },
  { key: "location_replacement_price", label: "Prix de remplacement (€)", type: "number", hint: "Montant dû si le jeu est perdu ou ne peut plus être utilisé." },
];
const EXTRA: F[] = [
  { key: "testimonials", label: "Témoignages de joueurs", long: true, optional: true, hint: "Ajoute des retours que tu es autorisé à publier pour donner envie de jouer. Pour chaque témoignage, indique le prénom, la fonction de la personne et son accord de publication." },
  { key: "other_info", label: "Autres infos pour la fiche produit", long: true, optional: true, hint: "Tout ce qui n'a pas trouvé sa place dans les autres champs." },
];

const HELP: Record<string, string> = {
  legal_name: "Nom officiel de ta société qui figurera dans le contrat.",
  legal_rep_first_name: "Prénom de la personne autorisée à signer le contrat.",
  legal_rep_last_name: "Nom de la personne autorisée à signer le contrat.",
  phone: "Numéro auquel te joindre pour la distribution du jeu.",
  game_name: "Nom que les clients verront dans la boutique.",
  author_email: "Adresse reprise de ton invitation ; contacte SuperTilt pour la corriger.",
  pitch: "Présente le jeu en quelques phrases : objectif, public et intérêt.",
  long_description: "Décris la mécanique du jeu et un exemple de tour.",
  credits: "Noms des auteurs, illustrateurs et autres personnes à créditer.",
  weight_g: "Poids du jeu emballé, en grammes, pour calculer le transport.",
  price_ht: "Prix de vente du jeu avant TVA, en euros.",
  location_price_ht: "Tarif hors taxe pour une période de 30 jours renouvelables.",
};

function Help({ label, text }: { label: string; text: string }) {
  return <Popover><PopoverTrigger asChild><Button type="button" variant="ghost" size="icon" className="h-7 w-7 shrink-0" aria-label={`Information : ${label}`}><Info className="h-4 w-4" /></Button></PopoverTrigger><PopoverContent className="text-sm" onClick={(e) => e.stopPropagation()}>{text}</PopoverContent></Popover>;
}

function Field({ f, form, set, disabled }: { f: F; form: Form; set: (k: string, v: string) => void; disabled: boolean }) {
  const stored = form[f.key] === null || form[f.key] === undefined ? "" : String(form[f.key]);
  const isDelay = f.key === "shipping_delay_days";
  const legacyDelay = isDelay ? String(form.shipping_delay ?? "").trim() : "";
  // Une ancienne réponse en texte libre reste lisible : « 6 » préremplit 6 jours ouvrés, un autre texte est rappelé sous le champ.
  const v = isDelay && (form[f.key] === undefined || form[f.key] === null) ? String(legacyDelayDays(legacyDelay) ?? "") : stored;
  const help = f.help ?? f.hint ?? HELP[f.key] ?? `Indique ${f.label.toLowerCase()} pour préparer la distribution de ton jeu.`;
  if (f.type === "choice") {
    const other = fieldMax("usage_rights_other") ?? 1000;
    const detail = String(form.usage_rights_other ?? "");
    return (
      <div className="sm:col-span-2">
        <div className="flex items-center gap-1"><Label id={`${f.key}-label`}>{f.label} *</Label><Help label={f.label} text={help} /></div>
        <RadioGroup aria-labelledby={`${f.key}-label`} value={v} disabled={disabled} onValueChange={(next) => set(f.key, next)} className="mt-1">
          {Object.entries(CHOICE_LABELS[f.key]).map(([value, label]) => (
            <div key={value} className="flex items-center gap-2"><RadioGroupItem value={value} id={`${f.key}-${value}`} /><Label htmlFor={`${f.key}-${value}`} className="font-normal">{label}</Label></div>
          ))}
        </RadioGroup>
        {f.key === "usage_rights" && v === "other" && <div className="mt-2">
          <Label htmlFor="usage_rights_other">Précise les droits d'utilisation *</Label>
          <Textarea id="usage_rights_other" rows={2} value={detail} maxLength={other} disabled={disabled} aria-describedby="usage_rights_other-count" onChange={(e) => set("usage_rights_other", e.target.value)} />
          <p id="usage_rights_other-count" className={`text-xs mt-1 ${detail.length >= other ? "text-destructive font-medium" : "text-muted-foreground"}`}>{detail.length} / {other} caractères{detail.length >= other ? " : limite atteinte, le texte ne peut pas être plus long." : ""}</p>
          {!detail.trim() && <p role="alert" className="text-xs text-destructive mt-1">Précise le cas « Autre ».</p>}
        </div>}
      </div>
    );
  }
  const error = f.key === "siren" ? authorSirenError(v) : f.key === "players_max" ? productSheetErrors(form).find((m) => m.startsWith("Nombre de joueurs")) ?? null : null;
  const max = fieldMax(f.key);
  const warning = f.key === "weight_g" ? weightWarning(form.weight_g, form.package_dimensions) : null;
  return (
    <div className={f.long ? "sm:col-span-2" : ""}>
      <div className="flex items-center gap-1"><Label htmlFor={f.key}>{f.label}{f.optional ? <span className="text-muted-foreground font-normal"> (facultatif)</span> : " *"}</Label><Help label={f.label} text={help} /></div>
      {f.long
        ? <Textarea id={f.key} rows={4} value={v} maxLength={max ?? undefined} aria-describedby={max ? `${f.key}-count` : undefined} disabled={disabled || f.key === "author_email"} onChange={(e) => set(f.key, e.target.value)} />
        : <Input id={f.key} type={f.type === "number" || f.type === "int" ? "text" : f.type ?? "text"} inputMode={f.key === "siren" || f.type === "int" ? "numeric" : f.type === "number" ? "decimal" : undefined} value={v} maxLength={f.key === "siren" ? undefined : max ?? undefined} disabled={disabled || f.key === "author_email"} aria-invalid={!!error} aria-describedby={error ? `${f.key}-error` : undefined} onChange={(e) => set(f.key, f.key === "siren" ? normalizeAuthorSiren(e.target.value) : f.type === "int" ? e.target.value.replace(/\D/g, "").slice(0, 4) : e.target.value)} />}
      {f.long && max && (
        <p id={`${f.key}-count`} className={`text-xs mt-1 ${v.length >= max ? "text-destructive font-medium" : "text-muted-foreground"}`}>
          {v.length} / {max} caractères{v.length >= max ? " : limite atteinte, le texte ne peut pas être plus long." : ""}
        </p>
      )}
      {error && <p id={`${f.key}-error`} role="alert" className="text-xs text-destructive mt-1">{error}</p>}
      {isDelay && v && <p className="text-sm mt-1">Affiché : {v === "1" ? "1 jour ouvré" : `${v} jours ouvrés`}</p>}
      {isDelay && !v && legacyDelay && <p role="status" className="text-sm mt-1 border-l-4 border-warning bg-warning/10 px-3 py-2">Ta réponse précédente : « {legacyDelay} ». Elle est conservée ; indique-la ici en nombre de jours ouvrés.</p>}
      {warning && <p role="status" className="text-sm mt-1 border-l-4 border-warning bg-warning/10 px-3 py-2">{warning}</p>}
      {f.hint && <p className="text-xs text-muted-foreground mt-1">{f.hint}</p>}
    </div>
  );
}

function Files({ kind, label, files, token, onChange, disabled, multiple, accept }: {
  kind: string; label: string; files: OnboardingFile[]; token: string; onChange: (f: OnboardingFile[]) => void; disabled: boolean; multiple?: boolean; accept: string;
}) {
  const [busy, setBusy] = useState(false);
  const { toast } = useToast();
  const mine = files.filter((f) => f.kind === kind);
  const upload = async (list: FileList | null) => {
    if (!list?.length) return;
    setBusy(true);
    try {
      for (const file of Array.from(list)) onChange((await publicOnboarding.upload(token, kind, file)).files);
    } catch (e) { toast({ title: "Envoi impossible", description: (e as Error).message, variant: "destructive" }); }
    finally { setBusy(false); }
  };
  return (
    <div className="sm:col-span-2 space-y-2">
      <div className="flex items-center gap-1"><Label>{label}</Label><Help label={label} text={kind === "pdf" ? "Présentation PDF du jeu si tu n’as pas de page web ; 3 fichiers maximum, 10 Mo chacun." : kind === "logo" ? "Logo du jeu, en PNG, JPG ou WebP ; 10 Mo maximum." : "Photos du jeu et de son matériel pour illustrer sa fiche ; 20 maximum, 10 Mo chacune."} /></div>
      <ul className="space-y-1">
        {mine.map((f) => (
          <li key={f.id} className="flex items-center justify-between text-sm border rounded px-2 py-1">
            <span className="truncate">{f.original_name} <span className="text-muted-foreground">({Math.round(f.size_bytes / 1024)} Ko)</span></span>
            {!disabled && <Button variant="ghost" size="icon" aria-label={`Supprimer ${f.original_name ?? "le fichier"}`} onClick={async () => {
              try { onChange((await publicOnboarding.deleteFile(token, f.id)).files); }
              catch (e) { toast({ title: "Suppression impossible", description: (e as Error).message, variant: "destructive" }); }
            }}><Trash2 className="h-4 w-4" /></Button>}
          </li>
        ))}
      </ul>
      {!disabled && (
        <label className="inline-flex items-center gap-2 text-sm cursor-pointer border rounded px-3 py-2 hover:bg-muted">
          {busy ? <Spinner /> : <Upload className="h-4 w-4" />} Ajouter{multiple ? " des fichiers" : " un fichier"}
          <input type="file" className="hidden" accept={accept} multiple={multiple} onChange={(e) => { upload(e.target.files); e.target.value = ""; }} />
        </label>
      )}
    </div>
  );
}

function DelegateForm({ token, onDone }: { token: string; onDone: (name: string) => void }) {
  const [open, setOpen] = useState(false);
  const [v, setV] = useState({ delegate_name: "", delegate_role: "", delegate_email: "" });
  const [busy, setBusy] = useState(false);
  const { toast } = useToast();
  if (!open) return <Button variant="outline" onClick={() => setOpen(true)}>Faire signer par une autre personne</Button>;
  const submit = async () => {
    if (!confirm(`Transmettre la signature à ${v.delegate_name} ? Ce lien ne permettra plus de signer.`)) return;
    setBusy(true);
    try {
      const r = await publicOnboarding.delegate(token, v);
      if (!r.email_sent) toast({ title: "Signature transmise", description: "L'email n'a pas pu partir : SuperTilt va renvoyer le lien.", variant: "destructive" });
      onDone(r.delegated_to.name);
    } catch (e) { toast({ title: "Transmission impossible", description: (e as Error).message, variant: "destructive" }); }
    finally { setBusy(false); }
  };
  const field = (k: keyof typeof v, label: string, type = "text") => (
    <div><Label htmlFor={k}>{label} *</Label><Input id={k} type={type} value={v[k]} onChange={(e) => setV({ ...v, [k]: e.target.value })} /></div>
  );
  return (
    <div className="space-y-3 border rounded p-4">
      <p className="text-sm">La personne désignée recevra par email un lien pour lire le contrat et tes réponses, puis signer avec son propre code de vérification.</p>
      <div className="grid sm:grid-cols-3 gap-3">{field("delegate_name", "Nom et prénom")}{field("delegate_role", "Fonction")}{field("delegate_email", "Email", "email")}</div>
      <div className="flex gap-2">
        <Button onClick={submit} disabled={busy || !v.delegate_name.trim() || !v.delegate_role.trim() || !v.delegate_email.includes("@")}>{busy ? <Spinner /> : "Transmettre la signature"}</Button> {/* demo-safe: page publique, saisie de la personne elle-même */}
        <Button variant="ghost" onClick={() => setOpen(false)} disabled={busy}>Annuler</Button>
      </div>
    </div>
  );
}

export function SignStep({ token, data, onSigned, onEdit, onDelegated, delegate }: {
  token: string; data: Pick<PublicOnboarding, "contract" | "contract_pdf_url" | "form">; onSigned: (url: string | null, pending?: boolean) => void;
  onEdit?: () => void; onDelegated?: (name: string) => void; delegate?: { name: string };
}) {
  const api = delegate ? delegateOnboarding : publicOnboarding;
  const formal = !!delegate;
  const [code, setCode] = useState("");
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [name, setName] = useState(delegate?.name ?? [data.form.legal_rep_first_name, data.form.legal_rep_last_name].filter(Boolean).join(" "));
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const { toast } = useToast();
  const { journeyEvents, trackEvent, trackPageLoaded, getDeviceInfo } = useJourneyTracking();
  const { canvasRef, clear, isEmpty, toDataURL } = useSignaturePad({ onFirstStroke: () => trackEvent("signature_drawing_started") });
  useEffect(() => { trackPageLoaded?.(); }, [trackPageLoaded]);

  const sendCode = async () => {
    setBusy(true);
    try { setSentTo((await api.sendOtp(token)).sent_to); }
    catch (e) { toast({ title: "Code non envoyé", description: (e as Error).message, variant: "destructive" }); }
    finally { setBusy(false); }
  };
  const sign = async () => {
    if (isEmpty()) { toast({ title: formal ? "Dessinez votre signature" : "Dessine ta signature" }); return; }
    setBusy(true);
    trackEvent("submit_button_clicked");
    try {
      const r = await api.sign(token, {
        code, signatureData: toDataURL(), signerName: name, consent, userAgent: navigator.userAgent,
        deviceInfo: getDeviceInfo(), journeyEvents: journeyEvents.current,
      });
      onSigned(r.download_url, r.finalization_pending);
    } catch (e) { toast({ title: "Signature impossible", description: (e as Error).message, variant: "destructive" }); }
    finally { setBusy(false); }
  };

  return (
    <Card>
      <CardHeader><CardTitle>Signer le contrat de distribution {data.contract?.reference}</CardTitle></CardHeader>
      <CardContent className="space-y-4">
        {data.contract_pdf_url && (
          <Button variant="outline" asChild><a href={data.contract_pdf_url} target="_blank" rel="noopener noreferrer" onClick={() => trackEvent("pdf_consulted")}><FileText className="h-4 w-4 mr-2" />Lire le contrat (PDF)</a></Button>
        )}
        <div className="space-y-2">
          <p className="text-sm">1. {formal ? "Recevez" : "Reçois"} un code de vérification à l'adresse {data.contract?.recipient_email /* demo-safe: page publique de l'auteur, sa propre adresse */}.</p>
          <div className="flex gap-2 items-center flex-wrap">
            <Button variant="secondary" onClick={sendCode} disabled={busy}>{sentTo ? "Renvoyer un code" : "Recevoir mon code"}</Button>
            {sentTo && <span className="text-sm text-muted-foreground">Code envoyé à {sentTo}, valable 10 minutes.</span>}
          </div>
          {sentTo && <Input placeholder="Code à 6 chiffres" inputMode="numeric" maxLength={6} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} className="max-w-[200px]" />}
        </div>
        <div><Label>2. Nom et prénom du signataire</Label><Input value={name} disabled={formal} onChange={(e) => setName(e.target.value)} /></div>
        <div>
          <Label>3. {formal ? "Votre" : "Ta"} signature</Label>
          <div className="border rounded bg-background"><canvas ref={canvasRef} className="w-full h-44 touch-none" style={{ touchAction: "none" }} /></div>
          <Button variant="ghost" size="sm" onClick={() => { clear(); trackEvent("signature_cleared"); }}>Effacer</Button>
        </div>
        <label className="flex items-start gap-2 text-sm">
          <Checkbox checked={consent} onCheckedChange={(c) => { setConsent(!!c); trackEvent(c ? "consent_checkbox_checked" : "consent_checkbox_unchecked"); }} />
          <span>J'ai lu le contrat de distribution, j'en accepte les conditions et je reconnais que cette signature électronique a valeur légale.</span>
        </label>
        <Button onClick={sign} disabled={busy || code.length !== 6 || !name.trim() || !consent}>{busy ? <Spinner /> : "Signer le contrat"}</Button>
        {onDelegated && <div className="border-t pt-4 space-y-2">
          <p className="text-sm text-muted-foreground">Tu n'es pas la personne qui doit signer (par exemple le représentant légal) ?</p>
          <DelegateForm token={token} onDone={onDelegated} />
        </div>}
        {onEdit && <div className="border-t pt-4 space-y-2">
          <p className="text-sm text-muted-foreground">Une information à corriger ou à compléter ? Tu peux modifier tes réponses tant que le contrat n'est pas signé : un nouveau contrat sera généré. Après signature, elles ne seront plus modifiables.</p>
          <Button variant="outline" disabled={busy} onClick={async () => {
            if (!confirm("Modifier tes réponses ? Ce contrat sera annulé et un nouveau sera généré à la prochaine validation.")) return;
            setBusy(true);
            try { await publicOnboarding.edit(token); onEdit(); }
            catch (e) { toast({ title: "Modification impossible", description: (e as Error).message, variant: "destructive" }); }
            finally { setBusy(false); }
          }}>Modifier mes réponses</Button>
        </div>}
      </CardContent>
    </Card>
  );
}

const SHEET_GAME: F[] = GAME.filter((f) => ["pitch", "video_url", "long_description"].includes(f.key));

/** Après signature : l'auteur met à jour sa fiche produit et ses photos, sans toucher au contrat. */
function SheetEditor({ token, data, onFiles }: { token: string; data: PublicOnboarding; onFiles: (files: OnboardingFile[]) => void }) {
  const [form, setForm] = useState<Form>(data.form);
  const [busy, setBusy] = useState(false);
  const [issues, setIssues] = useState<string[]>([]);
  const { toast } = useToast();
  const set = (k: string, v: string) => setForm((prev) => ({ ...prev, [k]: v }));
  const save = async () => {
    setBusy(true); setIssues([]);
    try {
      const r = await publicOnboarding.updateSheet(token, form);
      if (r.form) setForm(r.form);
      toast(r.updated
        ? { title: "Fiche produit mise à jour", description: r.notified ? "SuperTilt est prévenu de tes modifications." : "Tes modifications sont enregistrées." }
        : { title: "Aucune modification à enregistrer" });
    } catch (e) {
      if (e instanceof OnboardingError && e.missing) setIssues(e.missing);
      toast({ title: "Mise à jour impossible", description: (e as Error).message, variant: "destructive" });
    } finally { setBusy(false); }
  };
  const fields = (list: F[]) => list.map((f) => <Field key={f.key} f={f} form={form} set={set} disabled={busy} />);
  const incomplete = productSheetMissing(form);
  return (
    <Card>
      <CardHeader><CardTitle className="text-lg">Mettre à jour ma fiche produit</CardTitle></CardHeader>
      <CardContent className="space-y-4">
        <p className="text-sm text-muted-foreground">Tu peux encore compléter la présentation du jeu, sa fiche produit, ses photos et sa logistique avec ce lien, jusqu’au {new Date(data.expires_at).toLocaleDateString("fr-FR")}. Le contrat signé et ses conditions (société, prix, commission, location) ne changent pas.</p>
        <div className="grid sm:grid-cols-2 gap-4">
          {fields(SHEET_GAME)}
          <Files kind="photo" label="Photos (20 maximum, 10 Mo par fichier)" accept="image/png,image/jpeg,image/webp" multiple files={data.files} token={token} disabled={busy} onChange={onFiles} />
          {fields(PRODUCT)}
          {fields(PRODUCT_OPTIONAL)}
          {fields(LOGISTICS)}
          {fields(EXTRA)}
        </div>
        {incomplete.length > 0 && <div role="status" className="border-l-4 border-warning bg-warning/10 px-3 py-2 text-sm"><p className="font-medium mb-1">À compléter pour ta fiche produit (tu peux déjà enregistrer tes autres modifications) :</p><ul className="list-disc pl-5">{incomplete.map((m) => <li key={m}>{m}</li>)}</ul></div>}
        {issues.length > 0 && <div className="border border-destructive rounded p-3 text-sm"><p className="font-medium mb-1">À corriger :</p><ul className="list-disc pl-5">{issues.map((m) => <li key={m}>{m}</li>)}</ul></div>}
        <Button onClick={save} disabled={busy}>{busy ? <Spinner /> : "Enregistrer ma fiche produit"}</Button>
      </CardContent>
    </Card>
  );
}

export default function ProposerMonJeu() {
  const { token = "" } = useParams();
  const [data, setData] = useState<PublicOnboarding | null>(null);
  const [form, setForm] = useState<Form>({});
  const [error, setError] = useState<string | null>(null);
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [missing, setMissing] = useState<string[]>([]);
  const [signedUrl, setSignedUrl] = useState<string | null | undefined>(undefined);
  const [finalizing, setFinalizing] = useState(false);
  const dirty = useRef(false);
  const formRef = useRef<Form>({});
  const { toast } = useToast();

  const load = useCallback(async () => {
    try { const d = await publicOnboarding.get(token); setData(d); const initial = { sale_enabled: true, location_duration_days: 30, ...d.form }; setForm(initial); formRef.current = initial; }
    catch (e) { setError((e as Error).message); }
  }, [token]);
  useEffect(() => { load(); }, [load]);

  const editable = data?.status === "form";
  const downloadUrl = signedUrl ?? data?.contract_pdf_url;
  const set = (k: string, v: string | boolean) => { const next = { ...formRef.current, [k]: v }; formRef.current = next; setForm(next); dirty.current = true; };

  const save = useCallback(async () => {
    if (!dirty.current || authorSirenError(formRef.current.siren)) return;
    dirty.current = false;
    try { setSavedAt((await publicOnboarding.save(token, formRef.current)).saved_at); }
    catch { dirty.current = true; }
  }, [token]);
  useEffect(() => {
    if (!editable) return;
    const t = setInterval(save, 5000);
    const flush = () => { void save(); };
    window.addEventListener("pagehide", flush);
    return () => { clearInterval(t); window.removeEventListener("pagehide", flush); };
  }, [editable, save]);

  const submit = async () => {
    const sirenError = authorSirenError(formRef.current.siren);
    if (sirenError) { setMissing([sirenError]); return; }
    setSubmitting(true); setMissing([]);
    try {
      const check = await publicOnboarding.check(token, formRef.current);
      dirty.current = false; setSavedAt(check.saved_at);
      if (check.missing.length) {
        setMissing(check.missing);
        toast({ title: "Formulaire incomplet", description: "Complète les éléments listés en bas du formulaire.", variant: "destructive" });
        return;
      }
      if (!confirm("Générer le contrat à partir de tes réponses ? Tu pourras encore les modifier tant que le contrat n'est pas signé ; un nouveau contrat sera alors généré.")) return;
      const r = await publicOnboarding.submit(token, formRef.current);
      dirty.current = false;
      if (r.contract_error) { toast({ title: "Formulaire envoyé", description: r.contract_error }); await load(); }
      else { setData(r); window.scrollTo({ top: 0 }); }
    } catch (e) {
      if (e instanceof OnboardingError && e.missing) setMissing(e.missing);
      toast({ title: "Formulaire incomplet", description: (e as Error).message, variant: "destructive" });
    } finally { setSubmitting(false); }
  };

  if (error) return <div className="min-h-screen flex items-center justify-center p-6"><Card className="max-w-md"><CardContent className="p-6 text-center">{error}</CardContent></Card></div>;
  if (!data) return <div className="min-h-screen flex items-center justify-center"><Spinner size="md" /></div>;

  const section = (title: string, fields: F[]) => (
    <Card><CardHeader><CardTitle className="text-lg">{title}</CardTitle></CardHeader>
      <CardContent className="grid sm:grid-cols-2 gap-4">{fields.map((f) => <Field key={f.key} f={f} form={form} set={set} disabled={!editable} />)}</CardContent>
    </Card>
  );

  return (
    <div className="min-h-screen bg-muted/30">
      <div className="max-w-3xl mx-auto p-4 sm:p-8 space-y-6">
        <div className="flex items-center gap-3"><SupertiltLogo className="h-10" /><h1 className="text-2xl font-bold">Proposer mon jeu sur SuperTilt</h1></div>

        {(data.status === "signed" || signedUrl !== undefined) ? (
          <Card><CardContent className="p-6 space-y-3 text-center">
            <CheckCircle2 className="h-10 w-10 mx-auto text-primary" />
            <p className="font-semibold">Contrat signé, merci !</p>
            <p className="text-sm text-muted-foreground">{finalizing ? "Ta signature est bien enregistrée. La copie signée t’arrivera par email." : "Une copie t’a été envoyée par email. Nous préparons la fiche produit."}</p>
            {downloadUrl && <Button variant="outline" asChild><a href={downloadUrl} target="_blank" rel="noopener noreferrer">Télécharger le contrat signé</a></Button>}
          </CardContent></Card>
        ) : data.status === "contract" ? (
          <SignStep token={token} data={data} onSigned={(url, pending) => { setFinalizing(!!pending); setSignedUrl(url); void load(); }} onEdit={() => { setData(null); void load(); }} onDelegated={() => { setData(null); void load(); }} />
        ) : data.status === "delegated" ? (
          <Card><CardContent className="p-6 text-center space-y-2">
            <p className="font-semibold">Signature transmise à {data.delegated_to?.name}{data.delegated_to?.role ? ` (${data.delegated_to.role})` : ""}</p>
            <p className="text-sm text-muted-foreground">Cette personne a reçu un lien pour signer le contrat. Tu recevras une copie signée par email dès sa signature.</p>
          </CardContent></Card>
        ) : data.status === "submitted" ? (
          <Card><CardContent className="p-6 text-center">Formulaire reçu. Le contrat est en préparation : SuperTilt revient vers toi rapidement.</CardContent></Card>
        ) : (
          <p className="text-sm text-muted-foreground">Tes réponses sont enregistrées automatiquement : tu peux revenir plus tard avec le même lien (valable jusqu’au {new Date(data.expires_at).toLocaleDateString("fr-FR")}).</p>
        )}

        {data.sheet_editable && <SheetEditor token={token} data={data} onFiles={(files) => setData({ ...data, files })} />}

        {editable && <>
          <div className="border-l-4 border-primary bg-primary/10 px-4 py-3"><p className="text-sm font-medium">Commission SuperTilt convenue ensemble</p><p className="text-3xl font-bold text-primary">{data.commission}</p></div>
          {section("Vendeur", SELLER)}
          <Card><CardHeader><CardTitle className="text-lg">Jeu</CardTitle></CardHeader>
            <CardContent className="grid sm:grid-cols-2 gap-4">
              {GAME.map((f) => <Field key={f.key} f={f} form={form} set={set} disabled={!editable} />)}
              <Files kind="logo" label="Logo * (PNG, JPG, WebP)" accept="image/png,image/jpeg,image/webp" files={data.files} token={token} disabled={!editable} onChange={(files) => setData({ ...data, files })} />
              <Files kind="photo" label="Photos * (20 maximum, 10 Mo par fichier)" accept="image/png,image/jpeg,image/webp" multiple files={data.files} token={token} disabled={!editable} onChange={(files) => setData({ ...data, files })} />
              <Files kind="pdf" label="PDF de présentation (si pas d'URL)" accept="application/pdf" multiple files={data.files} token={token} disabled={!editable} onChange={(files) => setData({ ...data, files })} />
            </CardContent>
          </Card>
          <Card><CardHeader><CardTitle className="text-lg">Fiche produit</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              <p className="text-sm text-muted-foreground">Ces informations alimentent la fiche de ton jeu dans la boutique : plus elles sont précises, mieux le jeu se vend.</p>
              <div className="grid sm:grid-cols-2 gap-4">{PRODUCT.map((f) => <Field key={f.key} f={f} form={form} set={set} disabled={!editable} />)}</div>
              <p className="text-sm font-medium pt-2">Pour aller plus loin</p>
              <div className="grid sm:grid-cols-2 gap-4">{PRODUCT_OPTIONAL.map((f) => <Field key={f.key} f={f} form={form} set={set} disabled={!editable} />)}</div>
            </CardContent>
          </Card>
          {section("Logistique", LOGISTICS)}
          <Card><CardHeader><CardTitle className="text-lg">Vente et location</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center gap-2"><label className="flex items-center gap-2 text-sm"><Checkbox checked={form.sale_enabled !== false} onCheckedChange={(c) => set("sale_enabled", !!c)} />Je propose le jeu à la vente</label><Help label="Vente" text="Coche les modes de distribution convenus : vente, location ou les deux." /></div>
              {form.sale_enabled !== false && <Field f={{ key: "price_ht", label: "Prix de vente HT (€)", type: "number" }} form={form} set={set} disabled={false} />}
              <div className="flex items-center gap-2"><label className="flex items-center gap-2 text-sm"><Checkbox checked={!!form.location_enabled} onCheckedChange={(c) => { set("location_enabled", !!c); set("location_duration_days", "30"); }} />Je propose le jeu à la location</label><Help label="Location" text="La location est facultative. Si tu la proposes, complète ses tarifs." /></div>
              {form.location_enabled && <><p className="text-sm font-medium">Durée de location : 30 jours renouvelables</p><div className="grid sm:grid-cols-2 gap-4">{LOCATION.map((f) => <Field key={f.key} f={f} form={form} set={set} disabled={false} />)}</div></>}
            </CardContent>
          </Card>
          {section("Informations complémentaires", EXTRA)}
          {missing.length > 0 && <Card className="border-destructive"><CardContent className="p-4 text-sm"><p className="font-medium mb-1">À compléter :</p><ul className="list-disc pl-5">{missing.map((m) => <li key={m}>{m}</li>)}</ul></CardContent></Card>}
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <span className="text-xs text-muted-foreground">{savedAt ? `Brouillon enregistré à ${new Date(savedAt).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}` : ""}</span>
            <div className="flex gap-2 flex-wrap">
              <Button variant="outline" onClick={() => { dirty.current = true; void save(); }}>Enregistrer le brouillon</Button>
              <Button onClick={submit} disabled={submitting}>{submitting ? <><Spinner /> Préparation du contrat…</> : "Soumettre et voir le contrat"}</Button>
            </div>
          </div>
        </>}
      </div>
    </div>
  );
}
