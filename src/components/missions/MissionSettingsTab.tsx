/**
 * Settings tab content for MissionDetailDrawer.
 * Receives form state and setters from the parent drawer — stateless by
 * itself so the drawer remains the single source of truth for auto-save.
 */
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { VoiceTextarea } from "@/components/ui/voice-textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Trash2, Lock } from "lucide-react";
import { Spinner } from "@/components/ui/spinner";
import { TagsInput } from "@/components/ui/tags-input";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { LocationInput } from "@/components/shared/LocationInput";
import { LogisticsChecklist } from "@/components/shared/LogisticsChecklist";
import { TravelTripsSection } from "@/components/travel/TravelTripsSection";
import EmojiPickerButton from "@/components/ui/emoji-picker-button";
import AssignedUserSelector from "@/components/formations/AssignedUserSelector";
import MissionContacts, { type ContactSuggestion } from "./MissionContacts";
import { useMissionActivities } from "@/hooks/useMissions";
import { MissionStatus, missionStatusConfig } from "@/types/missions";
import { useDemoMode } from "@/contexts/DemoModeContext";
import { maskText, maskAmount, demoBlur } from "@/lib/demoMask";
import { PALETTE_COLORS } from "@/lib/colorPalette";

const colorOptions = PALETTE_COLORS;

interface MissionSettingsTabProps {
  missionId: string;
  status: MissionStatus;
  setStatus: (v: MissionStatus) => void;
  title: string;
  setTitle: (v: string) => void;
  missionEmoji: string | null;
  setMissionEmoji: (v: string | null) => void;
  description: string;
  setDescription: (v: string) => void;
  clientName: string;
  setClientName: (v: string) => void;
  location: string;
  setLocation: (v: string) => void;
  assignedTo: string | null;
  setAssignedTo: (v: string | null) => void;
  startDate: string;
  setStartDate: (v: string) => void;
  endDate: string;
  setEndDate: (v: string) => void;
  dailyRate: string;
  setDailyRate: (v: string) => void;
  totalDays: string;
  setTotalDays: (v: string) => void;
  initialAmount: string;
  setInitialAmount: (v: string) => void;
  calculatedTotal: string | null;
  color: string;
  setColor: (v: string) => void;
  tags: string[];
  setTags: (tags: string[]) => void;
  onDelete: () => void;
  deletePending: boolean;
  /** Hide all billing-related fields (used by SuperTilt action spaces). */
  hideBilling?: boolean;
  /** Quick-add contact suggestions. */
  contactSuggestions?: ContactSuggestion[];
}

