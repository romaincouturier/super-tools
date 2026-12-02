import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { AlertTriangle, Check, ExternalLink, ImageIcon, Trash2 } from "lucide-react";
import { parseCanvaLink } from "../../../supabase/functions/_shared/canva-link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import SocialContentDetailsSections from "@/components/social/SocialContentDetailsSections";
import SocialPostCarousel from "@/components/social/SocialPostCarousel";
import SocialMediaPicker, { SocialMediaThumb, mediaDisplayName } from "@/components/social/SocialMediaPicker";
import { useDemoMode } from "@/contexts/DemoModeContext";
import { demoBlur } from "@/lib/demoMask";
import { useToast } from "@/hooks/use-toast";
import { useMediaByIds, type MediaItem } from "@/hooks/useMedia";
import { useAutoSaveForm, type AutoSaveFormValues } from "@/hooks/useAutoSaveForm";
import { useConfirm } from "@/hooks/useConfirm";
import {
  useDeleteSocialGroup,
  useDeleteSocialPost,
  useSaveSocialGroup,
  useSetSocialPostPublished,
  useSocialChannels,
  useSocialGroup,
  useProfileLabel,
  useValidateSocialContent,
  useSocialThemes,
  useUpdatePublishedSocialPost,
} from "@/hooks/useSocialContents";
import { toastError } from "@/lib/toastError";
import { formatAlert } from "../../../supabase/functions/_shared/social-post-alerts";
import {
  DISPLAY_STATUS_LABELS,
  validateDateRemoval,
  detailsFromGroup,
  detailsPayload,
  TITLE_MAX,
  type SocialDetailsForm,
  validateStatusChange,
  type SocialDraftStatus,
  NO_CHANNEL_MESSAGE,
  alertsByChannel,
  buildGroupPosts,
  publishedPostEdits,
  SOCIAL_FORMAT_LABELS,
  parisLocalToUtcIso,
  utcIsoToParisLocal,
  type SocialChannel,
  type SocialContentGroup,
  type SocialFormat,
  type SocialGroupDraft,
  getGroup,
  UNSCHEDULE_BEFORE_CLEARING_DATE_MESSAGE,
} from "@/services/socialContents";

interface ComposerValues extends AutoSaveFormValues {
  channelIds: string[];
  format: SocialFormat;
  sync: boolean;
  themeId: string | null;
  commonText: string;
  texts: Record<string, string>;
  commonMediaId: string | null;
  mediaIds: Record<string, string | null>;
  commonCanvaUrl: string;
  canvaUrls: Record<string, string>;
  date: string;
  time: string;
  /** Même date pour tous les canaux ; décochée, chaque onglet a sa date (channelDates). */
  sameDate: boolean;
  channelDates: Record<string, { date: string; time: string }>;
  statuses: Record<string, SocialDraftStatus>;
  details: SocialDetailsForm;
}

const DEFAULT_TIME = "09:00";

/** Visuel choisi : vignette, nom masqué en démo, Changer et Retirer. */
function VisualField({ label, mediaId, mediaById, onPick, onRemove, canvaUrl, onCanvaChange, canvaDisabled, postId, onCoverChange }: {
  label: string;
  /** Déclinaison enregistrée portant la série d'images (carrousel), null avant enregistrement. */
  postId: string | null;
  onCoverChange: (mediaId: string | null) => void;
  mediaId: string | null;
  mediaById: Map<string, MediaItem>;
  onPick: () => void;
  onRemove: () => void;
  canvaUrl: string;
  onCanvaChange: (value: string) => void;
  canvaDisabled?: boolean;
}) {
  const { isDemoMode } = useDemoMode();
  const item = mediaId ? mediaById.get(mediaId) : undefined;
  return (
    <div className="space-y-1">
      <Label>{label}</Label>
      <div className="flex items-center gap-3">
        {mediaId ? (
          <>
            <div className="h-16 w-16 shrink-0 overflow-hidden rounded border bg-muted" data-testid="social-visual-thumb">
              {item ? <SocialMediaThumb item={item} /> : <ImageIcon className="m-auto mt-5 h-6 w-6 text-muted-foreground" />}
            </div>
            <span className="min-w-0 flex-1 truncate text-sm">{item ? mediaDisplayName(item, isDemoMode) : "Visuel sélectionné"}</span>
            <Button type="button" variant="outline" size="sm" onClick={onPick}>Changer</Button>
            <Button type="button" variant="ghost" size="sm" onClick={onRemove}>Retirer</Button>
          </>
        ) : (
          <Button type="button" variant="outline" size="sm" onClick={onPick}>
            <ImageIcon className="h-4 w-4 mr-1" /> Choisir dans la Médiathèque
          </Button>
        )}
      </div>
      <SocialPostCarousel postId={postId} coverId={mediaId} readOnly={canvaDisabled} onCoverChange={onCoverChange} />
      <CanvaLinkField value={canvaUrl} onChange={onCanvaChange} disabled={canvaDisabled} hasFile={!!mediaId} label={label} />
    </div>
  );
}

