import { computeDevisTotals, resolveRemiseFraisAdmin } from "@/lib/devisPricing";
import { useState, useEffect, useRef } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { CRM_QUERY_KEY } from "@/hooks/crm/useCrmMutation";
import { supabase } from "@/integrations/supabase/client";
import { User } from "@supabase/supabase-js";
import { Loader2, FileText, Send, Eye } from "lucide-react";
import { Spinner } from "@/components/ui/spinner";
import ModuleLayout from "@/components/ModuleLayout";
import PageHeader from "@/components/PageHeader";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
// (Label and Select previously used by the inter-entreprise linking block — removed.)
import { useToast } from "@/hooks/use-toast";
import { toastError } from "@/lib/toastError";
import {
  Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";
import type { FormationConfig, FormationDate, DevisHistoryItem } from "@/types/formations";
import { LIEUX, PERMANENT_SESSION_DATE_LABEL } from "@/lib/formationConstants";
import { useFormationConfigs } from "@/hooks/useFormationConfigs";
import { useFormationDates } from "@/hooks/useFormationDates";
import { useFormationFormulas } from "@/hooks/useFormationFormulas";
import { useDevisHistory } from "@/hooks/useDevisHistory";
import { useDevisDemandCounts } from "@/hooks/useDevisDemandCounts";
import { useSirenSearch } from "@/hooks/useSirenSearch";
import DevisHistoryDialog from "@/components/formations/DevisHistoryDialog";
import FormationFormSection from "@/components/formations/FormationFormSection";
import MicroDevisFollowupBlock from "@/components/formations/MicroDevisFollowupBlock";
import { buildMicroDevisItems, followupAmount as calcFollowupAmount, totalHours as calcTotalHours, type MicroDevisFollowup } from "../../supabase/functions/_shared/micro-devis-followup";
import ClientInfoSection from "@/components/formations/ClientInfoSection";
import TypeDevisSection from "@/components/formations/TypeDevisSection";

const MicroDevis = () => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [crmCardId, setCrmCardId] = useState<string | null>(null);
  const [nomClient, setNomClient] = useState("");
  const [adresseClient, setAdresseClient] = useState("");
  const [codePostalClient, setCodePostalClient] = useState("");
  const [villeClient, setVilleClient] = useState("");
  const [pays, setPays] = useState("france");
  const [paysAutre, setPaysAutre] = useState("");
  const [emailCommanditaire, setEmailCommanditaire] = useState("");
  const [civiliteCommanditaire, setCiviliteCommanditaire] = useState<"M." | "Mme" | "">("");
  const [prenomCommanditaire, setPrenomCommanditaire] = useState("");
  const [nomCommanditaire, setNomCommanditaire] = useState("");
  const typeDevis = "formation" as const;
  
  const [noteDevis, setNoteDevis] = useState("");
  const [formatFormation, setFormatFormation] = useState<"intra" | "inter" | "">("");
  const [participants, setParticipants] = useState("");
  const [formationDemandee, setFormationDemandee] = useState("");
  const [formationLibre, setFormationLibre] = useState("");
  const [dateFormation, setDateFormation] = useState("");
  const [dateFormationLibre, setDateFormationLibre] = useState("");
  const [lieu, setLieu] = useState("");
  const [lieuAutre, setLieuAutre] = useState("");
  const [includeCadeau, setIncludeCadeau] = useState(false);
  
  const [typeSubrogation, setTypeSubrogation] = useState<"sans" | "avec" | "les2">("les2");
  const [publicSectorNotice, setPublicSectorNotice] = useState<string | null>(null);
  const [remiseFraisAdmin, setRemiseFraisAdmin] = useState(0);
  const [followup, setFollowup] = useState<MicroDevisFollowup>({ addedSessions: 0, hourlyRate: 150, singleLine: true });
  const [hourlyThreshold, setHourlyThreshold] = useState(60);
  const [jsonPreviewOpen, setJsonPreviewOpen] = useState(false);
  const [initialDefaultsApplied, setInitialDefaultsApplied] = useState(false);

  const pendingFormulaIdRef = useRef<string | null>(null);
  const STORAGE_KEY = "microDevisFormData";

  // Extracted hooks
  const sirenSearch = useSirenSearch();
  const configsHook = useFormationConfigs(user, initialDefaultsApplied, formationDemandee);
  const selectedCatalogId = configsHook.formationConfigs.find(f => f.formation_name === formationDemandee)?.id ?? null;
  const datesHook = useFormationDates(user, initialDefaultsApplied, dateFormation, selectedCatalogId);
  const formulasHook = useFormationFormulas(formationDemandee, configsHook.formationConfigs);
  const historyHook = useDevisHistory();
  const demandCounts = useDevisDemandCounts(!!user);


  // Restore saved formula selection after formulas load
  useEffect(() => {
    if (pendingFormulaIdRef.current && formulasHook.formationFormulas.length > 0) {
      const match = formulasHook.formationFormulas.find(f => f.id === pendingFormulaIdRef.current);
      if (match) {
        formulasHook.setSelectedFormulaId(match.id);
      }
      pendingFormulaIdRef.current = null;
    }
  }, [formulasHook.formationFormulas]);

  // Auth — robust handling: never redirect on transient null sessions
  useEffect(() => {
    let mounted = true;

    const timeout = window.setTimeout(() => {
      if (mounted) {
        console.warn("[MicroDevis] Auth timeout reached, forcing loading to false");
        setLoading(false);
      }
    }, 8000);

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (!mounted) return;
      if (event === "TOKEN_REFRESHED" || event === "USER_UPDATED" || event === "INITIAL_SESSION") {
        if (session?.user) {
          setUser(session.user);
          setLoading(false);
        }
        return;
      }
      if (event === "SIGNED_OUT") {
        setUser(null);
        setLoading(false);
        navigate("/auth");
        return;
      }
      if (session?.user) {
        setUser(session.user);
        setLoading(false);
      }
    });

    supabase.auth.getSession().then(({ data: { session } }) => {
      if (!mounted) return;
      if (session?.user) {
        setUser(session.user);
        setLoading(false);
        return;
      }
      // No session in memory yet — check localStorage before redirecting,
      // to avoid false redirects when getSession() resolves before storage hydration.
      try {
        const url = import.meta.env.VITE_SUPABASE_URL || "";
        const projectRef = url.match(/https:\/\/([^.]+)\./)?.[1];
        const storageKey = projectRef ? `sb-${projectRef}-auth-token` : null;
        const hasStoredSession = !!(storageKey && localStorage.getItem(storageKey));
        if (!hasStoredSession) {
          setLoading(false);
          navigate("/auth");
        } else {
          console.info("[MicroDevis] Stored session found, waiting for hydration");
        }
      } catch {
        setLoading(false);
        navigate("/auth");
      }
    }).catch((err) => {
      console.error("[MicroDevis] getSession error:", err);
      if (mounted) setLoading(false);
    });

    return () => {
      mounted = false;
      window.clearTimeout(timeout);
      subscription.unsubscribe();
    };
  }, [navigate]);

  // Apply initial defaults
  useEffect(() => {
    if (!initialDefaultsApplied && !formationDemandee && configsHook.formationConfigs.length > 0) {
      const def = configsHook.formationConfigs.find(f => f.is_default);
      if (def) setFormationDemandee(def.formation_name);
    }
  }, [configsHook.formationConfigs, initialDefaultsApplied, formationDemandee]);

  // Apply default inter session: dates + location reprised automatically
  const applyInterSession = (d: FormationDate) => {
    const label = d.is_permanent ? PERMANENT_SESSION_DATE_LABEL : d.date_label;
    setDateFormation(label);
    if (d.location) {
      if (LIEUX.includes(d.location)) {
        setLieu(d.location);
        setLieuAutre("");
      } else {
        setLieu("autre");
        setLieuAutre(d.location);
      }
    }
  };

  useEffect(() => {
    if (!initialDefaultsApplied && !dateFormation && datesHook.formationDates.length > 0) {
      const def = datesHook.formationDates.find(d => d.is_default) ?? datesHook.formationDates[0];
      if (def) applyInterSession(def);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [datesHook.formationDates, initialDefaultsApplied, dateFormation]);

  useEffect(() => {
    if (!configsHook.loadingConfigs && !datesHook.loadingDates && !initialDefaultsApplied)
      setInitialDefaultsApplied(true);
  }, [configsHook.loadingConfigs, datesHook.loadingDates, initialDefaultsApplied]);

  // Load form from sessionStorage (skip CRM)
  useEffect(() => {
    if (searchParams.get("source") === "crm") return;
    try {
      const saved = sessionStorage.getItem(STORAGE_KEY);
      if (saved) {
        const d = JSON.parse(saved);
        if (d.formatFormation) setFormatFormation(d.formatFormation);
        if (d.formationDemandee) setFormationDemandee(d.formationDemandee);
        if (d.formationLibre) setFormationLibre(d.formationLibre);
        if (d.dateFormation) setDateFormation(d.dateFormation);
        if (d.dateFormationLibre) setDateFormationLibre(d.dateFormationLibre);
        if (d.lieu) setLieu(d.lieu);
        if (d.lieuAutre) setLieuAutre(d.lieuAutre);
        if (d.nomClient) setNomClient(d.nomClient);
        if (d.emailCommanditaire) setEmailCommanditaire(d.emailCommanditaire);
        // typeDevis is now a const, ignore legacy field
        if (d.selectedFormulaId) pendingFormulaIdRef.current = d.selectedFormulaId;
        if (d.adresseClient) setAdresseClient(d.adresseClient);
        if (d.codePostalClient) setCodePostalClient(d.codePostalClient);
        if (d.villeClient) setVilleClient(d.villeClient);
        if (d.pays) setPays(d.pays);
        if (d.paysAutre) setPaysAutre(d.paysAutre);
        if (d.civiliteCommanditaire) setCiviliteCommanditaire(d.civiliteCommanditaire);
        if (d.prenomCommanditaire) setPrenomCommanditaire(d.prenomCommanditaire);
        if (d.nomCommanditaire) setNomCommanditaire(d.nomCommanditaire);
        if (d.noteDevis) setNoteDevis(d.noteDevis);
        if (d.participants) setParticipants(d.participants);
        if (d.includeCadeau !== undefined) setIncludeCadeau(d.includeCadeau);
        if (d.typeSubrogation) setTypeSubrogation(d.typeSubrogation);
        setRemiseFraisAdmin(resolveRemiseFraisAdmin(d));
      }
    } catch (e) { console.error("Failed to load saved form data:", e); }
  }, [searchParams]);

  // Load CRM params
  useEffect(() => {
    if (searchParams.get("source") !== "crm") return;
    const n = searchParams.get("nomClient");
    const e = searchParams.get("emailCommanditaire");
    const p = searchParams.get("prenomCommanditaire");
    const ln = searchParams.get("nomCommanditaire");
    const a = searchParams.get("adresseCommanditaire"); // legacy CRM prefill
    const c = searchParams.get("crmCardId");
    if (n) setNomClient(n);
    if (e) setEmailCommanditaire(e);
    if (p) setPrenomCommanditaire(p);
    if (ln) setNomCommanditaire(ln);
    if (a && !p && !ln) {
      // Legacy: parse "Mme Dupont" or "M. Dupont"
      if (a.startsWith("Mme ")) { setCiviliteCommanditaire("Mme"); setNomCommanditaire(a.slice(4)); }
      else if (a.startsWith("M. ")) { setCiviliteCommanditaire("M."); setNomCommanditaire(a.slice(3)); }
      else { setNomCommanditaire(a); }
    }
    if (c) setCrmCardId(c);
    const remiseParam = searchParams.get("remiseFraisAdmin");
    if (remiseParam !== null) setRemiseFraisAdmin(resolveRemiseFraisAdmin({ remiseFraisAdmin: Number(remiseParam) }));
    // typeDevis is a const

    toast({ title: "Données préremplies", description: "Les informations de l'opportunité CRM ont été importées." });
  }, [searchParams, toast]);

  // Persist form
  useEffect(() => {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify({
      formatFormation, formationDemandee, formationLibre, dateFormation,
      dateFormationLibre, lieu, lieuAutre, nomClient, emailCommanditaire,
      selectedFormulaId: formulasHook.selectedFormulaId,
      adresseClient, codePostalClient, villeClient, pays, paysAutre,
      civiliteCommanditaire, prenomCommanditaire, nomCommanditaire,
      noteDevis, participants, includeCadeau, typeSubrogation, remiseFraisAdmin,
    }));
  }, [formatFormation, formationDemandee, formationLibre, dateFormation, dateFormationLibre, lieu, lieuAutre, nomClient, emailCommanditaire, formulasHook.selectedFormulaId, adresseClient, codePostalClient, villeClient, pays, paysAutre, civiliteCommanditaire, prenomCommanditaire, nomCommanditaire, noteDevis, participants, includeCadeau, typeSubrogation, remiseFraisAdmin]);

  useEffect(() => {
    (supabase.from("quote_settings") as any).select("default_followup_hourly_rate, hourly_price_alert_threshold").limit(1).maybeSingle()
      .then(({ data }: { data: { default_followup_hourly_rate?: number; hourly_price_alert_threshold?: number } | null }) => {
        if (!data) return;
        if (data.default_followup_hourly_rate != null) setFollowup((f) => ({ ...f, hourlyRate: Number(data.default_followup_hourly_rate) }));
        if (data.hourly_price_alert_threshold != null) setHourlyThreshold(Number(data.hourly_price_alert_threshold));
      });
  }, []);

  // Reset added sessions when the formula changes
  useEffect(() => { setFollowup((f) => ({ ...f, addedSessions: 0 })); }, [formulasHook.selectedFormulaId, formationDemandee]);

  // Auto-set lieu
  useEffect(() => {
    if (formationDemandee.toLowerCase().includes("en ligne"))
      setLieu("En ligne en accédant à son compte sur supertilt.fr");
  }, [formationDemandee]);

  const applyDevisFormData = (fd: Record<string, unknown> | null | undefined) => {
    if (!fd) return false;
    const f = fd as Record<string, string | boolean | number | undefined>;
    setNomClient((f.nomClient as string) || ""); setAdresseClient((f.adresseClient as string) || "");
    setCodePostalClient((f.codePostalClient as string) || ""); setVilleClient((f.villeClient as string) || "");
    setPays(f.pays === "France" ? "france" : "autre");
    if (f.pays && f.pays !== "France") setPaysAutre(f.pays as string);
    setEmailCommanditaire((f.emailCommanditaire as string) || "");
    if (f.adresseCommanditaire) {
      const ac = f.adresseCommanditaire as string;
      if (ac.startsWith("Mme ")) { setCiviliteCommanditaire("Mme"); setNomCommanditaire(ac.slice(4)); }
      else if (ac.startsWith("M. ")) { setCiviliteCommanditaire("M."); setNomCommanditaire(ac.slice(3)); }
      else { setNomCommanditaire(ac); }
    }
    setNoteDevis((f.noteDevis as string) || ""); setFormatFormation(((f.formatFormation as "inter" | "intra") || "inter"));
    // formationDemandee may be stored as "Formation — Formule"; strip the formula part
    const rawFormation = ((f.formationDemandee as string) || "").split(" — ")[0];
    setFormationDemandee(rawFormation); setFormationLibre((f.formationLibre as string) || "");
    if (f.selectedFormulaId) pendingFormulaIdRef.current = f.selectedFormulaId as string;
    setDateFormation((f.dateFormation as string) || ""); setDateFormationLibre((f.dateFormationLibre as string) || "");
    setParticipants((f.participants as string) || ""); setIncludeCadeau(!!f.includeCadeau);
    setTypeSubrogation(((f.typeSubrogation as "sans" | "avec" | "les2") || "les2"));
    setRemiseFraisAdmin(resolveRemiseFraisAdmin({ remiseFraisAdmin: f.remiseFraisAdmin as number | undefined, offrirFraisAdmin: !!f.offrirFraisAdmin }));
    const lv = (f.lieu as string) || "";
    if (LIEUX.includes(lv)) { setLieu(lv); setLieuAutre((f.lieuAutre as string) || ""); }
    else if (lv) { setLieu("autre"); setLieuAutre((f.lieuAutre as string) || lv); }
    else { setLieu(""); setLieuAutre((f.lieuAutre as string) || ""); }
    return true;
  };

  const handleDuplicateDevis = (item: DevisHistoryItem) => {
    const fd = item.details?.form_data;
    if (!applyDevisFormData(fd as unknown as Record<string, unknown> | undefined)) {
      setNomClient(item.details?.client_name || ""); setEmailCommanditaire(item.recipient_email || "");
      setFormatFormation("inter");
      setFormationDemandee(item.details?.formation_name || "");
      setTypeSubrogation((item.details?.type_subrogation as "sans" | "avec" | "les2") || "les2");
    }
    historyHook.setHistoryDialogOpen(false);
    toast({ title: "Devis dupliqué", description: "Le formulaire a été pré-rempli avec les données du devis sélectionné." });
  };

  // Prefill from previous micro-devis sent for this CRM opportunity.
  // Run once per crmCardId: `user` object identity changes on every
  // TOKEN_REFRESHED (window focus), which would re-apply old values and
  // wipe fields the user just edited (e.g. dates de la formation).
  const prefilledCardRef = useRef<string | null>(null);
  useEffect(() => {
    if (searchParams.get("source") !== "crm") return;
    if (!crmCardId) return;
    if (!user) return; // wait for auth — activity_logs requires authenticated
    if (prefilledCardRef.current === crmCardId) return;
    prefilledCardRef.current = crmCardId;
    let cancelled = false;
    (async () => {
      // Fetch the few most recent devis for this card so we can fall back to
      // an older one if the latest was sent without a formula selection.
      const { data: rows } = await supabase
        .from("activity_logs")
        .select("details")
        .eq("action_type", "micro_devis_sent")
        .contains("details", { crm_card_id: crmCardId })
        .order("created_at", { ascending: false })
        .limit(5);
      if (cancelled || !rows || rows.length === 0) return;
      const list = rows as Array<{ details?: { form_data?: Record<string, unknown> } }>;
      // Prefer the most recent devis that actually has a selectedFormulaId;
      // otherwise fall back to the most recent one.
      const withFormula = list.find((r) => {
        const fid = r.details?.form_data?.selectedFormulaId;
        return typeof fid === "string" && fid.length > 0;
      });
      const chosen = withFormula || list[0];
      const fd = chosen.details?.form_data;
      if (applyDevisFormData(fd)) {
        toast({ title: "Devis précédent retrouvé", description: "Le formulaire a été pré-rempli avec le dernier devis envoyé pour cette opportunité." });
      }
    })();
    return () => { cancelled = true; };
  }, [crmCardId, user, searchParams, toast]);


  const onSearchSiren = async () => {
    const r = await sirenSearch.handleSearchSiren();
    if (r) {
      if (r.isPublicSector) {
        setTypeSubrogation("sans");
        setPublicSectorNotice(
          "Cet établissement est identifié comme un organisme public (catégorie juridique INSEE " +
          (r.categorieJuridique || "4xxx/7xxx") +
          "). Les organismes publics ne cotisent pas à un OPCO : la formation est financée sur leur budget propre, il n'y a donc pas de subrogation de paiement possible. Le devis sans subrogation est sélectionné par défaut (frais de dossier 150 €)."
        );
        toast({
          title: "Organisme public détecté",
          description: "Devis sans subrogation sélectionné automatiquement (pas d'OPCO pour le secteur public).",
        });
      } else {
        setPublicSectorNotice(null);
      }
      if (r.nomClient) setNomClient(r.nomClient);
      if (r.adresseClient) setAdresseClient(r.adresseClient);
      if (r.codePostalClient) setCodePostalClient(r.codePostalClient);
      if (r.villeClient) setVilleClient(r.villeClient);
      if (r.pays) setPays(r.pays);
      if (r.paysAutre) setPaysAutre(r.paysAutre);

      // Opportunity opened from CRM: persist SIREN data on the card so the
      // fiche shows the full address (not just what the quote snapshot holds).
      if (crmCardId) {
        const finalCountry = r.pays === "autre" ? (r.paysAutre || null) : "France";
        await supabase.from("crm_cards").update({
          siren: sirenSearch.siren || null,
          company: r.nomClient || null,
          address: r.adresseClient || null,
          postal_code: r.codePostalClient || null,
          city: r.villeClient || null,
          country: finalCountry,
        }).eq("id", crmCardId);
      }
    }
  };

  const getSelectedFormationConfig = (): FormationConfig | undefined =>
    configsHook.formationConfigs.find(f => f.formation_name === formationDemandee);

  const countParticipants = (): number => {
    if (!participants.trim()) return 1;
    return Math.max(1, participants.split(/[,;\n]/).filter(l => l.trim()).length);
  };

  const buildPayload = () => {
    const sc = getSelectedFormationConfig();
    if (!sc) return null;
    const ep = formulasHook.activeFormula?.prix ?? sc.prix;
    const ed = formulasHook.activeFormula?.duree_heures ?? sc.duree_heures;
    const fl = lieu === "autre" ? lieuAutre : lieu === "Chez le client" ? [adresseClient, `${codePostalClient} ${villeClient}`.trim()].filter(p => p).join(", ") : lieu;
    const fp = pays === "autre" ? paysAutre : "France";
    const np = countParticipants();
    const pl = participants.split(/[,;\n]/).map(p => p.trim()).filter(p => p.length > 0);
    const ct = includeCadeau ? "Chaque participant(e) aura : 1 kit de facilitation graphique ainsi qu'un accès illimité et à vie au e-learning de 25h pour continuer sa formation en facilitation graphique" : "";
    const label = formulasHook.selectedFormula ? `${formationDemandee} — ${formulasHook.selectedFormula}` : formationDemandee;
    const adresseCommanditaire = `${civiliteCommanditaire} ${nomCommanditaire}`.trim();
    const withSubrogation = typeSubrogation === "avec" || typeSubrogation === "les2";
    const totals = computeDevisTotals({ prixUnitaire: ep + calcFollowupAmount(followup), nbParticipants: np, variant: withSubrogation ? "avec" : "sans", remiseFraisAdmin });
    return {
      requestPayload: { nomClient, adresseClient, codePostalClient, villeClient, pays: fp, emailCommanditaire, adresseCommanditaire, noteDevis, formationDemandee: label, dateFormation, lieu: fl, includeCadeau, prix: ep, dureeHeures: ed, programmeUrl: sc.programme_url, nbParticipants: np, participants, remiseFraisAdmin, typeSubrogation },
      pdfMonkeyPayload: { client: { name: nomClient, address: adresseClient, zip: codePostalClient, city: villeClient, country: fp }, note: noteDevis || "", cadeau: ct, items: [{ name: label, participant_name: pl.length > 0 ? pl : [`${adresseCommanditaire} ${emailCommanditaire}`], date: dateFormation, place: fl, duration: `${ed}h`, quantity: np, unit_price: ep }].map((base) => buildMicroDevisItems({ name: label, unitPrice: ep, baseHours: ed, quantity: np, adminFee: totals.frais, discount: Math.max(0, totals.remise - totals.baseFrais), includedSessions: formulasHook.activeFormula?.coaching_sessions_count ?? 0, followup }).map((it) => ({ ...base, ...it }))).flat() },
    };
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const sc = getSelectedFormationConfig();
    if (!sc) { toastError(toast, "Veuillez sélectionner une formation"); return; }
    setSubmitting(true);
    try {
      const finalLieu = lieu === "autre" ? lieuAutre : lieu;
      const finalPays = pays === "autre" ? paysAutre : "France";
      const normalizedEmail = emailCommanditaire.trim().toLowerCase();
      const af = formulasHook.formationFormulas.find(f => f.name === formulasHook.selectedFormula);
      const ep = af?.prix ?? sc.prix;
      const ed = af?.duree_heures ?? sc.duree_heures;
      const label = formulasHook.selectedFormula ? `${formationDemandee} — ${formulasHook.selectedFormula}` : formationDemandee;
      const response = await supabase.functions.invoke("generate-micro-devis", {
        body: { nomClient, adresseClient, codePostalClient, villeClient, pays: finalPays, emailCommanditaire: normalizedEmail, adresseCommanditaire: `${civiliteCommanditaire} ${nomCommanditaire}`.trim(), noteDevis, formationDemandee: label, dateFormation, lieu: finalLieu, includeCadeau, prix: ep, dureeHeures: ed, followup: followup.addedSessions > 0 ? followup : undefined, programmeUrl: sc.programme_url, nbParticipants: countParticipants(), participants, typeSubrogation, remiseFraisAdmin, offrirFraisAdmin: remiseFraisAdmin > 0, typeDevis, formatFormation, formationLibre, dateFormationLibre, lieuAutre, selectedFormulaId: formulasHook.selectedFormulaId, ...(crmCardId && { crmCardId, senderEmail: user?.email }) }, // demo-safe: payload envoye a la generation du devis
      });
      if (response.error) throw new Error(response.error.message);
      toast({ title: typeSubrogation === "les2" ? "Devis envoyés !" : "Devis envoyé !", description: typeSubrogation === "les2" ? `Les 2 devis ont été générés et envoyés à ${normalizedEmail}` : `Le devis a été généré et envoyé à ${normalizedEmail}` });
      if (searchParams.get("source") === "crm") {
        // Clear the saved form draft so we don't restore old data next time
        try { sessionStorage.removeItem(STORAGE_KEY); } catch { /* noop */ }
        // Invalidate CRM cache so the card appears in its new column ("Devis envoyé")
        await queryClient.invalidateQueries({ queryKey: [CRM_QUERY_KEY] });
        queryClient.invalidateQueries({ queryKey: ["crm-sent-devis"] });
        setTimeout(() => {
          if (crmCardId) {
            navigate(`/crm/card/${crmCardId}`);
          } else {
            navigate("/crm");
          }
        }, 1500);
        return;
      }
      // Reset client-specific fields only — preserve formation, formule, lieu, date
      // so they can be reused for the next devis.
      setNomClient(""); setAdresseClient(""); setCodePostalClient(""); setVilleClient("");
      setPays("france"); setPaysAutre(""); setEmailCommanditaire(""); setCiviliteCommanditaire(""); setPrenomCommanditaire(""); setNomCommanditaire("");
      setNoteDevis(""); setParticipants(""); setIncludeCadeau(false);
    } catch (error: unknown) {
      console.error("Error generating micro-devis:", error);
      toastError(toast, error instanceof Error ? error : "Une erreur est survenue");
    } finally { setSubmitting(false); }
  };

  if (loading) {
    return (<ModuleLayout><div className="flex items-center justify-center h-64"><Spinner size="lg" className="text-primary" /></div></ModuleLayout>);
  }

  return (
    <ModuleLayout>
      <div className="max-w-4xl mx-auto p-4 sm:p-6 space-y-6">
        <PageHeader
          icon={FileText}
          title="Micro-devis"
          subtitle="Créez des devis rapides et simplifiés"
          actions={
            <DevisHistoryDialog
              historyDialogOpen={historyHook.historyDialogOpen}
              setHistoryDialogOpen={historyHook.setHistoryDialogOpen}
              historySearch={historyHook.historySearch}
              setHistorySearch={historyHook.setHistorySearch}
              loadingHistory={historyHook.loadingHistory}
              filteredHistory={historyHook.filteredHistory}
              onDuplicate={handleDuplicateDevis}
              onDelete={historyHook.handleDeleteDevis}
            />
          }
        />
        <Card className="border-2 shadow-xl">
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-8">
              <ClientInfoSection
                siren={sirenSearch.siren /* demo-safe: valeur de champ de formulaire */} setSiren={sirenSearch.setSiren}
                searchingSiren={sirenSearch.searchingSiren} onSearchSiren={onSearchSiren}
                nomClient={nomClient} setNomClient={setNomClient}
                searchingSirenByName={sirenSearch.searchingSirenByName}
                onSearchSirenByName={() => sirenSearch.handleSearchSirenByName(nomClient)}
                adresseClient={adresseClient} setAdresseClient={setAdresseClient}
                codePostalClient={codePostalClient} setCodePostalClient={setCodePostalClient}
                villeClient={villeClient} setVilleClient={setVilleClient}
                pays={pays} setPays={setPays} paysAutre={paysAutre} setPaysAutre={setPaysAutre}
                emailCommanditaire={emailCommanditaire} setEmailCommanditaire={setEmailCommanditaire}
                civiliteCommanditaire={civiliteCommanditaire} setCiviliteCommanditaire={setCiviliteCommanditaire}
                prenomCommanditaire={prenomCommanditaire} setPrenomCommanditaire={setPrenomCommanditaire}
                nomCommanditaire={nomCommanditaire} setNomCommanditaire={setNomCommanditaire}
              />

              <TypeDevisSection
                noteDevis={noteDevis} setNoteDevis={setNoteDevis}
              />

              {typeDevis === "formation" && (
                <FormationFormSection
                  formatFormation={formatFormation} setFormatFormation={setFormatFormation}
                  participants={participants} setParticipants={setParticipants}
                  prenomCommanditaire={prenomCommanditaire} nomCommanditaire={nomCommanditaire} emailCommanditaire={emailCommanditaire}
                  countParticipants={countParticipants}
                  formationDemandee={formationDemandee} setFormationDemandee={setFormationDemandee}
                  formationConfigs={configsHook.formationConfigs} loadingConfigs={configsHook.loadingConfigs}
                  demandByFormation={demandCounts.demandByFormation}
                  editingFormation={configsHook.editingFormation} setEditingFormation={configsHook.setEditingFormation}
                  configDialogOpen={configsHook.configDialogOpen} setConfigDialogOpen={configsHook.setConfigDialogOpen}
                  newFormation={configsHook.newFormation} setNewFormation={configsHook.setNewFormation}
                  onSaveConfig={configsHook.handleSaveFormationConfig} onAddConfig={configsHook.handleAddFormation}
                  onDeleteConfig={configsHook.handleDeleteFormation} onSetDefaultConfig={configsHook.handleSetDefault}
                  onMoveConfig={configsHook.handleMoveFormation}
                  formationFormulas={formulasHook.formationFormulas}
                  selectedFormulaId={formulasHook.selectedFormulaId} setSelectedFormulaId={formulasHook.setSelectedFormulaId}
                  dateFormation={dateFormation} setDateFormation={setDateFormation}
                  dateFormationLibre={dateFormationLibre} setDateFormationLibre={setDateFormationLibre}
                  formationDates={datesHook.formationDates} loadingDates={datesHook.loadingDates}
                  editingDate={datesHook.editingDate} setEditingDate={datesHook.setEditingDate}
                  datesDialogOpen={datesHook.datesDialogOpen} setDatesDialogOpen={datesHook.setDatesDialogOpen}
                  newDate={datesHook.newDate} setNewDate={datesHook.setNewDate}
                  onAddDate={datesHook.handleAddDate} onSetDefaultDate={datesHook.handleSetDefaultDate}
                  onDeleteDate={datesHook.handleDeleteDate} onSaveDate={datesHook.handleSaveDate}
                  lieu={lieu} setLieu={setLieu} lieuAutre={lieuAutre} setLieuAutre={setLieuAutre}
                  includeCadeau={includeCadeau} setIncludeCadeau={setIncludeCadeau}
                  typeSubrogation={typeSubrogation} setTypeSubrogation={setTypeSubrogation}
                  remiseFraisAdmin={remiseFraisAdmin} setRemiseFraisAdmin={setRemiseFraisAdmin}
                  publicSectorNotice={publicSectorNotice}
                  getSelectedFormationConfig={getSelectedFormationConfig}
                  onSelectInterSession={applyInterSession}
                  followupAmount={calcFollowupAmount(followup)}
                  followupBlock={formulasHook.activeFormula ? (
                    <MicroDevisFollowupBlock
                      value={followup} onChange={setFollowup}
                      includedSessions={formulasHook.activeFormula.coaching_sessions_count || 0}
                      baseHours={Number(formulasHook.activeFormula.duree_heures) || 0}
                      unitPrice={Number(formulasHook.activeFormula.prix) || 0} // demo-safe: prix catalogue de la formule, passe au calcul du suivi, pas une donnee client
                      alertThreshold={hourlyThreshold}
                    />
                  ) : null}
                />
              )}


              <div className="flex gap-3">
                <Dialog open={jsonPreviewOpen} onOpenChange={setJsonPreviewOpen}>
                  <DialogTrigger asChild>
                    <Button type="button" variant="outline" className="font-semibold py-6" disabled={!formationDemandee}>
                      <Eye className="w-5 h-5 mr-2" />Prévisualiser JSON
                    </Button>
                  </DialogTrigger>
                  <DialogContent className="w-full sm:max-w-3xl max-h-[85vh] overflow-y-auto">
                    <DialogHeader>
                      <DialogTitle>Prévisualisation du JSON PDF Monkey</DialogTitle>
                      <DialogDescription>Payload qui sera envoyé à PDF Monkey pour générer le devis</DialogDescription>
                    </DialogHeader>
                    <div className="mt-4">
                      <pre className="bg-muted p-4 rounded-lg text-sm overflow-x-auto whitespace-pre-wrap">
                        {JSON.stringify(buildPayload()?.pdfMonkeyPayload, null, 2)}
                      </pre>
                    </div>
                  </DialogContent>
                </Dialog>
                <Button type="submit" className="flex-1 font-semibold text-lg py-6" disabled={submitting || !typeDevis}>
                  {submitting ? (<><Loader2 className="w-5 h-5 animate-spin mr-2" />Génération en cours...</>) : (<><Send className="w-5 h-5 mr-2" />Générer le micro-devis</>)}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      </div>
    </ModuleLayout>
  );
};

export default MicroDevis;
