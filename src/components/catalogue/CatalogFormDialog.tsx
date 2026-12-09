import { useState, useEffect, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Loader2, Plus, Trash2, ChevronDown, ChevronUp, Check } from "lucide-react";
import { Spinner } from "@/components/ui/spinner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { VoiceTextarea } from "@/components/ui/voice-textarea";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/hooks/use-toast";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { NSF_CODES } from "@/lib/nsfCodes";
import { cn } from "@/lib/utils";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import PrerequisitesEditor from "@/components/formations/PrerequisitesEditor";
import ObjectivesEditor from "@/components/formations/ObjectivesEditor";
import ProgramSelector from "@/components/formations/ProgramSelector";
import type { FormationFormula } from "@/types/training";
import { EXPERTISE_OPTIONS } from "@/lib/lmsCourseMeta";

const NO_EXPERTISE = "none";
const CATALOG_EXPERTISE_VALUES = ["facilitation_graphique", "agilite", "intelligence_collective"] as const;
const CATALOG_EXPERTISE_OPTIONS = EXPERTISE_OPTIONS.filter((o) =>
  (CATALOG_EXPERTISE_VALUES as readonly string[]).includes(o.value),
);


interface CatalogEntry {
  id: string;
  formation_name: string;
  prix: number;
  duree_heures: number;
  programme_url: string | null;
  objectives: string[] | null;
  prerequisites: string[] | null;
  no_prerequisites?: boolean | null;
  supports_url: string | null;
  elearning_access_email_content: string | null;
  supertilt_link: string | null;
  woocommerce_product_id: number | null;
  description: string | null;
  is_active: boolean;
  is_permanent: boolean;
  display_order: number;
  expertise?: string | null;
  is_featured?: boolean | null;
}

interface FormulaEdit {
  id?: string;
  name: string;
  duree_heures: string;
  prix: string;
  elearning_access_email_content: string;
  woocommerce_product_id: string;
  learndash_course_id: string;
  supports_url: string;
  coaching_sessions_count: string;
  _deleted?: boolean;
}

interface CatalogFormDialogProps {
  open: boolean;
  onClose: (saved: boolean) => void;
  entry: CatalogEntry | null;
  onDelete?: (id: string) => void;
  trainingCount?: number;
}

