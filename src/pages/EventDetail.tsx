import { useState, useEffect, useMemo } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { formatDateWithDayOfWeek } from "@/lib/dateFormatters";
import {
  CalendarDays,
  MapPin,
  Video,
  Edit,
  Plus,
  Link2,
  X,
  Loader2,
  ExternalLink,
  Copy,
  StickyNote,
  Ban,
  RotateCcw,
  Globe,
  FileText,
  AlertTriangle,
  FileAudio,
} from "lucide-react";
import EntityTranscriptsSection from "@/components/shared/EntityTranscriptsSection";
import { supabase } from "@/integrations/supabase/client";
import { CANCELLATION_REASONS, getCfpDaysLeft } from "@/types/events";
import ShareEventDialog from "@/components/events/ShareEventDialog";
import PageHeader from "@/components/PageHeader";
import ModuleLayout from "@/components/ModuleLayout";
import PageLoading from "@/components/PageLoading";
import PageNotFound from "@/components/PageNotFound";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { VoiceTextarea } from "@/components/ui/voice-textarea";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { toastError } from "@/lib/toastError";
import { useAutoSaveForm } from "@/hooks/useAutoSaveForm";
import {
  useEvent,
  useUpdateEvent,
} from "@/hooks/useEvents";
import { useEntityMedia, useAddMedia, useDeleteMedia } from "@/hooks/useMedia";
import EntityMediaManager from "@/components/media/EntityMediaManager";
import EntityDocumentsManager from "@/components/shared/EntityDocumentsManager";
import SendToContentBoardButton from "@/components/events/SendToContentBoardButton";
import AddEventToGoogleCalendarButton from "@/components/events/AddEventToGoogleCalendarButton";

import { LogisticsChecklist } from "@/components/shared/LogisticsChecklist";
import { TravelTripsSection } from "@/components/travel/TravelTripsSection";