const MissionSettingsTab = ({
  missionId,
  status,
  setStatus,
  title,
  setTitle,
  missionEmoji,
  setMissionEmoji,
  description,
  setDescription,
  clientName,
  setClientName,
  location,
  setLocation,
  assignedTo,
  setAssignedTo,
  startDate,
  setStartDate,
  endDate,
  setEndDate,
  dailyRate,
  setDailyRate,
  totalDays,
  setTotalDays,
  initialAmount,
  setInitialAmount,
  calculatedTotal,
  color,
  setColor,
  tags,
  setTags,
  onDelete,
  deletePending,
  hideBilling = false,
  contactSuggestions,
}: MissionSettingsTabProps) => {
  // Block setting an end_date until at least one mission activity carries
  // an invoice (number or URL). Existing end_dates stay editable so we
  // never lock the user out of fixing a typo.
  const { isDemoMode } = useDemoMode();
  const { data: activities } = useMissionActivities(missionId);
  const hasInvoice = !!activities?.some((a) => a.invoice_number?.trim() || a.invoice_url?.trim());
  const endDateLocked = !hideBilling && !endDate && !hasInvoice;

  return (
    <>
      {/* Status */}
      <div>
        <Label>Statut</Label>
        <Select value={status} onValueChange={(v) => setStatus(v as MissionStatus)}>
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {(Object.keys(missionStatusConfig) as MissionStatus[]).map((s) => (
              <SelectItem key={s} value={s}>
                <div className="flex items-center gap-2">
                  <div
                    className="w-2 h-2 rounded-full"
                    style={{ backgroundColor: missionStatusConfig[s].color }}
                  />
                  {missionStatusConfig[s].label}
                </div>
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Title */}
      <div>
        <Label>Titre</Label>
        <div className="flex items-center gap-2">
          <EmojiPickerButton emoji={missionEmoji} onEmojiChange={setMissionEmoji} size="md" />
          <Input value={title} onChange={(e) => setTitle(e.target.value)} className="flex-1" style={demoBlur(isDemoMode)} />
        </div>
      </div>

      {/* Description */}
      <div>
        <Label>Description</Label>
        <div style={demoBlur(isDemoMode)}>
        <VoiceTextarea
          value={description}
          onValueChange={setDescription}
          onChange={(e) => setDescription(e.target.value)}
          rows={6}
          placeholder="Description de la mission..."
        />
        </div>
      </div>

      {/* Client info */}
      <div>
        <Label>Entreprise</Label>
        <Input
          value={isDemoMode ? maskText(clientName) : clientName}
          onChange={(e) => setClientName(e.target.value)}
          placeholder="Nom de l'entreprise"
          readOnly={isDemoMode}
        />
      </div>

      {/* Location */}
      <div>
        <Label>Lieu</Label>
        <LocationInput value={location} onChange={setLocation} />
      </div>

      {/* Logistics checklist (replaces the train/hotel buttons UI) */}
      <div className="border rounded-lg p-3 bg-muted/30">
        <LogisticsChecklist entityType="mission" entityId={missionId} startDate={startDate} />
      </div>

      {/* Déplacements : un par venue, ajout libre */}
      <div className="border rounded-lg p-3 bg-muted/30">
        <TravelTripsSection entityType="mission" entityId={missionId} />
      </div>

      {/* Assigned user */}
      <div>
        <Label>Assigné à</Label>
        <AssignedUserSelector value={assignedTo} onChange={setAssignedTo} />
      </div>

      {/* Multi-contact management */}
      <MissionContacts missionId={missionId} suggestions={contactSuggestions} />

      {/* Dates */}
      <div className="grid grid-cols-2 gap-3">
        <div>
          <Label>Date de début</Label>
          <Input
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
          />
        </div>
        <div>
          <Label className="flex items-center gap-1.5">
            Date de fin
            {endDateLocked && (
              <TooltipProvider delayDuration={150}>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Lock className="h-3 w-3 text-muted-foreground cursor-help" aria-label="Verrouillé" />
                  </TooltipTrigger>
                  <TooltipContent side="top" className="max-w-xs">
                    Ajoutez d'abord une facture (numéro ou URL) sur une activité dans l'onglet Activités pour pouvoir clôturer la mission.
                  </TooltipContent>
                </Tooltip>
              </TooltipProvider>
            )}
          </Label>
          <Input
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            disabled={endDateLocked}
            title={endDateLocked ? "Ajoutez une facture sur une activité avant de définir la date de fin" : undefined}
          />
        </div>
      </div>

      {/* Financials */}
      {!hideBilling && (
      <div className="p-4 bg-muted/50 rounded-lg space-y-3">
        <h4 className="font-medium text-sm">Facturation (HT)</h4>
        <div className="grid grid-cols-3 gap-3">
          <div>
            <Label className="text-xs">TJM (€)</Label>
            <Input
              type="number"
              min="0"
              step="0.01"
              value={isDemoMode && dailyRate ? "••••" : dailyRate}
              onChange={(e) => setDailyRate(e.target.value)}
              placeholder="500"
              readOnly={isDemoMode}
            />
          </div>
          <div>
            <Label className="text-xs">Nombre de jours</Label>
            <Input
              type="number"
              min="0"
              value={totalDays}
              onChange={(e) => setTotalDays(e.target.value)}
              placeholder="10"
            />
          </div>
          <div>
            <Label className="text-xs">Budget initial (€)</Label>
            <Input
              type="number"
              min="0"
              step="0.01"
              value={isDemoMode && initialAmount ? "••••" : initialAmount}
              onChange={(e) => setInitialAmount(e.target.value)}
              placeholder="5000"
              readOnly={isDemoMode}
            />
          </div>
        </div>
        {calculatedTotal && (
          <div className="text-right">
            <span className="text-sm text-muted-foreground">Total estimé: </span>
            <span className="font-semibold text-primary">{isDemoMode ? maskAmount(calculatedTotal) : `${calculatedTotal} €`}</span>
          </div>
        )}
      </div>
      )}

      {/* Color */}
      <div>
        <Label>Couleur</Label>
        <div className="flex gap-2 mt-2">
          {colorOptions.map((c) => (
            <button
              key={c}
              className={`w-6 h-6 rounded-full border-2 transition-all ${
                color === c ? "border-primary scale-110" : "border-transparent"
              }`}
              style={{ backgroundColor: c }}
              onClick={() => setColor(c)}
            />
          ))}
        </div>
      </div>

      {/* Tags */}
      <div>
        <Label>Tags</Label>
        <TagsInput value={tags} onChange={setTags} variant="pill" className="mt-2" />
      </div>

      {/* Delete */}
      <div className="pt-4 border-t">
        <Button
          variant="destructive"
          onClick={onDelete}
          disabled={deletePending}
          className="w-full"
        >
          {deletePending ? (
            <Spinner className="mr-2" />
          ) : (
            <Trash2 className="h-4 w-4 mr-2" />
          )}
          Supprimer cette mission
        </Button>
      </div>
    </>
  );
};

export default MissionSettingsTab;