/** Lien Canva : format contrôlé, ouverture dans un nouvel onglet, badge tant que le fichier n'est pas importé. */
function CanvaLinkField({ value, onChange, disabled, hasFile, label }: {
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  hasFile: boolean;
  label: string;
}) {
  const parsed = parseCanvaLink(value);
  const id = useId();
  return (
    <div className="space-y-1 pt-1">
      <div className="flex items-center gap-2">
        <Label htmlFor={id} className="text-xs text-muted-foreground">Lien Canva</Label>
        {parsed.ok && parsed.url && !hasFile && (
          <Badge variant="secondary" className="px-1.5 py-0 text-[10px]" data-testid="social-visual-to-import">Visuel à importer</Badge>
        )}
      </div>
      <div className="flex items-center gap-2">
        <Input
          id={id}
          aria-label={`Lien Canva ${label}`}
          placeholder="https://www.canva.com/design/…"
          value={value}
          disabled={disabled}
          aria-invalid={!parsed.ok}
          onChange={(e) => onChange(e.target.value)}
        />
        {parsed.ok && parsed.url && (
          <Button type="button" variant="outline" size="sm" asChild>
            <a href={parsed.url} target="_blank" rel="noopener noreferrer">
              <ExternalLink className="h-4 w-4 mr-1" /> Ouvrir dans Canva
            </a>
          </Button>
        )}
        {value && !disabled && (
          <Button type="button" variant="ghost" size="sm" onClick={() => onChange("")}>Effacer</Button>
        )}
      </div>
      {"error" in parsed && <p className="text-xs text-destructive">{parsed.error}</p>}
    </div>
  );
}

const COMMON_VISUAL = "__common__";

interface SocialComposerDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Contenu existant à rouvrir, null pour un nouveau contenu. */
  groupId: string | null;
}