const EventDetail = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { toast } = useToast();
  const { data: event, isLoading: eventLoading } = useEvent(id);
  const { data: media = [], isLoading: mediaLoading } = useEntityMedia("event", id);
  const updateEvent = useUpdateEvent();
  const addMediaMutation = useAddMedia();
  const deleteMediaMutation = useDeleteMedia();

  const [videoLinkDialogOpen, setVideoLinkDialogOpen] = useState(false);
  const [videoUrl, setVideoUrl] = useState("");
  const [videoName, setVideoName] = useState("");
  const [notes, setNotes] = useState(event?.notes || "");
  const [summaryNotes, setSummaryNotes] = useState(event?.summary_notes || "");
  const [cancelDialogOpen, setCancelDialogOpen] = useState(false);
  const [cancellationReason, setCancellationReason] = useState("");

  useEffect(() => {
    if (event?.id) {
      setNotes(event.notes || "");
      setSummaryNotes(event.summary_notes || "");
    }
    // Only reset when switching events, not on every refetch (causes cursor jumps)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [event?.id]);

  const notesFormValues = useMemo(() => ({ notes }), [notes]);
  const summaryFormValues = useMemo(() => ({ summary_notes: summaryNotes }), [summaryNotes]);

  const { autoSaving: savingNotes } = useAutoSaveForm({
    open: !!event,
    formValues: notesFormValues,
    onSave: async (values) => {
      if (!id) return false;
      const trimmed = (values.notes as string).trim() || null;
      try {
        await updateEvent.mutateAsync({ id, notes: trimmed });
        return true;
      } catch {
        toastError(toast, "Impossible de sauvegarder les notes.");
        return false;
      }
    },
  });

  const { autoSaving: savingSummary } = useAutoSaveForm({
    open: !!event,
    formValues: summaryFormValues,
    onSave: async (values) => {
      if (!id) return false;
      const trimmed = (values.summary_notes as string).trim() || null;
      try {
        await updateEvent.mutateAsync({ id, summary_notes: trimmed });
        return true;
      } catch {
        toastError(toast, "Impossible de sauvegarder la synthèse.");
        return false;
      }
    },
  });


  const handleAddVideoLink = async () => {
    if (!id || !videoUrl.trim()) return;
    try {
      await addMediaMutation.mutateAsync({
        file_url: videoUrl.trim(),
        file_name: videoName.trim() || videoUrl.trim(),
        file_type: "video_link",
        mime_type: null,
        file_size: null,
        position: media.length,
        source_type: "event",
        source_id: id,
      });
      toast({ title: "Lien vidéo ajouté" });
      setVideoUrl("");
      setVideoName("");
      setVideoLinkDialogOpen(false);
    } catch {
      toastError(toast, null);
    }
  };

  const handleDeleteVideoLink = async (mediaId: string) => {
    if (!id) return;
    try {
      await deleteMediaMutation.mutateAsync({ id: mediaId, sourceType: "event", sourceId: id });
      toast({ title: "Lien vidéo supprimé" });
    } catch {
      toastError(toast, null);
    }
  };

  const handleDuplicate = async () => {
    if (!event) return;
    try {
      const { data, error } = await supabase
        .from("events")
        .insert({
          title: `${event.title} (copie)`,
          description: event.description,
          event_date: event.event_date,
          event_time: event.event_time,
          location: event.location,
          location_type: event.location_type,
          notes: event.notes,
          event_type: event.event_type,
          cfp_deadline: event.cfp_deadline,
          event_url: event.event_url,
          cfp_url: event.cfp_url,
        })
        .select()
        .single();

      if (error) throw error;
      toast({ title: "Événement dupliqué" });
      navigate(`/events/${data.id}`);
    } catch {
      toastError(toast, "Impossible de dupliquer.");
    }
  };

  const handleCancel = async () => {
    if (!id || !cancellationReason) return;
    try {
      await updateEvent.mutateAsync({
        id,
        status: "cancelled",
        cancellation_reason: cancellationReason,
      });
      toast({ title: "Événement annulé" });
      setCancelDialogOpen(false);
      setCancellationReason("");
    } catch {
      toastError(toast, "Impossible d'annuler.");
    }
  };

  const handleReactivate = async () => {
    if (!id) return;
    try {
      await updateEvent.mutateAsync({
        id,
        status: "active",
        cancellation_reason: null,
      });
      toast({ title: "Événement réactivé" });
    } catch {
      toastError(toast, "Impossible de réactiver.");
    }
  };

  const videoLinks = media.filter((m) => m.file_type === "video_link");

  if (eventLoading || mediaLoading) return <PageLoading />;
  if (!event) return <PageNotFound message="Événement introuvable." backTo="/events" backLabel="Retour aux événements" />;

  return (
    <ModuleLayout>

      <main className="max-w-4xl mx-auto p-6 space-y-6">
        {/* Cancelled banner */}
        {event.status === "cancelled" && (
          <div className="flex items-center justify-between gap-3 p-4 rounded-lg bg-destructive/10 border border-destructive/20">
            <div className="flex items-center gap-2">
              <Ban className="h-5 w-5 text-destructive flex-shrink-0" />
              <div>
                <p className="font-medium text-destructive">Événement annulé</p>
                {event.cancellation_reason && (
                  <p className="text-sm text-destructive/80">
                    Raison : {CANCELLATION_REASONS.find((r) => r.value === event.cancellation_reason)?.label || event.cancellation_reason}
                  </p>
                )}
              </div>
            </div>
            <Button variant="outline" size="sm" onClick={handleReactivate}>
              <RotateCcw className="h-4 w-4 mr-1" />
              Réactiver
            </Button>
          </div>
        )}

        {/* Header */}
        <PageHeader
          icon={CalendarDays}
          title={event.title}
          subtitle={`${formatDateWithDayOfWeek(event.event_date)}${event.event_time ? ` · ${event.event_time.slice(0, 5)}` : ""}`}
          backTo="/events"
          actions={
            <>
              {event.event_type === "external" && (
                <Badge variant="outline" className="gap-1 text-blue-600 border-blue-300">
                  <Globe className="h-3 w-3" />
                  Externe
                </Badge>
              )}
              {event.status === "cancelled" && (
                <Badge variant="destructive">Annulé</Badge>
              )}
              <SendToContentBoardButton event={event} />
              <AddEventToGoogleCalendarButton event={event} />
              <ShareEventDialog event={event} />

              <Button variant="outline" size="sm" onClick={handleDuplicate}>
                <Copy className="h-4 w-4 mr-1" />
                Dupliquer
              </Button>
              {event.status !== "cancelled" && (
                <>
                  <Button variant="outline" size="sm" onClick={() => navigate(`/events/${id}/edit`)}>
                    <Edit className="h-4 w-4 mr-1" />
                    Modifier
                  </Button>
                  <Dialog open={cancelDialogOpen} onOpenChange={setCancelDialogOpen}>
                    <DialogTrigger asChild>
                      <Button variant="outline" size="sm" className="text-orange-600 hover:text-orange-600">
                        <Ban className="h-4 w-4 mr-1" />
                        Annuler
                      </Button>
                    </DialogTrigger>
                    <DialogContent className="sm:max-w-md">
                      <DialogHeader>
                        <DialogTitle>Annuler cet événement</DialogTitle>
                      </DialogHeader>
                      <div className="space-y-4">
                        <div className="space-y-2">
                          <Label>Raison de l'annulation *</Label>
                          <Select value={cancellationReason} onValueChange={setCancellationReason}>
                            <SelectTrigger>
                              <SelectValue placeholder="Sélectionner une raison..." />
                            </SelectTrigger>
                            <SelectContent>
                              {CANCELLATION_REASONS.map((r) => (
                                <SelectItem key={r.value} value={r.value}>
                                  {r.label}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                        <div className="flex justify-end gap-2">
                          <Button variant="outline" onClick={() => setCancelDialogOpen(false)}>
                            Retour
                          </Button>
                          <Button
                            variant="destructive"
                            onClick={handleCancel}
                            disabled={!cancellationReason}
                          >
                            Confirmer l'annulation
                          </Button>
                        </div>
                      </div>
                    </DialogContent>
                  </Dialog>
                </>
              )}
            </>
          }
        />

        {/* Info card */}
        <Card>
          <CardContent className="pt-6 space-y-4">
            {event.location && (
              <div className="flex items-start gap-2">
                {event.location_type === "visio" ? (
                  <Video className="h-4 w-4 mt-0.5 text-muted-foreground" />
                ) : (
                  <MapPin className="h-4 w-4 mt-0.5 text-muted-foreground" />
                )}
                <div>
                  <p className="text-sm font-medium">
                    {event.location_type === "visio" ? "Visioconférence" : "Lieu"}
                  </p>
                  {event.location_type === "visio" && event.location.startsWith("http") ? (
                    <a
                      href={event.location}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-sm text-primary hover:underline flex items-center gap-1"
                    >
                      {event.location}
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  ) : (
                    <p className="text-sm text-muted-foreground">{event.location}</p>
                  )}
                </div>
              </div>
            )}
            {(event as unknown as { private_group_url?: string }).private_group_url && (
              <div className="flex items-start gap-2">
                <ExternalLink className="h-4 w-4 mt-0.5 text-muted-foreground" />
                <div>
                  <p className="text-sm font-medium">Groupe privé</p>
                  <a
                    href={(event as unknown as { private_group_url?: string }).private_group_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-sm text-primary hover:underline flex items-center gap-1"
                  >
                    {(event as unknown as { private_group_url?: string }).private_group_url}
                    <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
              </div>
            )}
            {event.description && (
              <div>
                <p className="text-sm font-medium mb-1">Description</p>
                <p className="text-sm text-muted-foreground whitespace-pre-wrap">{event.description}</p>
              </div>
            )}
          </CardContent>
        </Card>


        {/* External event info */}
        {event.event_type === "external" && (event.event_url || event.cfp_url || event.cfp_deadline) && (
          <Card className="border-blue-200">
            <CardHeader className="pb-3">
              <CardTitle className="text-lg flex items-center gap-2 text-blue-700">
                <Globe className="h-5 w-5" />
                Événement externe
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {event.event_url && (
                <div className="flex items-center gap-2">
                  <ExternalLink className="h-4 w-4 text-muted-foreground flex-shrink-0" />
                  <div>
                    <p className="text-sm font-medium">Lien événement</p>
                    <a
                      href={event.event_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-sm text-primary hover:underline flex items-center gap-1"
                    >
                      {event.event_url}
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  </div>
                </div>
              )}
              {event.cfp_url && (
                <div className="flex items-center gap-2">
                  <FileText className="h-4 w-4 text-muted-foreground flex-shrink-0" />
                  <div>
                    <p className="text-sm font-medium">Lien CFP</p>
                    <a
                      href={event.cfp_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-sm text-primary hover:underline flex items-center gap-1"
                    >
                      {event.cfp_url}
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  </div>
                </div>
              )}
              {event.cfp_deadline && (() => {
                const daysLeft = getCfpDaysLeft(event.cfp_deadline);
                const isPastDeadline = daysLeft < 0;
                const isUrgent = daysLeft >= 0 && daysLeft <= 7;
                const isSubmitted = !!event.cfp_submitted_at;
                return (
                  <div className="flex items-start gap-2">
                    <AlertTriangle className={`h-4 w-4 flex-shrink-0 mt-0.5 ${isSubmitted ? "text-green-600" : isUrgent && !isPastDeadline ? "text-orange-500" : "text-muted-foreground"}`} />
                    <div className="flex-1">
                      <p className="text-sm font-medium">Date limite CFP</p>
                      <p className={`text-sm ${isSubmitted ? "text-muted-foreground" : isPastDeadline ? "text-muted-foreground line-through" : isUrgent ? "text-orange-600 font-medium" : "text-muted-foreground"}`}>
                        {formatDateWithDayOfWeek(event.cfp_deadline)}
                        {isPastDeadline ? " (passée)" : daysLeft === 0 ? " (aujourd'hui !)" : daysLeft === 1 ? " (demain !)" : ` (dans ${daysLeft}j)`}
                      </p>
                      {isSubmitted ? (
                        <div className="mt-1 flex items-center gap-2">
                          <Badge variant="outline" className="bg-green-50 text-green-700 border-green-200">
                            CFP soumis le {formatDateWithDayOfWeek(event.cfp_submitted_at!)}
                          </Badge>
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-7 text-xs"
                            onClick={() => updateEvent.mutate({ id: event.id, cfp_submitted_at: null })}
                            disabled={updateEvent.isPending}
                          >
                            Annuler
                          </Button>
                        </div>
                      ) : (
                        <Button
                          variant="outline"
                          size="sm"
                          className="mt-2 h-7 text-xs"
                          onClick={() => updateEvent.mutate({ id: event.id, cfp_submitted_at: new Date().toISOString() })}
                          disabled={updateEvent.isPending}
                        >
                          Marquer comme soumis
                        </Button>
                      )}
                    </div>
                  </div>
                );
              })()}
            </CardContent>
          </Card>
        )}

        {/* Liste d'actions / logistique */}
        {event.status !== "cancelled" && (
          <Card>
            <CardContent className="pt-6">
              <LogisticsChecklist
                entityType="event"
                entityId={event.id}
                isRemote={event.location_type === "visio"}
                startDate={event.event_date}
              />
            </CardContent>
          </Card>
        )}

        {/* Déplacement : seulement pour un événement sur place */}
        {event.location_type !== "visio" && (
          <Card>
            <CardContent className="pt-6">
              <TravelTripsSection entityType="event" entityId={event.id} />
            </CardContent>
          </Card>
        )}

        {/* Images & Videos (unified) */}
        {id && (
          <EntityMediaManager
            sourceType="event"
            sourceId={id}
            sourceLabel={event.title}
            allowReorder
          />
        )}

        {/* Documents : même gestionnaire que les missions */}
        {id && (
          <EntityDocumentsManager
            entityType="event"
            entityId={id}
            title="Documents"
            showDeliverableToggle={false}
          />
        )}

        {/* Transcripts */}
        {id && (
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-lg flex items-center gap-2">
                <FileAudio className="h-5 w-5" />
                Transcripts
              </CardTitle>
            </CardHeader>
            <CardContent>
              <EntityTranscriptsSection entity="event" entityId={id} />
            </CardContent>
          </Card>
        )}



        {/* Summary Notes - shown for past events */}
        {(() => {
          const eventDate = new Date(event.event_date);
          const now = new Date();
          now.setHours(0, 0, 0, 0);
          const isPast = eventDate < now;
          if (!isPast && !event.summary_notes) return null;
          return (
            <Card className={!event.summary_notes && isPast ? "border-orange-300" : undefined}>
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-lg flex items-center gap-2">
                    <FileText className="h-5 w-5" />
                    Note de synthèse
                    {!event.summary_notes && isPast && (
                      <Badge variant="outline" className="text-orange-600 border-orange-300 text-xs">
                        À compléter
                      </Badge>
                    )}
                  </CardTitle>
                  {savingSummary && (
                    <span className="flex items-center gap-1 text-xs text-muted-foreground">
                      <Loader2 className="h-3 w-3 animate-spin" />
                      Enregistrement…
                    </span>
                  )}
                </div>
              </CardHeader>
              <CardContent>
                <VoiceTextarea
                  placeholder="Rédigez votre note de synthèse de l'événement..."
                  value={summaryNotes}
                  onValueChange={setSummaryNotes}
                  onChange={(e) => setSummaryNotes(e.target.value)}
                  className="min-h-[300px] resize-y"
                />
              </CardContent>
            </Card>
          );
        })()}

        {/* Notes */}
        <Card>
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <CardTitle className="text-lg flex items-center gap-2">
                <StickyNote className="h-5 w-5" />
                Notes
              </CardTitle>
              {savingNotes && (
                <span className="flex items-center gap-1 text-xs text-muted-foreground">
                  <Loader2 className="h-3 w-3 animate-spin" />
                  Enregistrement…
                </span>
              )}
            </div>
          </CardHeader>
          <CardContent>
            <VoiceTextarea
              placeholder="Ajoutez des notes sur cet événement..."
              value={notes}
              onValueChange={setNotes}
              onChange={(e) => setNotes(e.target.value)}
              className="min-h-[400px] resize-y"
            />
          </CardContent>
        </Card>

        {/* Video links */}
        <Card>
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <CardTitle className="text-lg flex items-center gap-2">
                <Video className="h-5 w-5" />
                Liens vidéo ({videoLinks.length})
              </CardTitle>
              <Dialog open={videoLinkDialogOpen} onOpenChange={setVideoLinkDialogOpen}>
                <DialogTrigger asChild>
                  <Button size="sm" variant="outline">
                    <Plus className="h-4 w-4 mr-1" />
                    Ajouter un lien vidéo
                  </Button>
                </DialogTrigger>
                <DialogContent className="sm:max-w-md">
                  <DialogHeader>
                    <DialogTitle>Ajouter un lien vidéo</DialogTitle>
                  </DialogHeader>
                  <div className="space-y-4">
                    <div className="space-y-2">
                      <Label htmlFor="videoUrl">URL de la vidéo *</Label>
                      <Input
                        id="videoUrl"
                        value={videoUrl}
                        onChange={(e) => setVideoUrl(e.target.value)}
                        placeholder="https://www.youtube.com/watch?v=..."
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="videoName">Titre (optionnel)</Label>
                      <Input
                        id="videoName"
                        value={videoName}
                        onChange={(e) => setVideoName(e.target.value)}
                        placeholder="Ex: Replay de la conférence"
                      />
                    </div>
                    <div className="flex justify-end">
                      <Button onClick={handleAddVideoLink} disabled={!videoUrl.trim()}>
                        Ajouter
                      </Button>
                    </div>
                  </div>
                </DialogContent>
              </Dialog>
            </div>
          </CardHeader>
          <CardContent>
            {videoLinks.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-4">
                Aucun lien vidéo pour le moment.
              </p>
            ) : (
              <div className="space-y-2">
                {videoLinks.map((v) => (
                  <div
                    key={v.id}
                    className="flex items-center gap-3 p-3 rounded-lg border group"
                  >
                    <Link2 className="h-4 w-4 text-muted-foreground flex-shrink-0" />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium truncate">{v.file_name}</p>
                      <a
                        href={v.file_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-xs text-primary hover:underline truncate block"
                      >
                        {v.file_url}
                      </a>
                    </div>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7 text-destructive hover:text-destructive"
                      onClick={() => handleDeleteVideoLink(v.id)}
                    >
                      <X className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </main>
    </ModuleLayout>
  );
};

export default EventDetail;
