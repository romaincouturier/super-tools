import { useState, useEffect } from "react";
import { useNavigate, useParams, Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { logActivity } from "@/services/activityLog";
import VenueSelector from "@/components/formations/VenueSelector";
import TrainingAccessFields from "@/components/formations/TrainingAccessFields";
import TrainingCommunityFields from "@/components/formations/TrainingCommunityFields";
import type { TrainingVenue } from "@/types/training-venue";
import { Calendar, Save, CalendarPlus, AlertTriangle, Plus } from "lucide-react";
import { Spinner } from "@/components/ui/spinner";
import PageHeader from "@/components/PageHeader";
import { format, parseISO } from "date-fns";
import ModuleLayout from "@/components/ModuleLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import { useFormationForm } from "@/hooks/useFormationForm";
import { SESSION_PRESETS } from "@/components/formations/ScheduleEditor";
import ScheduleEditor from "@/components/formations/ScheduleEditor";
import TrainingNameCombobox, { FormationConfig } from "@/components/formations/TrainingNameCombobox";
import TrainerSelector from "@/components/formations/TrainerSelector";
import AssignedUserSelector from "@/components/formations/AssignedUserSelector";
import { NoPrerequisitesToggle,
  SessionTypeFormatSelector,
  ElearningDatesFields,
  TrainingDaysCalendar,
  SponsorCard,
  FinanceurCard,
  AdminContactCard,
  CatalogSummaryCard,
  SourceFinancementSelector,
  TypeStagiaireBpfSelector,
} from "@/components/formations/FormationFormFields";
import TrainingFormulasManager from "@/components/formations/TrainingFormulasManager";
import type { FormationFormula } from "@/types/training";
import CreateCalendarEventDialog from "@/components/crm/CreateCalendarEventDialog";
import CreateCatalogEntryDialog from "@/components/formations/CreateCatalogEntryDialog";
import { useDemoMode } from "@/contexts/DemoModeContext";
import { demoBlur } from "@/lib/demoMask";

interface TrainingExtended {
  training_name: string;
  location: string;
  venue_id?: string | null;
  access_instructions?: string | null;
  client_name: string;
  client_address?: string | null;
  sold_price_ht?: number | null;
  ancillary_fees_ht?: number | null;
  max_participants?: number | null;
  session_type?: string | null;
  session_format?: string | null;
  format_formation?: string | null;
  prerequisites?: string[] | null;
  no_prerequisites?: boolean | null;
  objectives?: string[] | null;
  program_file_url?: string | null;
  supertilt_link?: string | null;
  private_group_url?: string | null;
  sponsor_first_name?: string | null;
  sponsor_last_name?: string | null;
  sponsor_email?: string | null;
  sponsor_phone?: string | null;
  sponsor_formal_address?: boolean | null;
  trainer_id?: string | null;
  assigned_to?: string | null;
  financeur_same_as_sponsor?: boolean | null;
  financeur_name?: string | null;
  financeur_url?: string | null;
  notes?: string | null;
  specific_instructions?: string | null;
  catalog_id?: string | null;
  source_financement_bpf?: string | null;
  type_stagiaire_bpf?: string | null;
  start_date?: string | null;
  end_date?: string | null;
  elearning_access_email_content?: string | null;
}

const FormationEdit = () => {
  const { id } = useParams<{ id: string }>();
  const { isDemoMode } = useDemoMode();
  const [saving, setSaving] = useState(false);
  const navigate = useNavigate();
  const { toast } = useToast();
  const { user, loading: authLoading } = useAuth();
  const form = useFormationForm();
  const [loading, setLoading] = useState(true);

  // Edit uses a plain location string (not radio group)
  const [location, setLocation] = useState("");
  const [venueId, setVenueId] = useState<string | null>(null);
  const [accessInstructions, setAccessInstructions] = useState("");
  const [selectedVenue, setSelectedVenue] = useState<TrainingVenue | null>(null);
  const [sourceFinancementBpf, setSourceFinancementBpf] = useState<string | null>(null);
  const [typeStagiaireBpf, setTypeStagiaireBpf] = useState<string | null>(null);
  const [isFree, setIsFree] = useState(false);
  const [availableFormulas, setAvailableFormulas] = useState<FormationFormula[]>([]);
  const [trainingIsPermanent, setTrainingIsPermanent] = useState<boolean>(false);
  const [meetingDialogOpen, setMeetingDialogOpen] = useState(false);
  const [catalogDialogOpen, setCatalogDialogOpen] = useState(false);

  const applyCreatedCatalog = async (created: { id: string; formation_name: string }) => {
    form.setTrainingName(created.formation_name);
    form.setCatalogId(created.id);
    const { data: formulas } = await supabase
      .from("formation_formulas")
      .select("*")
      .eq("formation_config_id", created.id)
      .order("display_order");
    setAvailableFormulas((formulas as FormationFormula[]) || []);
    form.setHasFormulas((formulas?.length ?? 0) > 0);
  };

  const MEETING_DESCRIPTION = `Bonjour,

Je vous propose ce point de préparation pour cadrer ensemble votre session de formation.

Au programme :
- Recueil des besoins
- Échange sur le contenu
- Adaptation aux spécificités de votre équipe
- Revue de la planification et de la logistique

N'hésitez pas à me contacter en amont pour toute question.

À très vite,`;

  useEffect(() => {
    if (!authLoading && user) {
      fetchTrainingData();
    }
  }, [authLoading, user, id]);

  const fetchTrainingData = async () => {
    if (!id) return;

    try {
      const { data: training, error: trainingError } = await supabase
        .from("trainings")
        .select("*")
        .eq("id", id)
        .single();

      if (trainingError) throw trainingError;

      const t = training as unknown as TrainingExtended;

      // Set form values
      form.setTrainingName(t.training_name);
      setLocation(t.location);
      setVenueId(t.venue_id ?? null);
      setAccessInstructions(t.access_instructions || "");
      form.setClientName(t.client_name);
      form.setClientAddress(t.client_address || "");
      form.setSoldPriceHt(t.sold_price_ht != null ? String(t.sold_price_ht) : "");
      setIsFree((t as unknown as { is_free?: boolean }).is_free ?? false);
      form.setAncillaryFeesHt(t.ancillary_fees_ht != null ? String(t.ancillary_fees_ht) : "");
      form.setMaxParticipants(t.max_participants != null ? String(t.max_participants) : "");

      // Load session_type/session_format with fallback from legacy format_formation
      if (t.session_type) {
        form.setSessionType(t.session_type);
      } else {
        const ff = t.format_formation;
        if (ff === "inter-entreprises" || ff === "e_learning") form.setSessionType("inter");
        else if (ff) form.setSessionType("intra");
      }
      if (t.session_format) {
        form.setSessionFormat(t.session_format);
      } else {
        const ff = t.format_formation;
        if (ff === "e_learning") form.setSessionFormat("distanciel_asynchrone");
        else if (ff === "classe_virtuelle") form.setSessionFormat("distanciel_synchrone");
        else if (ff) form.setSessionFormat("presentiel");
      }

      form.setPrerequisites(t.prerequisites || []);
      form.setNoPrerequisites(!!t.no_prerequisites);
      form.setObjectives(t.objectives || []);
      form.setProgramFileUrl(t.program_file_url || "");
      form.setSupertiltLink(t.supertilt_link || "");
      form.setPrivateGroupUrl(t.private_group_url || "");
      form.setCommunityCourseId(training.community_lms_course_id ?? null);
      form.setLmsCourseId(training.supports_lms_course_id ?? null);
      form.setSponsorFirstName(t.sponsor_first_name || "");
      form.setSponsorLastName(t.sponsor_last_name || "");
      form.setSponsorEmail(t.sponsor_email || "");
      form.setSponsorPhone(t.sponsor_phone || "");
      form.setSponsorFormalAddress(t.sponsor_formal_address ?? false);
      form.setTrainerId(t.trainer_id || null);
      form.setAssignedTo(t.assigned_to || null);
      form.setFinanceurSameAsSponsor(t.financeur_same_as_sponsor ?? true);
      form.setFinanceurName(t.financeur_name || "");
      form.setFinanceurUrl(t.financeur_url || "");
      const tAny = t as unknown as Record<string, unknown>;
      form.setAdminContactSameAsSponsor((tAny.admin_contact_same_as_sponsor as boolean) ?? true);
      form.setAdminContactFirstName((tAny.admin_contact_first_name as string) || "");
      form.setAdminContactLastName((tAny.admin_contact_last_name as string) || "");
      form.setAdminContactEmail((tAny.admin_contact_email as string) || "");
      form.setAdminContactPhone((tAny.admin_contact_phone as string) || "");
      form.setTrainingNotes(t.notes || "");
      form.setSpecificInstructions(t.specific_instructions || "");
      form.setCatalogId(t.catalog_id || null);
      setSourceFinancementBpf(t.source_financement_bpf || null);
      setTypeStagiaireBpf(t.type_stagiaire_bpf || null);

      // For e-learning, load start/end dates directly
      const loadedIsElearning =
        t.session_format === "distanciel_asynchrone" ||
        t.format_formation === "e_learning";

      const loadedIsPermanent = loadedIsElearning && !t.start_date && !t.end_date;

      if (loadedIsElearning) {
        if (!loadedIsPermanent) {
          if (t.start_date) form.setElearningStartDate(parseISO(t.start_date));
          if (t.end_date) form.setElearningEndDate(parseISO(t.end_date));
        }
        form.setElearningAccessEmailContent(t.elearning_access_email_content || "");
        form.setSchedules([]);
        form.setSelectedDates([]);
        form.setIsPermanent(loadedIsPermanent);
      } else {
        // Fetch schedules
        const { data: schedulesData } = await supabase
          .from("training_schedules")
          .select("*")
          .eq("training_id", id)
          .order("day_date", { ascending: true });

        if (schedulesData && schedulesData.length > 0) {
          const dates = schedulesData.map((s) => parseISO(s.day_date));
          form.setSelectedDates(dates);
          form.setSchedules(
            schedulesData.map((s) => ({
              day_date: s.day_date,
              start_time: s.start_time,
              end_time: s.end_time,
            }))
          );
        } else if (t.start_date) {
          const start = parseISO(t.start_date);
          form.setSelectedDates([start]);
          form.setSchedules([
            {
              day_date: t.start_date,
              start_time: SESSION_PRESETS.full.start,
              end_time: SESSION_PRESETS.full.end,
              session_type: "full",
            },
          ]);
        }
      }

      form.setDataLoaded(true);

      // Permanent session = no start_date
      setTrainingIsPermanent(!t.start_date);

      // Fetch formulas + catalog pedagogical data if linked to catalog
      if (t.catalog_id) {
        const [{ data: formulas }, { data: catalog }] = await Promise.all([
          supabase
            .from("formation_formulas")
            .select("*")
            .eq("formation_config_id", t.catalog_id)
            .order("display_order"),
          supabase
            .from("formation_configs")
            .select("objectives, prerequisites, programme_url, supertilt_link")
            .eq("id", t.catalog_id)
            .maybeSingle(),
        ]);
        form.setHasFormulas((formulas?.length ?? 0) > 0);
        setAvailableFormulas((formulas as FormationFormula[]) || []);

        // La session hérite des infos catalogue quand elle n'a pas ses propres valeurs
        if (catalog) {
          if (!(t.objectives?.length) && catalog.objectives?.length) form.setObjectives(catalog.objectives);
          if (!(t.prerequisites?.length) && catalog.prerequisites?.length) form.setPrerequisites(catalog.prerequisites);
          if (!t.program_file_url && catalog.programme_url) form.setProgramFileUrl(catalog.programme_url);
          if (!t.supertilt_link && catalog.supertilt_link) form.setSupertiltLink(catalog.supertilt_link);
        }
      }

      await form.fetchSupertiltSiteUrl();
      setLoading(false);
    } catch (error: unknown) {
      console.error("Error fetching training:", error);
      toast({
        title: "Erreur",
        description: error instanceof Error ? error.message : "Erreur inconnue",
        variant: "destructive",
      });
      navigate("/formations");
    }
  };

  // Generate schedules when selected dates change (only after initial load)
  useEffect(() => {
    if (!form.dataLoaded || form.selectedDates.length === 0) return;
    form.setSchedules(form.regenerateSchedules(form.selectedDates, form.schedules));
  }, [form.selectedDates, form.dataLoaded]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const isIntraPresentielOrVisio = !form.isInter && !form.isElearning && !form.isPermanent;
    const hasValidDates = form.isPermanent
      ? true
      : form.isElearning
        ? !!(form.elearningStartDate && form.elearningEndDate)
        : (isIntraPresentielOrVisio ? true : form.selectedDates.length > 0);

    const locationValid = form.isInter
      ? (form.isElearning || !!venueId)
      : (isIntraPresentielOrVisio ? true : !!location);
    if (!hasValidDates || !form.trainingName || !locationValid || (!form.isInter && !form.clientName) || !user || !id) {
      toast({
        title: "Champs requis",
        description: form.isElearning
          ? "Veuillez remplir tous les champs obligatoires (dates de début et fin, nom, lieu, client)."
          : "Veuillez remplir les champs obligatoires (nom, client).",
        variant: "destructive",
      });
      return;
    }

    setSaving(true);

    try {
      const payload = form.buildTrainingPayload({ isCreate: false });
      if (form.isInter && venueId && selectedVenue) {
        payload.venue_id = venueId;
        payload.location = [
          selectedVenue.name,
          selectedVenue.address,
          [selectedVenue.postal_code, selectedVenue.city].filter(Boolean).join(" "),
        ]
          .filter(Boolean)
          .join(", ");
      } else if (form.isInter && venueId) {
        payload.venue_id = venueId;
      } else {
        payload.venue_id = venueId;
        payload.location = location;
      }

      payload.source_financement_bpf = isFree ? null : (sourceFinancementBpf || null);
      (payload as Record<string, unknown>).access_instructions = accessInstructions.trim() || null;
      (payload as Record<string, unknown>).type_stagiaire_bpf = isFree ? null : (typeStagiaireBpf || null);
      (payload as Record<string, unknown>).is_free = isFree;
      if (isFree) {
        payload.sold_price_ht = null;
        payload.ancillary_fees_ht = null;
      }

      const { error: trainingError } = await supabase
        .from("trainings")
        .update(payload as any)
        .eq("id", id);

      if (trainingError) throw trainingError;

      // Delete existing schedules and recreate
      await supabase.from("training_schedules").delete().eq("training_id", id);

      if (form.schedules.length > 0) {
        const { error: schedulesError } = await supabase
          .from("training_schedules")
          .insert(
            form.schedules.map((s) => ({
              training_id: id,
              day_date: s.day_date,
              start_time: s.start_time,
              end_time: s.end_time,
            }))
          );
        if (schedulesError) throw schedulesError;
      }

      // Log activity
      await logActivity({
        actionType: "training_updated",
        recipientEmail: user.email || "unknown",
        userId: user.id,
        details: {
          training_id: id,
          training_name: form.trainingName,
          client_name: form.clientName,
          total_days: form.selectedDates.length,
          access_instructions: accessInstructions.trim() || null,
          community_lms_course_id: form.communityCourseId,
          private_group_url: form.communityCourseId ? null : (form.privateGroupUrl.trim() || null),
        },
      });

      toast({ title: "Formation modifiée", description: "Les modifications ont été enregistrées." });
      navigate(`/formations/${id}`);
    } catch (error: unknown) {
      console.error("Error updating training:", error);
      toast({
        title: "Erreur",
        description: error instanceof Error ? error.message : "Erreur inconnue",
        variant: "destructive",
      });
    } finally {
      setSaving(false);
    }
  };

  if (authLoading || loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Spinner size="lg" className="text-primary" />
      </div>
    );
  }

  return (
    <ModuleLayout>
      <main className="max-w-7xl mx-auto p-6">
        <div className="sticky top-0 z-10 bg-background pb-4 -mx-6 px-6 pt-0">
          <PageHeader
            icon={Calendar}
            title="Modifier la session"
            backTo="/formations"
            actions={
              <>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setMeetingDialogOpen(true)}
                  disabled={!form.sponsorEmail}
                  title={
                    form.sponsorEmail
                      ? "Créer un RDV Google Calendar avec le commanditaire"
                      : "Renseignez l'email du commanditaire pour proposer un RDV"
                  }
                >
                  <CalendarPlus className="mr-2 h-4 w-4" />
                  Proposer un RDV
                </Button>
                <Button type="button" variant="outline" onClick={() => navigate(`/formations/${id}`)}>
                  Annuler
                </Button>
                <Button type="submit" form="formation-form" disabled={saving}>
                  {saving ? (
                    <>
                      <Spinner className="mr-2" />
                      Enregistrement...
                    </>
                  ) : (
                    <>
                      <Save className="mr-2 h-4 w-4" />
                      Enregistrer
                    </>
                  )}
                </Button>
              </>
            }
          />
        </div>

        <form id="formation-form" onSubmit={handleSubmit} className="space-y-6">
          {form.trainingName && !form.catalogId && (
            <div className="flex items-start gap-3 rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
              <AlertTriangle className="h-4 w-4 mt-0.5 shrink-0" />
              <div className="flex-1 space-y-2">
                <p>
                  <strong>"{form.trainingName}"</strong> n'est pas rattachée à une entrée du catalogue.
                  Créez l'entrée pour lier objectifs, prérequis et programme à cette session.
                </p>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="bg-white"
                  onClick={() => setCatalogDialogOpen(true)}
                >
                  <Plus className="h-3.5 w-3.5 mr-1.5" />
                  Créer "{form.trainingName}" au catalogue
                </Button>
              </div>
            </div>
          )}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Left Column */}
            <div className="space-y-6">
              <Card>
                <CardHeader>
                  <CardTitle>Informations générales</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  {/* Training name */}
                  <div className="space-y-2">
                    <Label htmlFor="trainingName">Nom de la formation *</Label>
                    <TrainingNameCombobox
                      value={form.trainingName}
                      onChange={form.setTrainingName}
                      onFormationSelect={(formation: FormationConfig | null) => {
                        form.applyCatalogFields(formation);
                        if (formation) {
                          supabase
                            .from("formation_formulas")
                            .select("id")
                            .eq("formation_config_id", formation.id)
                            .then(({ data }) => form.setHasFormulas((data?.length ?? 0) > 0));
                        }
                      }}
                    />
                  </div>

                  {/* Dates — masquées sur une session permanente */}
                  {!form.isPermanent && (
                    form.isElearning ? (
                      <ElearningDatesFields form={form} />
                    ) : (
                      <TrainingDaysCalendar form={form} optional={!form.isInter} />
                    )
                  )}

                  {/* Session type/format */}
                  <SessionTypeFormatSelector form={form} />
                  <TrainingCommunityFields form={form} />

                  {/* Location and client */}
                  {form.sessionFormat === "presentiel" && <TrainingAccessFields value={accessInstructions} onChange={setAccessInstructions} venueId={venueId} location={location} />}
                  {form.isInter ? (
                    !form.isElearning && form.sessionFormat !== "distanciel_synchrone" && (
                      <div className="space-y-2">
                        <Label>Lieu *</Label>
                        <VenueSelector
                          value={venueId}
                          onChange={(id, venue) => { setVenueId(id); setSelectedVenue(venue); }}
                        />
                      </div>
                    )
                  ) : (
                    <>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {form.sessionFormat !== "distanciel_synchrone" && (
                          <div className="space-y-2">
                            <Label htmlFor="location">Lieu</Label>
                            <Input
                              id="location"
                              value={location}
                              onChange={(e) => setLocation(e.target.value)}
                              placeholder="Ex: Paris, Visio, Chez le client (optionnel pour intra)"
                            />
                          </div>
                        )}
                        <div className="space-y-2">
                          <Label htmlFor="clientName">Client *</Label>
                          <Input
                            id="clientName"
                            value={form.clientName}
                            onChange={(e) => form.setClientName(e.target.value)}
                            style={demoBlur(isDemoMode)}
                            placeholder="Ex: ACME Corp"
                            required
                          />
                        </div>
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="clientAddress">Adresse du client</Label>
                        <Input
                          id="clientAddress"
                          value={form.clientAddress}
                          onChange={(e) => form.setClientAddress(e.target.value)}
                          style={demoBlur(isDemoMode)}
                          placeholder="Ex: 12 rue de la Paix, 75002 Paris"
                        />
                        <p className="text-xs text-muted-foreground">
                          Utilisée dans la convention de formation
                        </p>
                      </div>
                    </>
                  )}

                  <div className="flex items-center justify-between rounded-lg border p-4">
                    <div className="space-y-1">
                      <Label htmlFor="is-free">Formation gratuite</Label>
                      <p className="text-xs text-muted-foreground">Aucun montant, champ BPF, devis, convention ou email de convocation ne sera requis.</p>
                    </div>
                    <Switch id="is-free" checked={isFree} onCheckedChange={setIsFree} />
                  </div>

                  {/* Sold price HT + Ancillary fees */}
                  {!isFree && !form.isInter && (!form.hasFormulas || form.sessionType === "intra") && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label htmlFor="soldPriceHt">Prix vendu HT (€)</Label>
                        <Input
                          id="soldPriceHt"
                          type="number"
                          min="0"
                          step="0.01"
                          value={form.soldPriceHt}
                          onChange={(e) => form.setSoldPriceHt(e.target.value)}
                          placeholder="Ex: 3500"
                        />
                        <p className="text-xs text-muted-foreground">
                          Repris de l'opportunité CRM si gagnée. Modifiable.
                        </p>
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="ancillaryFeesHt">Frais annexes HT (€)</Label>
                        <Input
                          id="ancillaryFeesHt"
                          type="number"
                          min="0"
                          step="0.01"
                          value={form.ancillaryFeesHt}
                          onChange={(e) => form.setAncillaryFeesHt(e.target.value)}
                          placeholder="Ex: 250"
                        />
                        <p className="text-xs text-muted-foreground">
                          Additionnés au prix vendu dans la convention de formation.
                        </p>
                      </div>
                    </div>
                  )}

                  {/* Max Participants */}
                  <div className="space-y-2">
                    <Label htmlFor="maxParticipants">
                      Nombre maximum de participants <span className="text-destructive">*</span>
                    </Label>
                    <Input
                      id="maxParticipants"
                      type="number"
                      min="1"
                      value={form.maxParticipants}
                      onChange={(e) => form.setMaxParticipants(e.target.value)}
                      placeholder="Ex: 12"
                      required
                    />
                    <p className="text-xs text-muted-foreground">
                      Obligatoire pour la génération de la convention.
                    </p>
                  </div>

                  {/* Source de financement BPF — intra only (inter sessions use per-participant source) */}
                  {!isFree && !form.isInter && (
                    <>
                      <SourceFinancementSelector
                        value={sourceFinancementBpf}
                        onChange={setSourceFinancementBpf}
                      />
                      <TypeStagiaireBpfSelector
                        value={typeStagiaireBpf}
                        onChange={setTypeStagiaireBpf}
                      />
                    </>
                  )}

                  {/* Trainer selector */}
                  <div className="space-y-2">
                    <Label>Formateur</Label>
                    <TrainerSelector value={form.trainerId} onChange={form.setTrainerId} />
                  </div>

                  {/* Assigned User */}
                  <div className="space-y-2">
                    <Label>Responsable (alertes)</Label>
                    <AssignedUserSelector value={form.assignedTo} onChange={form.setAssignedTo} />
                    <p className="text-xs text-muted-foreground">
                      L'utilisateur assigné recevra les alertes quotidiennes pour cette formation
                    </p>
                  </div>
                </CardContent>
              </Card>

              <SponsorCard form={form} />
              <AdminContactCard form={form} />
              <FinanceurCard form={form} />

              {/* Notes */}
              <Card>
                <CardHeader>
                  <CardTitle>Notes</CardTitle>
                </CardHeader>
                <CardContent>
                  <Textarea
                    value={form.trainingNotes}
                    onChange={(e) => form.setTrainingNotes(e.target.value)}
                    placeholder="Ajoutez des notes libres sur cette formation..."
                    rows={4}
                    className="resize-y"
                  />
                </CardContent>
              </Card>

              {/* Instructions spécifiques */}
              <Card>
                <CardHeader>
                  <CardTitle>Instructions spécifiques</CardTitle>
                </CardHeader>
                <CardContent>
                  <Textarea
                    value={form.specificInstructions}
                    onChange={(e) => form.setSpecificInstructions(e.target.value)}
                    placeholder="Instructions visibles dans l'événement Google Calendar et la synthèse de la formation..."
                    rows={4}
                    className="resize-y"
                  />
                  <p className="text-xs text-muted-foreground mt-2">
                    Ces instructions apparaîtront dans le descriptif de l'événement calendrier et sur la page synthèse de la formation.
                  </p>
                </CardContent>
              </Card>

              {/* Schedules */}
              {!form.isElearning && form.selectedDates.length > 0 && form.schedules.length > 0 && (
                <ScheduleEditor schedules={form.schedules} onSchedulesChange={form.setSchedules} />
              )}
            </div>

            {/* Right Column */}
            <div className="space-y-6">
              <CatalogSummaryCard
                form={form}
                catalogLink={
                  <Link to="/catalogue" className="text-primary hover:underline not-italic font-medium">
                    Catalogue
                  </Link>
                }
                emptyMessage={
                  form.catalogId
                    ? undefined
                    : undefined
                }
              />
              {form.isElearning && id && availableFormulas.length > 0 && (
                <TrainingFormulasManager
                  trainingId={id}
                  isPermanent={trainingIsPermanent}
                  availableFormulas={availableFormulas}
                />
              )}
              {/* Show legacy data when no catalog */}
              {!form.catalogId && (form.objectives.length > 0 || form.prerequisites.length > 0 || form.programFileUrl) && (
                <Card>
                  <CardContent className="py-8 text-center text-muted-foreground">
                    <p className="text-sm">Session sans catalogue associé. Les données pédagogiques sont conservées en l'état.</p>
                    <div className="mt-4 text-left space-y-2">
                      {form.programFileUrl && (
                        <a href={form.programFileUrl} target="_blank" rel="noopener noreferrer" className="text-sm text-primary hover:underline block truncate">
                          Programme PDF
                        </a>
                      )}
                      {form.objectives.length > 0 && <p className="text-xs">{form.objectives.length} objectif(s)</p>}
                      {form.prerequisites.length > 0 && <p className="text-xs">{form.prerequisites.length} prérequis</p>}
                      <NoPrerequisitesToggle form={form} />
                    </div>
                  </CardContent>
                </Card>
              )}
            </div>
          </div>
        </form>

        <CreateCalendarEventDialog
          open={meetingDialogOpen}
          onOpenChange={setMeetingDialogOpen}
          opportunityTitle={form.trainingName || "préparation formation"}
          company={form.clientName || ""} /* demo-safe: valeur de formulaire */
          contactEmail={form.sponsorEmail || ""}
          initialSummary={/* demo-safe: resume pre-rempli, enregistre tel quel */ `Point préparation — ${form.trainingName}${form.clientName ? ` — ${form.clientName}` : ""}`}
          initialDescription={MEETING_DESCRIPTION}
          defaultFormality={form.sponsorFormalAddress ? "vous" : "tu"}
        />

        <CreateCatalogEntryDialog
          open={catalogDialogOpen}
          onOpenChange={setCatalogDialogOpen}
          initialName={form.trainingName}
          onCreated={applyCreatedCatalog}
        />
      </main>
    </ModuleLayout>
  );
};

export default FormationEdit;