export default function SocialComposerDialog({ open, onOpenChange, groupId }: SocialComposerDialogProps) {
  const { toast } = useToast();
  const { isDemoMode } = useDemoMode();
  const { data: channels = [], isLoading: channelsLoading } = useSocialChannels();
  const [currentId, setCurrentId] = useState<string>("");
  /** Un nouveau contenu est relu dès son premier enregistrement, pour le marquage et la suppression. */
  const [savedOnce, setSavedOnce] = useState(false);
  const queryId = groupId ?? (savedOnce && currentId ? currentId : null);
  const {
    data: group, isFetching: groupFetching, isPending: groupPending, isError: groupError, refetch: refetchGroup,
  } = useSocialGroup(open ? queryId : null);
  /** Dernier état connu du contenu en base, mis à jour aussi par les relectures explicites. */
  const groupRef = useRef<SocialContentGroup | null | undefined>(group);
  groupRef.current = group;
  const refetchRef = useRef(refetchGroup);
  refetchRef.current = refetchGroup;
  /** Lu au moment de l'action : un enregistrement peut aboutir pendant qu'une confirmation est ouverte. */
  const savedOnceRef = useRef(false);
  const save = useSaveSocialGroup();
  const { mutateAsync: updatePublished } = useUpdatePublishedSocialPost();
  const { mutateAsync: setPublished } = useSetSocialPostPublished();
  const { mutateAsync: removePost } = useDeleteSocialPost();
  const { mutateAsync: removeGroup } = useDeleteSocialGroup();
  /** Marquage ou suppression en cours : aucune sauvegarde automatique ne part. */
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const setBusyState = (value: boolean) => {
    busyRef.current = value;
    setBusy(value);
  };
  const { confirm, ConfirmDialog } = useConfirm();
  const validateMutation = useValidateSocialContent();
  const { data: validatorLabel } = useProfileLabel(group?.validated_by ?? null);
  const channelsById = useMemo(() => new Map(channels.map((c) => [c.id, c])), [channels]);
  const themesQuery = useSocialThemes();
  const themes = useMemo(() => themesQuery.data ?? [], [themesQuery.data]);
  /** Tant que les thèmes ne sont pas lus, « Sans thème » serait faux pour un contenu qui en a un. */
  const themesReady = !themesQuery.isPending && !themesQuery.isError;

  const [channelIds, setChannelIds] = useState<string[]>([]);
  const [format, setFormat] = useState<SocialFormat>("post");
  const [sync, setSync] = useState(true);
  const [themeId, setThemeId] = useState<string | null>(null);
  const [commonText, setCommonText] = useState("");
  const [texts, setTexts] = useState<Record<string, string>>({});
  const [commonMediaId, setCommonMediaId] = useState<string | null>(null);
  const [mediaIds, setMediaIds] = useState<Record<string, string | null>>({});
  const [commonCanvaUrl, setCommonCanvaUrl] = useState("");
  const [canvaUrls, setCanvaUrls] = useState<Record<string, string>>({});
  /** Seuls les visuels choisis sont lus ; le sélecteur charge la Médiathèque à son ouverture. */
  const chosenMediaIds = useMemo(
    () => [commonMediaId, ...Object.values(mediaIds)].filter((id): id is string => !!id),
    [commonMediaId, mediaIds],
  );
  const mediaQuery = useMediaByIds(chosenMediaIds, { enabled: open });
  const mediaById = useMemo(() => new Map((mediaQuery.data ?? []).map((m) => [m.id, m])), [mediaQuery.data]);
  /** Déclinaisons enregistrées : la série d'images (carrousel) s'édite sur la ligne en base. */
  const postIdByChannel = useMemo(() => new Map((group?.posts ?? []).map((p) => [p.channel_id, p.id])), [group?.posts]);
  const referencePostId = useMemo(
    () => (group?.posts ?? []).find((p) => p.publication_status !== "published")?.id ?? null,
    [group?.posts],
  );
  /** Cible du sélecteur ouvert : visuel commun ou identifiant du canal. */
  const [pickerFor, setPickerFor] = useState<string | null>(null);
  const [date, setDate] = useState("");
  /** Statut choisi par déclinaison non publiée, indépendant de la date. */
  const [statuses, setStatuses] = useState<Record<string, SocialDraftStatus>>({});
  /** Champs communs du contenu (titre, brief, classement, sources, notes, préparation). */
  const [details, setDetails] = useState<SocialDetailsForm>(() => detailsFromGroup(null));
  const [time, setTime] = useState("");
  const [sameDate, setSameDate] = useState(true);
  const [channelDates, setChannelDates] = useState<Record<string, { date: string; time: string }>>({});
  const [activeTab, setActiveTab] = useState("");
  const initializedFor = useRef<string | null>(null);
  /** Chaîne des enregistrements : chacun attend le précédent, l'ordre d'écriture suit l'ordre de saisie. */
  const saveChain = useRef<Promise<unknown>>(Promise.resolve());
  const lastSaveFailed = useRef(false);

  const toDraft = useCallback((v: ComposerValues): SocialGroupDraft => ({
    groupId: currentId,
    format: v.format,
    sync: v.sync,
    themeId: v.details.theme_ids.includes(v.themeId ?? "") ? v.themeId : (v.details.theme_ids[0] ?? null),
    channelIds: v.channelIds,
    commonText: v.commonText,
    texts: v.texts,
    commonMediaId: v.commonMediaId,
    mediaIds: v.mediaIds,
    commonCanvaUrl: v.commonCanvaUrl,
    canvaUrls: v.canvaUrls,
    scheduledAt: v.date ? parisLocalToUtcIso(v.date, v.time || DEFAULT_TIME) : null,
    ...(v.sameDate ? {} : {
      scheduledAts: Object.fromEntries(v.channelIds.map((id) => {
        const d = v.channelDates[id];
        return [id, d?.date ? parisLocalToUtcIso(d.date, d.time || DEFAULT_TIME) : null];
      })),
    }),
    statuses: Object.fromEntries(v.channelIds.map((id) => [id, v.statuses[id] ?? "unscheduled"])),
    details: detailsPayload(v.details, v.commonText || Object.values(v.texts).find((t) => t.trim()) || ""),
  }), [currentId]);

  /** Relit le contenu et met à jour l'état connu de la base sans attendre le rendu. */
  const reloadGroup = useCallback(async () => {
    const data = (await refetchRef.current()).data;
    groupRef.current = data;
    return data;
  }, []);

  /** Ajoute une écriture à la chaîne : marquage et suppressions passent après les sauvegardes en cours. */
  const enqueue = useCallback(<T,>(task: () => Promise<T>): Promise<T> => {
    const run = saveChain.current.then(task);
    saveChain.current = run.catch(() => undefined);
    return run;
  }, []);

  const { mutateAsync } = save;
  const runSave = useCallback((v: ComposerValues): Promise<boolean> => {
    const draft = toDraft(v);
    const run = saveChain.current.then(async () => {
      try {
        await mutateAsync(draft);
        // La chaîne survit à la fermeture : un autre contenu peut être ouvert entre-temps.
        const known = !groupRef.current || groupRef.current.id === draft.groupId ? groupRef.current : await getGroup(draft.groupId);
        for (const edit of publishedPostEdits(known?.posts ?? [], draft)) {
          try {
            await updatePublished(edit);
          } catch (e) {
            // La déclinaison n'est plus publiée (marquage annulé ailleurs) : relire plutôt que réessayer.
            if ((e as { code?: string } | null)?.code !== "22023") throw e;
            if (groupRef.current?.id === draft.groupId) await reloadGroup();
          }
        }
        lastSaveFailed.current = false;
        savedOnceRef.current = true;
        setSavedOnce(true);
        return true;
      } catch (e) {
        lastSaveFailed.current = true;
        toastError(toast, e);
        return false;
      }
    });
    saveChain.current = run;
    return run;
  }, [mutateAsync, updatePublished, reloadGroup, toDraft, toast]);

  const handleAutoSave = useCallback(async (values: AutoSaveFormValues): Promise<boolean> => {
    const v = values as ComposerValues;
    if (!currentId || busyRef.current || v.channelIds.length === 0) return false;
    return runSave(v);
  }, [currentId, runSave]);

  const formValues = useMemo<ComposerValues>(
    () => ({ channelIds, format, sync, themeId, commonText, texts, commonMediaId, mediaIds, commonCanvaUrl, canvaUrls, date, time, sameDate, channelDates, statuses, details }),
    [channelIds, format, sync, themeId, commonText, texts, commonMediaId, mediaIds, commonCanvaUrl, canvaUrls, date, time, sameDate, channelDates, statuses, details],
  );

  const { autoSaving, lastSaved, resetTracking, flushAndGetPending } = useAutoSaveForm({
    open: open && !!currentId && !busy,
    formValues,
    onSave: handleAutoSave,
  });

  useEffect(() => {
    if (!open) {
      initializedFor.current = null;
      setCurrentId("");
      setSavedOnce(false);
      savedOnceRef.current = false;
      return;
    }
    const key = groupId ?? "new";
    if (initializedFor.current === key) return;
    if (groupId && (groupFetching || groupPending)) return;
    initializedFor.current = key;
    lastSaveFailed.current = false;

    if (groupId && (groupError || !group)) {
      toastError(toast, "Contenu introuvable");
      onOpenChange(false);
      return;
    }

    const posts = group?.posts ?? [];
    const ids = posts.map((p) => p.channel_id);
    const reference = posts.find((p) => p.publication_status !== "published") ?? posts[0];
    const firstText = reference?.text ?? "";
    const scheduled = posts.find((p) => p.publication_status !== "published" && p.scheduled_at)?.scheduled_at
      ?? posts.find((p) => p.scheduled_at)?.scheduled_at ?? null;
    const local = scheduled ? utcIsoToParisLocal(scheduled) : null;
    setCurrentId(group?.id ?? groupId ?? crypto.randomUUID());
    setChannelIds(ids);
    setFormat(group?.format ?? "post");
    setSync(group?.sync ?? true);
    setThemeId(group?.theme_id ?? null);
    setCommonText(firstText);
    setTexts(Object.fromEntries(posts.map((p) => [p.channel_id, p.text])));
    setCommonMediaId(reference?.media_id ?? null);
    setMediaIds(Object.fromEntries(posts.map((p) => [p.channel_id, p.media_id ?? null])));
    setCommonCanvaUrl(reference?.canva_url ?? "");
    setCanvaUrls(Object.fromEntries(posts.map((p) => [p.channel_id, p.canva_url ?? ""])));
    setPickerFor(null);
    setDate(local?.date ?? "");
    setTime(local?.time ?? "");
    const pendingDates = new Set(posts.filter((p) => p.publication_status !== "published").map((p) => p.scheduled_at ?? ""));
    setSameDate(pendingDates.size <= 1);
    setChannelDates(Object.fromEntries(posts.map((p) => {
      const l = p.scheduled_at ? utcIsoToParisLocal(p.scheduled_at) : null;
      return [p.channel_id, { date: l?.date ?? "", time: l?.time ?? "" }];
    })));
    setDetails(detailsFromGroup(group));
    setStatuses(Object.fromEntries(posts
      .filter((p) => p.publication_status !== "published")
      .map((p) => [p.channel_id, p.publication_status as SocialDraftStatus])));
    setActiveTab(reference?.channel_id ?? "");
    resetTracking();
  }, [open, groupId, group, groupFetching, groupPending, groupError, resetTracking, toast, onOpenChange]);

  const orderedSelected = channels.filter((c) => channelIds.includes(c.id));
  /** Déclinaisons publiées selon la base : modifiables seules, jamais décochables. */
  const publishedChannelIds = useMemo(
    () => new Set((group?.posts ?? [])
      .filter((p) => p.publication_status === "published")
      .map((p) => p.channel_id)),
    [group],
  );

  // Synchro active : le texte et le visuel des non publiées restent ceux du commun, pour qu'aucun
  // texte périmé ne soit enregistré sur une déclinaison au moment où elle devient publiée.
  useEffect(() => {
    if (!sync) return;
    const editable = channelIds.filter((id) => !publishedChannelIds.has(id));
    setTexts((prev) => (editable.every((id) => prev[id] === commonText)
      ? prev
      : { ...prev, ...Object.fromEntries(editable.map((id) => [id, commonText])) }));
    setMediaIds((prev) => (editable.every((id) => id in prev && prev[id] === commonMediaId)
      ? prev
      : { ...prev, ...Object.fromEntries(editable.map((id) => [id, commonMediaId])) }));
    setCanvaUrls((prev) => (editable.every((id) => prev[id] === commonCanvaUrl)
      ? prev
      : { ...prev, ...Object.fromEntries(editable.map((id) => [id, commonCanvaUrl])) }));
  }, [sync, commonText, commonMediaId, commonCanvaUrl, channelIds, publishedChannelIds]);

  const toggleChannel = (id: string, checked: boolean) => {
    setChannelIds((prev) => (checked ? [...prev, id] : prev.filter((c) => c !== id)));
    if (checked) {
      setTexts((prev) => (id in prev ? prev : { ...prev, [id]: commonText }));
      setMediaIds((prev) => (id in prev ? prev : { ...prev, [id]: commonMediaId }));
      setCanvaUrls((prev) => (id in prev ? prev : { ...prev, [id]: commonCanvaUrl }));
      setChannelDates((prev) => (id in prev ? prev : { ...prev, [id]: { date, time } }));
      if (!activeTab || !channelIds.includes(activeTab)) setActiveTab(id);
    } else if (activeTab === id) {
      setActiveTab(channelIds.find((c) => c !== id) ?? "");
    }
  };

  const toggleSync = async (next: boolean) => {
    const editable = channelIds.filter((id) => !publishedChannelIds.has(id));
    if (next) {
      const tab = activeTab && editable.includes(activeTab)
        ? activeTab
        : orderedSelected.find((c) => !publishedChannelIds.has(c.id))?.id;
      const distinct = new Set(editable.map((id) => JSON.stringify([
        texts[id] ?? commonText,
        id in mediaIds ? mediaIds[id] : commonMediaId,
        canvaUrls[id] ?? commonCanvaUrl,
      ])));
      if (distinct.size > 1) {
        const ok = await confirm({
          title: "Réactiver le texte commun ?",
          description: "Seuls le texte et le visuel de l'onglet affiché seront conservés. Ceux propres aux autres canaux seront remplacés.",
          confirmText: "Remplacer",
          variant: "destructive",
        });
        if (!ok) return;
      }
      if (tab) {
        setCommonText(texts[tab] ?? commonText);
        setCommonMediaId(tab in mediaIds ? mediaIds[tab] : commonMediaId);
        setCommonCanvaUrl(canvaUrls[tab] ?? commonCanvaUrl);
      }
    } else {
      const own = (id: string) => publishedChannelIds.has(id);
      setTexts(Object.fromEntries(channelIds.map((id) => [id, own(id) ? (texts[id] ?? "") : commonText])));
      setMediaIds(Object.fromEntries(channelIds.map((id) => [id, own(id) ? (mediaIds[id] ?? null) : commonMediaId])));
      setCanvaUrls(Object.fromEntries(channelIds.map((id) => [id, own(id) ? (canvaUrls[id] ?? "") : commonCanvaUrl])));
      if (!activeTab || !channelIds.includes(activeTab)) setActiveTab(orderedSelected[0]?.id ?? "");
    }
    setSync(next);
  };

  const changeDate = (value: string) => {
    setDate(value);
    if (value && !time) setTime(DEFAULT_TIME);
  };

  /** Date effective d'un canal : la commune, ou la sienne quand « Même date » est décochée. */
  const dateOf = (channelId: string) => (sameDate ? date : (channelDates[channelId]?.date ?? ""));

  const toggleSameDate = (next: boolean) => {
    if (next) {
      const editable = channelIds.filter((id) => !publishedChannelIds.has(id));
      const source = [activeTab, ...editable].map((id) => channelDates[id]).find((d) => d?.date);
      const nextDate = source?.date ?? "";
      if (!nextDate && editable.some((id) => statuses[id] === "scheduled")) {
        toast({ title: UNSCHEDULE_BEFORE_CLEARING_DATE_MESSAGE, variant: "destructive" });
        return;
      }
      setDate(nextDate);
      setTime(source?.time ?? "");
    } else {
      setChannelDates((prev) => ({
        ...prev,
        ...Object.fromEntries(channelIds.filter((id) => !publishedChannelIds.has(id)).map((id) => [id, { date, time }])),
      }));
    }
    setSameDate(next);
  };

  const changeChannelDate = (channelId: string, patch: Partial<{ date: string; time: string }>) => {
    setChannelDates((prev) => {
      const cur = prev[channelId] ?? { date: "", time: "" };
      const nextVal = { ...cur, ...patch };
      if (patch.date !== undefined && patch.date && !nextVal.time) nextVal.time = DEFAULT_TIME;
      if (patch.date === "") nextVal.time = "";
      return { ...prev, [channelId]: nextVal };
    });
  };

  const clearChannelDate = (channelId: string) => {
    if (statuses[channelId] === "scheduled") {
      toast({ title: UNSCHEDULE_BEFORE_CLEARING_DATE_MESSAGE, variant: "destructive" });
      return;
    }
    changeChannelDate(channelId, { date: "" });
  };

  const changeStatus = (channelId: string, next: SocialDraftStatus) => {
    const refusal = validateStatusChange(next, dateOf(channelId) ? "x" : null);
    if (refusal) {
      toast({ title: refusal, variant: "destructive" });
      return;
    }
    setStatuses((prev) => ({ ...prev, [channelId]: next }));
  };

  const clearDate = () => {
    const refusal = validateDateRemoval(channelIds
      .filter((id) => !publishedChannelIds.has(id))
      .map((id) => statuses[id] ?? "unscheduled"));
    if (refusal) {
      toast({ title: refusal, variant: "destructive" });
      return;
    }
    setDate("");
    setTime("");
  };

  const handleValidate = async (validated: boolean) => {
    setBusyState(true);
    try {
      flushAndGetPending();
      if (!(await runSave(formValues))) return;
      await enqueue(() => validateMutation.mutateAsync({ groupId: currentId, validated }));
      await reloadGroup();
    } catch (e) {
      toastError(toast, e);
    } finally {
      setBusyState(false);
    }
  };

  const handleClose = (isOpen: boolean) => {
    // Une opération (marquage, suppression) est en cours : la fermeture attendrait une saisie périmée.
    if (!isOpen && busyRef.current) return;
    if (!isOpen) {
      const pending = flushAndGetPending() as ComposerValues | null;
      const values = pending ?? (lastSaveFailed.current ? formValues : null);
      const hasText = [formValues.commonText, ...Object.values(formValues.texts)].some((t) => t.trim());
      if (formValues.channelIds.length === 0 && hasText) {
        toast({ title: "Brouillon non enregistré : choisissez au moins un canal", variant: "destructive" });
      } else if (values) {
        handleAutoSave(values);
      }
    }
    onOpenChange(isOpen);
  };

  const handleSave = async () => {
    if (channelIds.length === 0) {
      toastError(toast, NO_CHANNEL_MESSAGE);
      return;
    }
    flushAndGetPending();
    if (await runSave(formValues)) onOpenChange(false);
  };

  const setVisual = (target: string, mediaId: string | null) => {
    if (target === COMMON_VISUAL) setCommonMediaId(mediaId);
    else setMediaIds((prev) => ({ ...prev, [target]: mediaId }));
  };

  /** Enregistre la saisie en attente (ou celle dont l'enregistrement a échoué), puis attend la fin des écritures. */
  const flushPending = async (): Promise<boolean> => {
    const pending = flushAndGetPending() as ComposerValues | null;
    const values = pending ?? (lastSaveFailed.current ? formValues : null);
    if (values && values.channelIds.length > 0) return runSave(values);
    await saveChain.current;
    return !lastSaveFailed.current;
  };

  const togglePublished = async (channelId: string) => {
    setBusyState(true);
    try {
      if (!(await flushPending())) return;
      const post = (await reloadGroup())?.posts.find((p) => p.channel_id === channelId);
      if (!post) return;
      const publish = post.publication_status !== "published";
      if (!publish && sync && (post.text !== commonText || post.media_id !== commonMediaId)) {
        const ok = await confirm({
          title: "Reprendre le texte et le visuel communs ?",
          description: "Les corrections faites après publication seront remplacées.",
          confirmText: "Reprendre",
          variant: "destructive",
        });
        if (!ok) return;
      }
      await enqueue(() => setPublished({ postId: post.id, published: publish }));
      const fresh = (await reloadGroup())?.posts.find((p) => p.channel_id === channelId);
      const own = !publish && sync
        ? { text: commonText, media: commonMediaId, canva: commonCanvaUrl }
        : {
          text: fresh?.text ?? texts[channelId] ?? "",
          media: fresh ? fresh.media_id : (mediaIds[channelId] ?? null),
          canva: fresh ? (fresh.canva_url ?? "") : (canvaUrls[channelId] ?? ""),
        };
      const nextTexts = { ...texts, [channelId]: own.text };
      const nextMediaIds = { ...mediaIds, [channelId]: own.media };
      const nextCanvaUrls = { ...canvaUrls, [channelId]: own.canva };
      setTexts(nextTexts);
      setMediaIds(nextMediaIds);
      setCanvaUrls(nextCanvaUrls);
      // Annulée, la déclinaison rejoint le groupe : sa date (et, synchro active, le texte et le visuel communs).
      // Statut retrouvé : celui de la base, Brouillon si le contenu n'a plus de date.
      const restored: SocialDraftStatus = date && fresh?.publication_status === "scheduled" ? "scheduled" : "unscheduled";
      const nextStatuses = { ...statuses, [channelId]: restored };
      if (!publish) setStatuses(nextStatuses);
      if (!publish) await runSave({ ...formValues, texts: nextTexts, mediaIds: nextMediaIds, canvaUrls: nextCanvaUrls, statuses: nextStatuses });
    } catch (e) {
      toastError(toast, e);
    } finally {
      setBusyState(false);
    }
  };

  /** Supprime tout le contenu, sans enregistrer la saisie en attente, puis ferme. */
  const removeWholeContent = async () => {
    flushAndGetPending();
    await saveChain.current;
    if (groupId || savedOnceRef.current) await enqueue(() => removeGroup(currentId));
    onOpenChange(false);
  };

  const deleteDeclination = async (channelId: string) => {
    const remaining = channelIds.filter((c) => c !== channelId);
    const name = channelsById.get(channelId)?.name ?? "ce canal";
    const ok = await confirm({
      title: "Supprimer cette déclinaison ?",
      description: remaining.length === 0
        ? `C'est la dernière déclinaison : supprimer ${name} supprime tout le contenu.`
        : `La déclinaison ${name} sera supprimée. Les autres canaux du contenu sont conservés.`,
      confirmText: "Supprimer cette déclinaison",
      variant: "destructive",
    });
    if (!ok) return;
    setBusyState(true);
    const previous = { channelIds, activeTab };
    try {
      if (remaining.length === 0) {
        await removeWholeContent();
        return;
      }
      // Le canal quitte la saisie avant la suppression : aucune sauvegarde ne peut le réinsérer.
      // La saisie en attente est réenregistrée à la fin, sans lui.
      setChannelIds(remaining);
      setActiveTab(orderedSelected.find((c) => c.id !== channelId)?.id ?? "");
      flushAndGetPending();
      await saveChain.current;
      if (groupId || savedOnceRef.current) {
        const post = (await reloadGroup())?.posts.find((p) => p.channel_id === channelId);
        if (post) await enqueue(() => removePost(post.id));
      }
    } catch (e) {
      setChannelIds(previous.channelIds);
      setActiveTab(previous.activeTab);
      toastError(toast, e);
    } finally {
      setBusyState(false);
    }
  };

  const deleteContent = async () => {
    const ok = await confirm({
      title: "Supprimer tout le contenu ?",
      description: "Toutes les déclinaisons de ce contenu seront supprimées, publiées comprises.",
      confirmText: "Supprimer tout le contenu",
      variant: "destructive",
    });
    if (!ok) return;
    setBusyState(true);
    try {
      await removeWholeContent();
    } catch (e) {
      toastError(toast, e);
    } finally {
      setBusyState(false);
    }
  };

  /** Statut, marquage publié et suppression de la déclinaison d'un onglet. */
  const declinationBar = (c: SocialChannel) => {
    const saved = group?.posts.some((p) => p.channel_id === c.id) ?? false;
    const published = publishedChannelIds.has(c.id);
    const status: SocialDraftStatus = statuses[c.id] ?? "unscheduled";
    return (
      <div className="mb-2 flex flex-wrap items-center gap-2 rounded border bg-muted/40 px-3 py-2 text-sm" data-testid="social-declination-bar">
        {published ? (
          <Badge variant="default">{DISPLAY_STATUS_LABELS.published}</Badge>
        ) : (
          <Select value={status} onValueChange={(v) => changeStatus(c.id, v as SocialDraftStatus)} disabled={busy}>
            <SelectTrigger className="h-8 w-36" aria-label={`Statut ${c.name}`}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="unscheduled">{DISPLAY_STATUS_LABELS.unscheduled}</SelectItem>
              <SelectItem value="scheduled">{DISPLAY_STATUS_LABELS.scheduled}</SelectItem>
            </SelectContent>
          </Select>
        )}
        {published && <span className="text-xs text-muted-foreground">Publié, modifié seul</span>}
        <div className="ml-auto flex flex-wrap items-center gap-2">
          {!published && !dateOf(c.id) && (
            <span className="text-xs text-muted-foreground">Planifiez une date pour marquer publié</span>
          )}
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={busy || !saved || (!published && !dateOf(c.id))}
            onClick={() => togglePublished(c.id)}
          >
            {published ? "Annuler le marquage" : "Marquer publié"}
          </Button>
          <Button type="button" variant="ghost" size="sm" disabled={busy} onClick={() => deleteDeclination(c.id)}>
            <Trash2 className="h-4 w-4 mr-1" /> Supprimer cette déclinaison
          </Button>
        </div>
      </div>
    );
  };

  /** Visuels choisis relus : un visuel absent du résultat (supprimé) compte comme manquant. */
  const libraryReady = !mediaQuery.isPending && !mediaQuery.isError && !mediaQuery.isPlaceholderData;

  const liveAlerts = useMemo(
    () => alertsByChannel(
      buildGroupPosts(toDraft(formValues)).map((p) => ({
        ...p,
        media_id: p.media_id && libraryReady && !mediaById.has(p.media_id) ? null : p.media_id,
        publication_status: publishedChannelIds.has(p.channel_id) ? "published" as const : undefined,
      })),
      channelsById,
    ),
    [formValues, channelsById, toDraft, libraryReady, mediaById, publishedChannelIds],
  );

  const loading = channelsLoading || (!!groupId && initializedFor.current !== groupId);

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="w-full sm:max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-3">
            {groupId ? "Modifier le contenu" : "Nouveau contenu"}
            <span className="text-xs font-normal text-muted-foreground">
              {autoSaving ? (
                <span className="flex items-center gap-1"><Spinner size="sm" className="h-3 w-3" /> Enregistrement...</span>
              ) : lastSaved ? (
                <span className="flex items-center gap-1"><Check className="h-3 w-3 text-green-600" /> Sauvegardé</span>
              ) : null}
            </span>
          </DialogTitle>
        </DialogHeader>

        {loading ? (
          <div className="flex justify-center py-10"><Spinner /></div>
        ) : (
          <div className="space-y-4">
            <div className="space-y-1">
              <Label htmlFor="social-title">Titre interne</Label>
              <Input
                id="social-title"
                maxLength={TITLE_MAX}
                placeholder="Par défaut : début du texte"
                style={demoBlur(isDemoMode)}
                value={details.title}
                onChange={(e) => setDetails((d) => ({ ...d, title: e.target.value }))}
              />
            </div>
            <div className="space-y-2">
              <Label>Canaux</Label>
              <TooltipProvider>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {channels.map((c) => (
                    <label key={c.id} className="flex items-center gap-2 rounded border px-3 py-2 cursor-pointer">
                      <Checkbox
                        checked={channelIds.includes(c.id)}
                        disabled={publishedChannelIds.has(c.id)}
                        title={publishedChannelIds.has(c.id) ? "Déclinaison publiée : supprimez-la pour la retirer" : undefined}
                        onCheckedChange={(v) => toggleChannel(c.id, v === true)}
                      />
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <Badge variant="outline">{c.abbreviation}</Badge>
                        </TooltipTrigger>
                        <TooltipContent>{c.name}</TooltipContent>
                      </Tooltip>
                      <span className="text-sm">{c.name}</span>
                    </label>
                  ))}
                </div>
              </TooltipProvider>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label>Format</Label>
                <Select value={format} onValueChange={(v) => setFormat(v as SocialFormat)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {Object.entries(SOCIAL_FORMAT_LABELS).map(([k, l]) => (
                      <SelectItem key={k} value={k}>{l}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="flex items-center gap-2 sm:pt-6">
                <Switch id="social-sync" checked={sync} onCheckedChange={toggleSync} />
                <Label htmlFor="social-sync">Texte commun à tous les canaux</Label>
              </div>
            </div>

            {orderedSelected.length === 0 ? (
              <div className="space-y-1">
                <Label htmlFor="social-text">Texte</Label>
                <Textarea id="social-text" rows={8} style={demoBlur(isDemoMode)} value={commonText} onChange={(e) => setCommonText(e.target.value)} />
                <div className="pt-2">
                  <VisualField
                    label="Visuel"
                    mediaId={commonMediaId}
                    mediaById={mediaById}
                    onPick={() => setPickerFor(COMMON_VISUAL)}
                    onRemove={() => setCommonMediaId(null)}
                    postId={referencePostId}
                    onCoverChange={setCommonMediaId}
                    canvaUrl={commonCanvaUrl}
                    onCanvaChange={setCommonCanvaUrl}
                  />
                </div>
              </div>
            ) : (
              <Tabs value={activeTab} onValueChange={setActiveTab}>
                <TabsList className="flex flex-wrap h-auto">
                  {orderedSelected.map((c) => (
                    <TabsTrigger key={c.id} value={c.id}>{c.name}</TabsTrigger>
                  ))}
                </TabsList>
                {orderedSelected.map((c) => (
                  <TabsContent key={c.id} value={c.id}>
                    {declinationBar(c)}
                    {!sameDate && !publishedChannelIds.has(c.id) && (
                      <div className="mb-2 flex flex-wrap items-end gap-3" data-testid="social-channel-date">
                        <div className="space-y-1">
                          <Label htmlFor={`social-date-${c.id}`}>Date {c.name} (heure de Paris)</Label>
                          <Input id={`social-date-${c.id}`} type="date" value={channelDates[c.id]?.date ?? ""} onChange={(e) => changeChannelDate(c.id, { date: e.target.value })} />
                        </div>
                        <div className="space-y-1">
                          <Label htmlFor={`social-time-${c.id}`}>Heure {c.name}</Label>
                          <Input
                            id={`social-time-${c.id}`}
                            type="time"
                            value={channelDates[c.id]?.time ?? ""}
                            disabled={!channelDates[c.id]?.date}
                            onChange={(e) => changeChannelDate(c.id, { time: e.target.value || DEFAULT_TIME })}
                          />
                        </div>
                        {channelDates[c.id]?.date && (
                          <Button variant="ghost" size="sm" onClick={() => clearChannelDate(c.id)}>Retirer la date</Button>
                        )}
                      </div>
                    )}
                    {sync && !publishedChannelIds.has(c.id) ? (
                      <div className="space-y-1">
                        <Label htmlFor="social-text">Texte</Label>
                        <Textarea id="social-text" rows={8} style={demoBlur(isDemoMode)} value={commonText} onChange={(e) => setCommonText(e.target.value)} />
                        <div className="pt-2">
                          <VisualField
                            label="Visuel"
                            mediaId={commonMediaId}
                            mediaById={mediaById}
                            onPick={() => setPickerFor(COMMON_VISUAL)}
                            onRemove={() => setCommonMediaId(null)}
                            postId={referencePostId}
                            onCoverChange={setCommonMediaId}
                            canvaUrl={commonCanvaUrl}
                            onCanvaChange={setCommonCanvaUrl}
                          />
                        </div>
                      </div>
                    ) : (
                      <>
                        <Textarea
                          aria-label={`Texte ${c.name}`}
                          rows={8}
                          style={demoBlur(isDemoMode)}
                          value={texts[c.id] ?? ""}
                          onChange={(e) => setTexts((prev) => ({ ...prev, [c.id]: e.target.value }))}
                        />
                        <div className="pt-2">
                          <VisualField
                            label={`Visuel ${c.name}`}
                            mediaId={c.id in mediaIds ? mediaIds[c.id] : commonMediaId}
                            mediaById={mediaById}
                            onPick={() => setPickerFor(c.id)}
                            onRemove={() => setVisual(c.id, null)}
                            postId={postIdByChannel.get(c.id) ?? null}
                            onCoverChange={(id) => setVisual(c.id, id)}
                            canvaUrl={canvaUrls[c.id] ?? commonCanvaUrl}
                            onCanvaChange={(v) => setCanvaUrls((prev) => ({ ...prev, [c.id]: v }))}
                            canvaDisabled={publishedChannelIds.has(c.id)}
                          />
                        </div>
                      </>
                    )}
                  </TabsContent>
                ))}
              </Tabs>
            )}

            {orderedSelected.length > 1 && (
              <div className="flex items-center gap-2">
                <Checkbox id="social-same-date" checked={sameDate} onCheckedChange={(v) => toggleSameDate(v === true)} />
                <Label htmlFor="social-same-date">Même date pour tous les canaux</Label>
              </div>
            )}
            {sameDate && (<>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label htmlFor="social-date">Date (heure de Paris, facultative)</Label>
                <Input id="social-date" type="date" value={date} onChange={(e) => changeDate(e.target.value)} />
              </div>
              <div className="space-y-1">
                <Label htmlFor="social-time">Heure</Label>
                <Input id="social-time" type="time" value={time} disabled={!date} onChange={(e) => setTime(e.target.value || (date ? DEFAULT_TIME : ""))} />
              </div>
            </div>
            {date && (
              <Button variant="ghost" size="sm" onClick={clearDate}>
                Retirer la date
              </Button>
            )}
            </>)}

            <SocialContentDetailsSections
              value={details}
              onChange={setDetails}
              themes={themesReady ? themes : []}
              validatedAt={group?.validated_at ?? null}
              validatedByLabel={validatorLabel ?? null}
              canValidate={!!groupId || savedOnce}
              busy={busy}
              onValidate={handleValidate}
            />

            {liveAlerts.length > 0 && (
              <div className="rounded border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-950/30 dark:text-amber-200" aria-live="polite" data-testid="social-composer-alerts">
                <p className="flex items-center gap-1.5 font-medium">
                  <AlertTriangle className="h-4 w-4" /> Alertes (l'enregistrement reste possible)
                </p>
                <ul className="mt-1 space-y-0.5">
                  {liveAlerts.map((a) => (
                    <li key={a.channelId}>
                      <span className="font-medium">{channelsById.get(a.channelId)?.name ?? "Canal"}</span> : {a.alerts.map(formatAlert).join(", ")}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}

        <DialogFooter>
          {(groupId || savedOnce) && !loading && (
            <Button variant="ghost" className="text-destructive sm:mr-auto" disabled={busy} onClick={deleteContent}>
              <Trash2 className="h-4 w-4 mr-1" /> Supprimer tout le contenu
            </Button>
          )}
          <Button variant="outline" onClick={() => handleClose(false)}>Fermer</Button>
          <Button onClick={handleSave} disabled={save.isPending || loading}>
            {save.isPending ? <Spinner size="sm" /> : "Enregistrer"}
          </Button>
        </DialogFooter>
      </DialogContent>
      <ConfirmDialog />
      <SocialMediaPicker
        open={pickerFor !== null}
        onOpenChange={(next) => { if (!next) setPickerFor(null); }}
        onSelect={(mediaId) => { if (pickerFor) setVisual(pickerFor, mediaId); }}
      />
    </Dialog>
  );
}