const CatalogFormDialog = ({ open, onClose, entry, onDelete, trainingCount = 0 }: CatalogFormDialogProps) => {
  const [saving, setSaving] = useState(false);
  const [autoSaving, setAutoSaving] = useState(false);
  const [lastSaved, setLastSaved] = useState<Date | null>(null);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const { toast } = useToast();

  // Form state
  const [formationName, setFormationName] = useState("");
  const [description, setDescription] = useState("");
  const [prix, setPrix] = useState("");
  const [dureeHeures, setDureeHeures] = useState("");
  const [programmeUrl, setProgrammeUrl] = useState("");
  const [supportsUrl, setSupportsUrl] = useState("");
  const [supertiltLink, setSupertiltLink] = useState("");
  const [requiredEquipment, setRequiredEquipment] = useState("");
  const [objectives, setObjectives] = useState<string[]>([]);
  const [prerequisites, setPrerequisites] = useState<string[]>([]);
  const [noPrerequisites, setNoPrerequisites] = useState(false);
  const [elearningAccessEmailContent, setElearningAccessEmailContent] = useState("");
  const [woocommerceProductId, setWoocommerceProductId] = useState("");
  const [codeSpecialiteNsf, setCodeSpecialiteNsf] = useState("");
  const [labelSpecialiteNsf, setLabelSpecialiteNsf] = useState("");
  // Indicateur 1 : mentions que le décret 2026-728 rend explicitement exigibles.
  const [recognitionType, setRecognitionType] = useState("");
  const [fundingTerms, setFundingTerms] = useState("");
  const [accessDelay, setAccessDelay] = useState("");
  const [accessibilityTerms, setAccessibilityTerms] = useState("");
  const [formatFormation, setFormatFormation] = useState("");
  const [isActive, setIsActive] = useState(true);
  const [expertise, setExpertise] = useState(NO_EXPERTISE);
  const [isFeatured, setIsFeatured] = useState(false);
  const [formulas, setFormulas] = useState<FormulaEdit[]>([]);
  const [expandedFormula, setExpandedFormula] = useState<number | null>(null);

  // Auto-save refs
  const saveTimerRef = useRef<ReturnType<typeof setTimeout>>();
  const lastSavedHashRef = useRef("");
  const skipNextAutoSave = useRef(0);
  const formValuesRef = useRef<Record<string, unknown>>({});

  const formulaFromDb = (f: FormationFormula): FormulaEdit => ({
    id: f.id,
    name: f.name,
    duree_heures: f.duree_heures != null ? String(f.duree_heures) : "",
    prix: f.prix != null ? String(f.prix) : "",
    elearning_access_email_content: f.elearning_access_email_content || "",
    woocommerce_product_id: f.woocommerce_product_id != null ? String(f.woocommerce_product_id) : "",
    learndash_course_id: f.learndash_course_id != null ? String(f.learndash_course_id) : "",
    supports_url: f.supports_url || "",
    coaching_sessions_count: f.coaching_sessions_count ? String(f.coaching_sessions_count) : "0",
  });

  // Always keep latest values in ref
  formValuesRef.current = {
    formationName, description, prix, dureeHeures, programmeUrl, supportsUrl,
    supertiltLink, requiredEquipment, objectives, prerequisites, noPrerequisites,
    elearningAccessEmailContent, woocommerceProductId, codeSpecialiteNsf, labelSpecialiteNsf,
    recognitionType, fundingTerms, accessDelay, accessibilityTerms, formatFormation, isActive,
    expertise, isFeatured,
    formulas,
  };

  // Form state hash for change detection
  const activeFormulas = formulas.filter((f) => !f._deleted);
  const formHash = JSON.stringify({
    formationName, description, prix, dureeHeures, programmeUrl, supportsUrl,
    supertiltLink, requiredEquipment, objectives, prerequisites, noPrerequisites,
    elearningAccessEmailContent, woocommerceProductId, codeSpecialiteNsf, labelSpecialiteNsf,
    recognitionType, fundingTerms, accessDelay, accessibilityTerms, formatFormation, isActive,
    expertise, isFeatured,
    fml: activeFormulas.map(f => `${f.id || ""}|${f.name}|${f.duree_heures}|${f.prix}|${f.woocommerce_product_id}|${f.learndash_course_id}|${f.supports_url}|${f.elearning_access_email_content}`), // demo-safe: empreinte pour l'auto-save, non affichee
  });

  // Shared save logic (used by both auto-save and manual create)
  const doSave = async (entryId: string) => {
    const v = formValuesRef.current as {
      formationName: string; description: string; prix: string; dureeHeures: string;
      programmeUrl: string; supportsUrl: string; supertiltLink: string;
      requiredEquipment: string;
      objectives: string[]; prerequisites: string[]; noPrerequisites: boolean;
      elearningAccessEmailContent: string; woocommerceProductId: string;
      codeSpecialiteNsf: string; labelSpecialiteNsf: string;
      recognitionType: string; fundingTerms: string;
      accessDelay: string; accessibilityTerms: string; formatFormation: string;
      isActive: boolean; expertise: string; isFeatured: boolean; formulas: FormulaEdit[];
    };

    if (!v.formationName.trim()) return;

    const payload = {
      formation_name: v.formationName.trim(),
      description: v.description.trim() || null,
      prix: v.prix ? parseFloat(v.prix) : 0,
      duree_heures: v.dureeHeures ? parseFloat(v.dureeHeures) : 0,
      programme_url: v.programmeUrl.trim() || null,
      supports_url: v.supportsUrl.trim() || null,
      supertilt_link: v.supertiltLink.trim() || null,
      required_equipment: v.requiredEquipment.trim() || null,
      objectives: v.objectives,
      prerequisites: v.prerequisites,
      no_prerequisites: v.noPrerequisites,
      elearning_access_email_content: v.elearningAccessEmailContent.trim() || null,
      woocommerce_product_id: v.woocommerceProductId ? parseInt(v.woocommerceProductId, 10) : null,
      code_specialite_nsf: v.codeSpecialiteNsf.trim() || null,
      label_specialite_nsf: v.labelSpecialiteNsf.trim() || null,
      recognition_type: v.recognitionType || null,
      funding_terms: v.fundingTerms.trim() || null,
      access_delay: v.accessDelay.trim() || null,
      accessibility_terms: v.accessibilityTerms.trim() || null,
      format_formation: v.formatFormation || null,
      is_active: v.isActive,
      expertise: v.expertise && v.expertise !== NO_EXPERTISE ? v.expertise : null,
      is_featured: v.isFeatured,
    };

    const { error } = await supabase
      .from("formation_configs")
      // Colonnes expertise / is_featured ajoutées par migration : types générés en retard.
      .update(payload as never)
      .eq("id", entryId);
    if (error) throw error;

    // Save formulas
    const allFormulas = v.formulas;
    const active = allFormulas.filter((f) => !f._deleted);
    const deletedIds = allFormulas.filter((f) => f._deleted && f.id).map((f) => f.id!);

    if (deletedIds.length > 0) {
      await supabase.from("formation_formulas").delete().in("id", deletedIds);
    }

    for (let i = 0; i < active.length; i++) {
      const f = active[i];
      if (!f.name.trim()) continue;

      const formulaPayload = {
        formation_config_id: entryId,
        name: f.name.trim(),
        duree_heures: f.duree_heures ? parseFloat(f.duree_heures) : null,
        prix: f.prix ? parseFloat(f.prix) : null,
        elearning_access_email_content: f.elearning_access_email_content.trim() || null,
        woocommerce_product_id: f.woocommerce_product_id ? parseInt(f.woocommerce_product_id, 10) : null,
        learndash_course_id: f.learndash_course_id ? parseInt(f.learndash_course_id, 10) : null,
        supports_url: f.supports_url.trim() || null,
        coaching_sessions_count: f.coaching_sessions_count ? parseInt(f.coaching_sessions_count, 10) : 0,
        display_order: i,
      };

      if (f.id) {
        await supabase.from("formation_formulas").update(formulaPayload).eq("id", f.id);
      } else {
        await supabase.from("formation_formulas").insert(formulaPayload);
      }
    }

    // Reload formulas to get proper IDs and clean up deleted ones
    const { data: freshFormulas } = await supabase
      .from("formation_formulas")
      .select("*")
      .eq("formation_config_id", entryId)
      .order("display_order");

    if (freshFormulas) {
      skipNextAutoSave.current++;
      setFormulas(freshFormulas.map(formulaFromDb));
    }
  };

  // Auto-save effect (edit mode only)
  useEffect(() => {
    if (!entry || !open) return;

    if (skipNextAutoSave.current > 0) {
      skipNextAutoSave.current--;
      lastSavedHashRef.current = formHash;
      return;
    }

    // Skip if nothing changed since last save (or initial load)
    if (formHash === lastSavedHashRef.current) return;

    // If lastSavedHashRef is empty, this is the initial load - just record state
    if (!lastSavedHashRef.current) {
      lastSavedHashRef.current = formHash;
      return;
    }

    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);

    saveTimerRef.current = setTimeout(async () => {
      setAutoSaving(true);
      try {
        await doSave(entry.id);
        lastSavedHashRef.current = formHash;
        setLastSaved(new Date());
      } catch (error) {
        console.error("Auto-save error:", error);
      } finally {
        setAutoSaving(false);
      }
    }, 800);

    return () => {
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [formHash, entry, open]);

  // Reset form when dialog opens/entry changes
  useEffect(() => {
    if (open) {
      lastSavedHashRef.current = "";
      skipNextAutoSave.current = 0;
      setLastSaved(null);
      setAutoSaving(false);

      if (entry) {
        setFormationName(entry.formation_name);
        setDescription(entry.description || "");
        setPrix(String(entry.prix || ""));
        setDureeHeures(String(entry.duree_heures || ""));
        setProgrammeUrl(entry.programme_url || "");
        setSupportsUrl(entry.supports_url || "");
        setSupertiltLink((entry as unknown as { supertilt_link?: string | null }).supertilt_link || "");
        setRequiredEquipment((entry as unknown as { required_equipment?: string | null }).required_equipment || "");
        setObjectives(entry.objectives || []);
        setPrerequisites(entry.prerequisites || []);
        setNoPrerequisites(!!entry.no_prerequisites);
        setElearningAccessEmailContent(entry.elearning_access_email_content || "");
        setWoocommerceProductId(entry.woocommerce_product_id ? String(entry.woocommerce_product_id) : "");
        setCodeSpecialiteNsf((entry as unknown as { code_specialite_nsf?: string | null }).code_specialite_nsf || "");
        setLabelSpecialiteNsf((entry as unknown as { label_specialite_nsf?: string | null }).label_specialite_nsf || "");
        setRecognitionType((entry as unknown as { recognition_type?: string | null }).recognition_type || "");
        setFundingTerms((entry as unknown as { funding_terms?: string | null }).funding_terms || "");
        setAccessDelay((entry as unknown as { access_delay?: string | null }).access_delay || "");
        setAccessibilityTerms((entry as unknown as { accessibility_terms?: string | null }).accessibility_terms || "");
        setFormatFormation((entry as unknown as { format_formation?: string | null }).format_formation || "");
        setIsActive(entry.is_active);
        setExpertise(entry.expertise || NO_EXPERTISE);
        setIsFeatured(!!entry.is_featured);
        // Load formulas from DB
        supabase
          .from("formation_formulas")
          .select("*")
          .eq("formation_config_id", entry.id)
          .order("display_order")
          .then(({ data }) => {
            const loaded = (data || []).map(formulaFromDb);
            // Only skip auto-save if loading formulas will actually change the hash.
            // Otherwise the skip counter stays stuck and silently swallows the user's
            // next real edit (e.g. NSF selection).
            if (loaded.length > 0) {
              skipNextAutoSave.current++;
            }
            setFormulas(loaded);
          });
      } else {
        setFormationName("");
        setDescription("");
        setPrix("");
        setDureeHeures("");
        setProgrammeUrl("");
        setSupportsUrl("");
        setSupertiltLink("");
        setRequiredEquipment("");
        setObjectives([]);
        setPrerequisites([]);
        setNoPrerequisites(false);
        setElearningAccessEmailContent("");
        setWoocommerceProductId("");
        setCodeSpecialiteNsf("");
        setLabelSpecialiteNsf("");
        setRecognitionType("");
        setFundingTerms("");
        setAccessDelay("");
        setAccessibilityTerms("");
        setFormatFormation("");
        setIsActive(true);
        setExpertise(NO_EXPERTISE);
        setIsFeatured(false);
        setFormulas([]);
      }
      setExpandedFormula(null);
    }
  }, [open, entry]);

  // Flush pending auto-save and close
  const handleClose = (saved: boolean) => {
    if (saveTimerRef.current) {
      clearTimeout(saveTimerRef.current);
      // Fire save immediately if there are pending changes
      if (entry && formHash !== lastSavedHashRef.current) {
        doSave(entry.id).catch(console.error);
      }
    }
    onClose(saved);
  };

  // Create new entry (manual submit for create mode only)
  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!formationName.trim()) {
      toast({
        title: "Champ requis",
        description: "Le nom de la formation est obligatoire.",
        variant: "destructive",
      });
      return;
    }

    setSaving(true);
    try {
      const payload = {
        formation_name: formationName.trim(),
        description: description.trim() || null,
        prix: prix ? parseFloat(prix) : 0,
        duree_heures: dureeHeures ? parseFloat(dureeHeures) : 0,
        programme_url: programmeUrl.trim() || null,
        supports_url: supportsUrl.trim() || null,
        supertilt_link: supertiltLink.trim() || null,
        required_equipment: requiredEquipment.trim() || null,
        objectives,
        prerequisites,
        no_prerequisites: noPrerequisites,
        elearning_access_email_content: elearningAccessEmailContent.trim() || null,
        woocommerce_product_id: woocommerceProductId ? parseInt(woocommerceProductId, 10) : null,
        code_specialite_nsf: codeSpecialiteNsf.trim() || null,
        label_specialite_nsf: labelSpecialiteNsf.trim() || null,
        recognition_type: recognitionType || null,
        funding_terms: fundingTerms.trim() || null,
        access_delay: accessDelay.trim() || null,
        accessibility_terms: accessibilityTerms.trim() || null,
        format_formation: formatFormation || null,
        is_active: isActive,
        expertise: expertise !== NO_EXPERTISE ? expertise : null,
        is_featured: isFeatured,
      };

      // Insert — get max display_order
      const { data: maxOrder } = await supabase
        .from("formation_configs")
        .select("display_order")
        .order("display_order", { ascending: false })
        .limit(1)
        .maybeSingle();

      const { data: inserted, error } = await supabase
        .from("formation_configs")
        .insert({
          ...payload,
          display_order: (maxOrder?.display_order || 0) + 1,
        } as never)
        .select("id")
        .single();
      if (error) throw error;

      // Save formulas for new entry
      const active = formulas.filter((f) => !f._deleted);
      for (let i = 0; i < active.length; i++) {
        const f = active[i];
        if (!f.name.trim()) continue;
        await supabase.from("formation_formulas").insert({
          formation_config_id: inserted.id,
          name: f.name.trim(),
          duree_heures: f.duree_heures ? parseFloat(f.duree_heures) : null,
          prix: f.prix ? parseFloat(f.prix) : null,
          elearning_access_email_content: f.elearning_access_email_content.trim() || null,
          woocommerce_product_id: f.woocommerce_product_id ? parseInt(f.woocommerce_product_id, 10) : null,
          learndash_course_id: f.learndash_course_id ? parseInt(f.learndash_course_id, 10) : null,
          supports_url: f.supports_url.trim() || null,
          display_order: i,
        });
      }

      toast({
        title: "Créée",
        description: "Formation ajoutée au catalogue.",
      });

      onClose(true);
    } catch (error: unknown) {
      console.error("Error creating catalog entry:", error);
      toast({
        title: "Erreur",
        description: error instanceof Error ? error.message : "Impossible de créer.",
        variant: "destructive",
      });
    } finally {
      setSaving(false);
    }
  };

  const hasFormulas = formulas.filter((f) => !f._deleted).length > 0;

  return (
    <Dialog open={open} onOpenChange={(isOpen) => !isOpen && handleClose(!!entry)}>
      <DialogContent className="w-full sm:max-w-2xl max-h-[90vh] overflow-y-auto overflow-x-hidden" onPointerDownOutside={(e) => e.preventDefault()} onInteractOutside={(e) => e.preventDefault()}>
        <DialogHeader>
          <DialogTitle>
            {entry ? "Modifier la formation" : "Nouvelle formation au catalogue"}
          </DialogTitle>
          {entry && (
            <div className="flex items-center gap-2 text-xs text-muted-foreground pt-1">
              {autoSaving ? (
                <>
                  <Loader2 className="h-3 w-3 animate-spin" />
                  Enregistrement...
                </>
              ) : lastSaved ? (
                <>
                  <Check className="h-3 w-3 text-green-600" />
                  Sauvegardé
                </>
              ) : null}
            </div>
          )}
        </DialogHeader>

        <form onSubmit={entry ? (e) => e.preventDefault() : handleCreate} className="space-y-6">
          {/* Basic info */}
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="formationName">Nom de la formation *</Label>
              <Input
                id="formationName"
                value={formationName}
                onChange={(e) => setFormationName(e.target.value)}
                placeholder="Ex: Facilitation Graphique"
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="description">Description</Label>
              <VoiceTextarea
                id="description"
                value={description}
                onValueChange={setDescription}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Description courte de la formation..."
                rows={2}
              />
            </div>

            {/* Intra-entreprise: duration + price */}
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="dureeHeures">Durée intra (heures)</Label>
                <Input
                  id="dureeHeures"
                  type="number"
                  min="0"
                  step="0.5"
                  value={dureeHeures}
                  onChange={(e) => setDureeHeures(e.target.value)}
                  placeholder="Ex: 14"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="prix">Prix intra HT (€)</Label>
                <Input
                  id="prix"
                  type="number"
                  min="0"
                  step="0.01"
                  value={prix}
                  onChange={(e) => setPrix(e.target.value)}
                  placeholder="Ex: 1490"
                />
              </div>
            </div>

            {/* Expertise + mise en avant (recommandations apprenant) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="expertise">Expertise</Label>
                <Select value={expertise} onValueChange={setExpertise}>
                  <SelectTrigger id="expertise">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={NO_EXPERTISE}>Non renseignée</SelectItem>
                    {CATALOG_EXPERTISE_OPTIONS.map((o) => (
                      <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="flex items-center gap-3 sm:pt-8">
                <Switch id="isFeatured" checked={isFeatured} onCheckedChange={setIsFeatured} />
                <Label htmlFor="isFeatured">Mise en avant</Label>
              </div>
            </div>

            {/* BPF — Spécialité NSF */}
            <NsfSpecialiteSelector
              code={codeSpecialiteNsf}
              label={labelSpecialiteNsf}
              onSelect={(c, l) => {
                setCodeSpecialiteNsf(c);
                setLabelSpecialiteNsf(l);
              }}
            />

            {/* Information du public — indicateur 1 du référentiel qualité */}
            <div className="space-y-3 rounded-md border p-3">
              <div className="space-y-1">
                <Label>Information du public</Label>
                <p className="text-xs text-muted-foreground">
                  Mentions exigibles sur toute communication de cette formation. La
                  communication ne doit comporter aucune mention de nature à induire
                  le public en erreur, notamment sur les droits conférés par la formation.
                </p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="recognitionType">Type de reconnaissance délivrée</Label>
                <Select value={recognitionType || "none"} onValueChange={(v) => setRecognitionType(v === "none" ? "" : v)}>
                  <SelectTrigger id="recognitionType">
                    <SelectValue placeholder="Non renseigné" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Non renseigné</SelectItem>
                    <SelectItem value="attestation_formation">Attestation de formation</SelectItem>
                    <SelectItem value="attestation_competences">Attestation de compétences</SelectItem>
                    <SelectItem value="autre">Autre</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {/* La colonne existait en base mais n'était ni lue ni écrite par
                  cet écran : quatre formations portaient une valeur que personne
                  ne pouvait voir ni corriger. */}
              <div className="space-y-2">
                <Label htmlFor="formatFormation">Modalité par défaut</Label>
                <Select value={formatFormation || "none"} onValueChange={(v) => setFormatFormation(v === "none" ? "" : v)}>
                  <SelectTrigger id="formatFormation">
                    <SelectValue placeholder="Non renseignée" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Non renseignée</SelectItem>
                    <SelectItem value="presentiel">Présentiel</SelectItem>
                    <SelectItem value="classe_virtuelle">Classe virtuelle</SelectItem>
                    <SelectItem value="e_learning">E-learning</SelectItem>
                    <SelectItem value="intra">Intra</SelectItem>
                    <SelectItem value="mixte">Mixte</SelectItem>
                  </SelectContent>
                </Select>
                <p className="text-xs text-muted-foreground">
                  Modalité la plus courante de cette formation. Chaque session garde la sienne.
                </p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="accessDelay">Délai d'accès</Label>
                <Input
                  id="accessDelay"
                  value={accessDelay}
                  onChange={(e) => setAccessDelay(e.target.value)}
                  placeholder="Ex : inscription jusqu'à 15 jours ouvrés avant le démarrage"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="fundingTerms">Modalités de financement</Label>
                <Textarea
                  id="fundingTerms"
                  value={fundingTerms}
                  onChange={(e) => setFundingTerms(e.target.value)}
                  placeholder="Ex : financement direct, prise en charge OPCO sur devis"
                  rows={2}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="accessibilityTerms">Accessibilité aux personnes en situation de handicap</Label>
                <Textarea
                  id="accessibilityTerms"
                  value={accessibilityTerms}
                  onChange={(e) => setAccessibilityTerms(e.target.value)}
                  placeholder="Ex : aménagements possibles, contact du référent handicap"
                  rows={2}
                />
              </div>
            </div>



            {/* Inter-entreprise formulas */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label>Formules inter-entreprise</Label>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-7 text-xs"
                  onClick={() => {
                    // Prevent immediate auto-save from removing a newly added (still empty) formula
                    skipNextAutoSave.current++;
                    const nextVisibleIdx = formulas.filter((f) => !f._deleted).length;
                    setFormulas((prev) => [
                      ...prev,
                      {
                        name: "",
                        duree_heures: "",
                        prix: "",
                        elearning_access_email_content: "",
                        woocommerce_product_id: "",
                        learndash_course_id: "",
                        supports_url: "",
                        coaching_sessions_count: "0",
                      },
                    ]);
                    setExpandedFormula(nextVisibleIdx);
                  }}
                >
                  <Plus className="h-3 w-3 mr-1" />
                  Ajouter une formule
                </Button>
              </div>
              <p className="text-xs text-muted-foreground">
                Chaque formule inter-entreprise a son propre tarif, durée, etc.
              </p>
              {hasFormulas && (
                <div className="space-y-2 pt-1">
                  {formulas.map((formula, idx) => {
                    if (formula._deleted) return null;
                    const visibleIdx = formulas.slice(0, idx).filter((f) => !f._deleted).length;
                    const isExpanded = expandedFormula === visibleIdx;
                    return (
                      <div key={idx} className="border rounded-lg">
                        <div
                          className="flex items-center justify-between px-3 py-2 cursor-pointer hover:bg-muted/50"
                          onClick={() => setExpandedFormula(isExpanded ? null : visibleIdx)}
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            {isExpanded ? <ChevronUp className="h-3.5 w-3.5 shrink-0" /> : <ChevronDown className="h-3.5 w-3.5 shrink-0" />}
                            <span className="text-sm font-medium truncate">
                              {formula.name || "Nouvelle formule"}
                            </span>
                            {(formula.prix || formula.duree_heures) && ( /* demo-safe: tarif du catalogue SuperTilt, pas une donnee client */
                              <span className="text-xs text-muted-foreground shrink-0">
                                {formula.prix ? `${formula.prix}€` : "" /* demo-safe: tarif du catalogue SuperTilt, pas une donnee client */}{formula.prix && formula.duree_heures ? " · " : ""}{formula.duree_heures ? `${formula.duree_heures}h` : ""}
                              </span>
                            )}
                          </div>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            className="h-6 w-6 p-0 text-destructive hover:text-destructive shrink-0"
                            onClick={(e) => {
                              e.stopPropagation();
                              setFormulas((prev) =>
                                prev.map((f, i) => (i === idx ? { ...f, _deleted: true } : f))
                              );
                              if (isExpanded) setExpandedFormula(null);
                            }}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                        {isExpanded && (
                          <div className="px-3 pb-3 space-y-3 border-t pt-3" onClick={(e) => e.stopPropagation()} onMouseDown={(e) => e.stopPropagation()}>
                            <div className="space-y-1">
                              <Label className="text-xs">Nom *</Label>
                              <Input
                                value={formula.name}
                                onChange={(e) =>
                                  setFormulas((prev) =>
                                    prev.map((f, i) => (i === idx ? { ...f, name: e.target.value } : f))
                                  )
                                }
                                placeholder="Ex: Solo, Communauté, Coachée..."
                                className="h-8 text-sm"
                              />
                            </div>
                            <div className="grid grid-cols-2 gap-3">
                              <div className="space-y-1">
                                <Label className="text-xs">Durée (heures)</Label>
                                <Input
                                  type="number"
                                  min="0"
                                  step="0.5"
                                  value={formula.duree_heures}
                                  onChange={(e) =>
                                    setFormulas((prev) =>
                                      prev.map((f, i) => (i === idx ? { ...f, duree_heures: e.target.value } : f))
                                    )
                                  }
                                  placeholder="Ex: 25"
                                  className="h-8 text-sm"
                                />
                              </div>
                              <div className="space-y-1">
                                <Label className="text-xs">Tarif HT (€)</Label>
                                <Input
                                  type="number"
                                  min="0"
                                  step="0.01"
                                  value={formula.prix}
                                  onChange={(e) =>
                                    setFormulas((prev) =>
                                      prev.map((f, i) => (i === idx ? { ...f, prix: e.target.value } : f))
                                    )
                                  }
                                  placeholder="Ex: 490"
                                  className="h-8 text-sm"
                                />
                              </div>
                            </div>
                            <div className="grid grid-cols-2 gap-3">
                              <div className="space-y-1">
                                <Label className="text-xs">ID Produit WooCommerce</Label>
                                <Input
                                  type="number"
                                  min="1"
                                  value={formula.woocommerce_product_id}
                                  onChange={(e) =>
                                    setFormulas((prev) =>
                                      prev.map((f, i) => (i === idx ? { ...f, woocommerce_product_id: e.target.value } : f))
                                    )
                                  }
                                  placeholder="Ex: 1234"
                                  className="h-8 text-sm"
                                />
                              </div>
                              <div className="space-y-1">
                                <Label className="text-xs">ID Cours LearnDash</Label>
                                <Input
                                  type="number"
                                  min="1"
                                  value={formula.learndash_course_id}
                                  onChange={(e) =>
                                    setFormulas((prev) =>
                                      prev.map((f, i) => (i === idx ? { ...f, learndash_course_id: e.target.value } : f))
                                    )
                                  }
                                  placeholder="Ex: 5678"
                                  className="h-8 text-sm"
                                />
                              </div>
                            </div>
                            <div className="grid grid-cols-2 gap-3">
                              <div className="space-y-1">
                                <Label className="text-xs">URL des supports</Label>
                                <Input
                                  value={formula.supports_url}
                                  onChange={(e) =>
                                    setFormulas((prev) =>
                                      prev.map((f, i) => (i === idx ? { ...f, supports_url: e.target.value } : f))
                                    )
                                  }
                                  placeholder="https://..."
                                  className="h-8 text-sm"
                                />
                              </div>
                            </div>
                            <div className="space-y-1">
                              <Label className="text-xs">Séances de coaching individuel incluses</Label>
                              <Input
                                type="number"
                                min="0"
                                value={formula.coaching_sessions_count}
                                onChange={(e) =>
                                  setFormulas((prev) =>
                                    prev.map((f, i) => (i === idx ? { ...f, coaching_sessions_count: e.target.value } : f))
                                  )
                                }
                                placeholder="0"
                                className="h-8 text-sm"
                              />
                              <p className="text-xs text-muted-foreground">
                                Nombre de séances de coaching individuel incluses dans cette formule (0 = pas de coaching)
                              </p>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="flex items-center gap-3">
              <Switch
                id="isActive"
                checked={isActive}
                onCheckedChange={setIsActive}
              />
              <Label htmlFor="isActive">Formation active (visible lors de la création de sessions)</Label>
            </div>
          </div>

          {/* Content section */}
          <Accordion type="multiple" defaultValue={entry ? ["content", "elearning", "woocommerce"] : ["content"]}>
            <AccordionItem value="content">
              <AccordionTrigger>Contenu pédagogique</AccordionTrigger>
              <AccordionContent className="space-y-4 pt-2">
                <div className="space-y-2">
                  <Label>Objectifs pédagogiques</Label>
                  <ObjectivesEditor
                    objectives={objectives}
                    onObjectivesChange={setObjectives}
                    programFileUrl={programmeUrl}
                  />
                </div>

                <div className="space-y-2">
                  <Label>Prérequis</Label>
                  <PrerequisitesEditor
                    prerequisites={prerequisites}
                    onPrerequisitesChange={setPrerequisites}
                    noPrerequisites={noPrerequisites}
                    onNoPrerequisitesChange={setNoPrerequisites}
                    programFileUrl={programmeUrl}
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="programmeUrl">URL du programme (PDF)</Label>
                  <ProgramSelector
                    programFileUrl={programmeUrl}
                    onProgramChange={setProgrammeUrl}
                    userId=""
                  />
                </div>

                {!hasFormulas && (
                  <div className="space-y-2">
                    <Label htmlFor="supportsUrl">URL des supports pédagogiques (intra)</Label>
                    <Input
                      id="supportsUrl"
                      value={supportsUrl}
                      onChange={(e) => setSupportsUrl(e.target.value)}
                      placeholder="https://..."
                    />
                  </div>
                )}

                <div className="space-y-2">
                  <Label htmlFor="supertiltLink">Lien SuperTilt (page produit)</Label>
                  <Input
                    id="supertiltLink"
                    value={supertiltLink}
                    onChange={(e) => setSupertiltLink(e.target.value)}
                    placeholder="https://supertilt.fr/..."
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="requiredEquipment">Matériel obligatoire</Label>
                  <Textarea
                    id="requiredEquipment"
                    value={requiredEquipment}
                    onChange={(e) => setRequiredEquipment(e.target.value)}
                    placeholder="Ex: Ordinateur portable avec webcam, casque audio, feutres de couleur..."
                    rows={2}
                  />
                  <p className="text-xs text-muted-foreground">
                    Si renseigné, le matériel sera affiché dans la checklist logistique de chaque session.
                  </p>
                </div>
              </AccordionContent>
            </AccordionItem>

            {!hasFormulas && (
              <>
                <AccordionItem value="woocommerce">
                  <AccordionTrigger>WooCommerce (intra)</AccordionTrigger>
                  <AccordionContent className="space-y-4 pt-2">
                    <div className="space-y-2">
                      <Label htmlFor="woocommerceProductId">ID Produit WooCommerce</Label>
                      <Input
                        id="woocommerceProductId"
                        type="number"
                        min="1"
                        value={woocommerceProductId}
                        onChange={(e) => setWoocommerceProductId(e.target.value)}
                        placeholder="Ex: 1234"
                      />
                      <p className="text-xs text-muted-foreground">
                        L'ID du produit dans votre boutique WooCommerce.
                        Visible dans l'URL d'édition du produit : post.php?post=<strong>1234</strong>.
                      </p>
                    </div>
                  </AccordionContent>
                </AccordionItem>
              </>
            )}
          </Accordion>

          {/* Actions */}
          <div className="flex items-center gap-3 pt-4 border-t">
            {entry && onDelete && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="text-destructive hover:text-destructive hover:bg-destructive/10"
                disabled={trainingCount > 0}
                title={trainingCount > 0 ? "Impossible de supprimer : des sessions existent" : "Supprimer cette formation"}
                onClick={() => setDeleteConfirmOpen(true)}
              >
                <Trash2 className="h-4 w-4 mr-1" />
                Supprimer
              </Button>
            )}
            <div className="flex-1" />
            {entry ? (
              <Button
                type="button"
                variant="outline"
                onClick={() => handleClose(true)}
              >
                Fermer
              </Button>
            ) : (
              <>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => onClose(false)}
                >
                  Annuler
                </Button>
                <Button type="submit" disabled={saving}>
                  {saving ? (
                    <>
                      <Spinner className="mr-2" />
                      Enregistrement...
                    </>
                  ) : (
                    "Créer"
                  )}
                </Button>
              </>
            )}
          </div>
        </form>
      </DialogContent>

      {/* Delete confirmation */}
      <AlertDialog open={deleteConfirmOpen} onOpenChange={setDeleteConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Supprimer cette formation du catalogue ?</AlertDialogTitle>
            <AlertDialogDescription>
              Cette action est irréversible. La formation sera retirée du catalogue.
              Les sessions existantes ne seront pas affectées.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annuler</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (entry && onDelete) onDelete(entry.id);
                setDeleteConfirmOpen(false);
              }}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Supprimer
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Dialog>
  );
};

export default CatalogFormDialog;
export { NsfSpecialiteSelector };

interface NsfSpecialiteSelectorProps {
  code: string;
  label: string;
  onSelect: (code: string, label: string) => void;
}

function NsfSpecialiteSelector({ code, label, onSelect }: NsfSpecialiteSelectorProps) {
  const [open, setOpen] = useState(false);
  return (
    <div className="grid grid-cols-3 gap-4">
      <div className="space-y-2">
        <Label htmlFor="codeSpecialiteNsf">Code NSF (BPF)</Label>
        <Input
          id="codeSpecialiteNsf"
          value={code}
          readOnly
          disabled
          placeholder="Auto"
          className="bg-muted"
        />
      </div>
      <div className="space-y-2 col-span-2">
        <Label>Libellé spécialité NSF</Label>
        <Popover open={open} onOpenChange={setOpen}>
          <PopoverTrigger asChild>
            <Button
              variant="outline"
              role="combobox"
              type="button"
              className={cn("w-full justify-between font-normal", !label && "text-muted-foreground")}
            >
              <span className="truncate">{label || "Sélectionner une spécialité NSF…"}</span>
              <ChevronDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
            </Button>
          </PopoverTrigger>
          <PopoverContent className="w-[--radix-popover-trigger-width] p-0" align="start">
            <Command
              filter={(value, search) => {
                const s = search.toLowerCase();
                return value.toLowerCase().includes(s) ? 1 : 0;
              }}
            >
              <CommandInput placeholder="Rechercher par libellé ou code…" />
              <CommandList>
                <CommandEmpty>Aucune spécialité trouvée.</CommandEmpty>
                <CommandGroup>
                  {NSF_CODES.map((item) => {
                    const handlePick = () => {
                      onSelect(item.code, item.label);
                      setOpen(false);
                    };
                    return (
                      <CommandItem
                        key={item.code}
                        value={`${item.code} ${item.label}`}
                        onSelect={handlePick}
                        onMouseDown={(e) => {
                          e.preventDefault();
                          handlePick();
                        }}
                      >
                        <Check className={cn("mr-2 h-4 w-4", code === item.code ? "opacity-100" : "opacity-0")} />
                        <span className="font-mono text-xs text-muted-foreground mr-2 w-10">{item.code}</span>
                        <span className="flex-1">{item.label}</span>
                      </CommandItem>
                    );
                  })}
                </CommandGroup>
              </CommandList>
            </Command>
          </PopoverContent>
        </Popover>
      </div>
    </div>
  );
}
