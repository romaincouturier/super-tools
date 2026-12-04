import { useState, useEffect, useMemo, useRef, useCallback } from "react";
import { Plus, Search, X, Building, User, BarChart3, Clock } from "lucide-react";
import { Spinner } from "@/components/ui/spinner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { useCrmBoard, useMoveCard, useCreateColumn, useCrmSettings, useUpdateCard } from "@/hooks/useCrmBoard";
import { useCardColumnEntryDates } from "@/hooks/crm/useCardColumnEntryDates";
import { useAuth } from "@/hooks/useAuth";
import { useDemoMode } from "@/contexts/DemoModeContext";
import { maskText, maskName, maskAmount } from "@/lib/demoMask";
import { CrmCard, CrmColumn as CrmColumnType, LossReason } from "@/types/crm";
import LossReasonDialog from "./LossReasonDialog";
import CrmCardComponent from "./CrmCard";
import CrmColumnHeader from "./CrmColumnHeader";
import CardDetailDrawer from "./CardDetailDrawer";
import AddColumnDialog from "@/components/shared/AddColumnDialog";
import { CreateTrainingDialog } from "./CreateTrainingDialog";
import { useNavigate } from "react-router-dom";
import { isAfter, startOfDay } from "date-fns";
import { computeMeanCycleTime, cardAgeDays } from "@/lib/kanban-metrics";
import { celebrateWin } from "@/lib/celebrateWin";
import { isWonColumnName, isLostColumnName } from "@/lib/crmColumnStatus";
import { crmStatsItem, isCrmStatsCard, STATS_WON_COL_ID, STATS_LOST_COL_ID } from "@/lib/crmStats";
import GenericKanbanBoard from "@/components/shared/kanban/GenericKanbanBoard";
import { isNocrmImported } from "@/services/crmCardsFetch";
import { Switch } from "@/components/ui/switch";
import KanbanStatsDialog from "@/components/shared/kanban/KanbanStatsDialog";
import { useCardMoveHistory } from "@/hooks/crm/useCardMoveHistory";
import KanbanToolbar from "@/components/shared/kanban/KanbanToolbar";
import type { KanbanColumnDef, KanbanCardDef, KanbanDropResult, KanbanStatsItem } from "@/types/kanban";
import { supabase } from "@/integrations/supabase/client";

type CrmKanbanCard = CrmCard & KanbanCardDef;
type CrmKanbanColumn = CrmColumnType & KanbanColumnDef;

interface CrmKanbanBoardProps {
  initialCardId?: string | null;
}

const CrmKanbanBoard = ({ initialCardId }: CrmKanbanBoardProps = {}) => {
  const { user } = useAuth();
  const { isDemoMode } = useDemoMode();
  const navigate = useNavigate();
  const { data: boardData, isLoading, isError, refetch } = useCrmBoard();
  const { data: crmSettings } = useCrmSettings();
  const { data: columnEntryDates } = useCardColumnEntryDates();
  const moveCard = useMoveCard();
  const createColumn = useCreateColumn();
  const updateCard = useUpdateCard();

  const [sortByWaiting, setSortByWaiting] = useState(false);

  const serviceTypeColors = crmSettings?.serviceTypeColors;

  const [selectedCard, setSelectedCard] = useState<CrmCard | null>(null);
  const [showAddColumn, setShowAddColumn] = useState(false);
  const [showStats, setShowStats] = useState(false);
  const [includeNocrmStats, setIncludeNocrmStats] = useState(true);

  // Training creation dialog state
  const [showCreateTrainingDialog, setShowCreateTrainingDialog] = useState(false);
  const [pendingTrainingCard, setPendingTrainingCard] = useState<CrmCard | null>(null);

  // Loss reason dialog state (for drag-to-lost)
  const [showLossReasonDialog, setShowLossReasonDialog] = useState(false);
  const [pendingLossCard, setPendingLossCard] = useState<{ cardId: string; targetColumnId: string; newIndex: number; oldCard: CrmCard } | null>(null);

  // Auto-open card from URL
  const [initialCardOpened, setInitialCardOpened] = useState(false);
  useEffect(() => {
    if (initialCardId && boardData?.cards && !initialCardOpened) {
      const card = boardData.cards.find((c) => c.id === initialCardId);
      if (card) {
        setSelectedCard(card);
        setInitialCardOpened(true);
      }
    }
  }, [initialCardId, boardData?.cards, initialCardOpened]);

  // Keep selectedCard in sync with latest board data (e.g. after tag assignment)
  useEffect(() => {
    if (selectedCard && boardData?.cards) {
      const fresh = boardData.cards.find((c) => c.id === selectedCard.id);
      if (fresh && fresh !== selectedCard) {
        setSelectedCard(fresh);
      }
    }
  }, [boardData?.cards]);

  // Search state
  const [searchQuery, setSearchQuery] = useState("");
  const [showSearchResults, setShowSearchResults] = useState(false);
  const searchRef = useRef<HTMLDivElement>(null);

  // Filter state: all (default board), en_cours, gagne, perdu, a_venir, a_tagguer
  type FilterMode = "all" | "en_cours" | "gagne" | "perdu" | "a_venir" | "a_tagguer" | "nocrm";
  const [filterMode, setFilterMode] = useState<FilterMode>("en_cours");

  // All distinct tag categories present in the workspace
  const allTagCategories = useMemo(() => {
    const cats = new Set<string>();
    for (const t of boardData?.tags || []) {
      if (t.category) cats.add(t.category);
    }
    return cats;
  }, [boardData?.tags]);

  const isFullyTagged = useCallback((card: CrmCard): boolean => {
    if (allTagCategories.size === 0) return true;
    const cardCats = new Set<string>();
    for (const t of card.tags || []) {
      if (t.category) cardCats.add(t.category);
    }
    for (const c of allTagCategories) {
      if (!cardCats.has(c)) return false;
    }
    return true;
  }, [allTagCategories]);

  // Search across all card fields (including hidden/scheduled cards)
  const allCards = boardData?.cards || [];
  const tagUsageCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const card of allCards) {
      for (const tag of card.tags || []) {
        counts[tag.id] = (counts[tag.id] || 0) + 1;
      }
    }
    return counts;
  }, [allCards]);
  const searchResults = useMemo(() => {
    if (!searchQuery.trim() || searchQuery.trim().length < 2) return [];
    const q = searchQuery.toLowerCase().trim();
    return allCards.filter((card) => {
      const fields = [
        card.title,
        card.company,
        card.first_name,
        card.last_name,
        card.email,
        card.phone,
        card.description_html?.replace(/<[^>]*>/g, ""),
        card.next_action_text,
        card.waiting_next_action_text,
        card.raw_input,
        card.linkedin_url,
        card.website_url,
        ...(card.tags?.map((t) => t.name) || []),
      ];
      return fields.some((f) => f && f.toLowerCase().includes(q));
    }).slice(0, 10);
  }, [searchQuery, allCards]);

  // Close search results on click outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
        setShowSearchResults(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleSearchSelect = useCallback((card: CrmCard) => {
    setSelectedCard(card);
    setShowSearchResults(false);
    setSearchQuery("");
  }, []);

  const getColumnName = useCallback((columnId: string) => {
    return boardData?.columns.find((c) => c.id === columnId)?.name || "";
  }, [boardData?.columns]);

  // Filter helpers
  const isScheduledInFuture = (card: CrmCard): boolean => {
    if (!card.waiting_next_action_date) return false;
    const scheduledDate = startOfDay(new Date(card.waiting_next_action_date));
    const today = startOfDay(new Date());
    return isAfter(scheduledDate, today);
  };

  const isHiddenAsFuture = (card: CrmCard): boolean => isScheduledInFuture(card);

  const isWonCard = (card: CrmCard): boolean => {
    return card.sales_status === "WON";
  };

  const isLostCard = (card: CrmCard): boolean => {
    // Les fiches noCRM annulées (CANCELED) sont rangées en Perdu.
    return card.sales_status === "LOST" || card.sales_status === "CANCELED";
  };

  // Build filtered cards for the board
  const kanbanCards: CrmKanbanCard[] = useMemo(() => {
    if (!boardData?.cards) return [];
    let filtered: CrmCard[];
    switch (filterMode) {
      case "gagne":
        filtered = boardData.cards.filter(isWonCard);
        break;
      case "perdu":
        filtered = boardData.cards.filter(isLostCard);
        break;
      case "a_venir":
        filtered = boardData.cards.filter(isScheduledInFuture);
        break;
      case "a_tagguer":
        filtered = boardData.cards.filter((c) => !isFullyTagged(c));
        break;
      case "nocrm":
        filtered = boardData.cards.filter(isNocrmImported);
        break;
      case "en_cours":
        filtered = boardData.cards.filter((c) => !isWonCard(c) && !isLostCard(c) && !isHiddenAsFuture(c));
        break;
      default: // "all" — default board behavior: hide future scheduled
        filtered = boardData.cards.filter((c) => !isHiddenAsFuture(c));
        break;
    }
    const mapped = filtered.map((c) => ({
      ...c,
      columnId: c.column_id,
    }));

    if (!sortByWaiting) return mapped;

    // Entry date = latest card_moved timestamp, fallback to card.created_at.
    const entryDateOf = (c: CrmCard) =>
      columnEntryDates?.get(c.id) || c.created_at;

    // Group by column, sort ascending by entry date (oldest = longest waiting first),
    // then re-assign `position` so the board renders in that order.
    const byCol = new Map<string, CrmKanbanCard[]>();
    for (const c of mapped) {
      const arr = byCol.get(c.columnId) || [];
      arr.push(c);
      byCol.set(c.columnId, arr);
    }
    const result: CrmKanbanCard[] = [];
    for (const arr of byCol.values()) {
      arr.sort((a, b) => entryDateOf(a).localeCompare(entryDateOf(b)));
      arr.forEach((c, i) => result.push({ ...c, position: i }));
    }
    return result;
  }, [boardData?.cards, filterMode, sortByWaiting, columnEntryDates, isFullyTagged]);

  // Build columns for the board
  const kanbanColumns: CrmKanbanColumn[] = useMemo(() => {
    if (!boardData?.columns) return [];
    return boardData.columns.map((col) => ({
      ...col,
    }));
  }, [boardData?.columns]);

  // Stats use sales_status as the source of truth for won/lost (not column names),
  // so won/lost bands appear regardless of which column a card sits in.
  const statsColumns: CrmKanbanColumn[] = useMemo(() => {
    if (!boardData?.columns) return [];
    const realCols = boardData.columns
      .filter((col) => !isWonColumnName(col.name) && !isLostColumnName(col.name))
      .map((col) => ({ ...col }));
    const lastPosition = realCols.length;
    return [
      ...realCols,
      { id: STATS_WON_COL_ID, name: "Gagné", position: lastPosition, is_archived: false, created_at: "", updated_at: "" } as CrmKanbanColumn,
      { id: STATS_LOST_COL_ID, name: "Perdu", position: lastPosition + 1, is_archived: false, created_at: "", updated_at: "" } as CrmKanbanColumn,
    ];
  }, [boardData?.columns]);

  const { data: moveHistory } = useCardMoveHistory(showStats);

  const statsItems: KanbanStatsItem[] = useMemo(() => {
    if (!boardData?.cards) return [];
    const statsColIds = new Set(statsColumns.map((col) => col.id));
    return boardData.cards.filter((c) => isCrmStatsCard(c) && (includeNocrmStats || !isNocrmImported(c))).map((c) => {
      return crmStatsItem(c, (moveHistory?.get(c.id) ?? [])
          .filter((m) => statsColIds.has(m.to))
          .map((m) => ({ ...m, from: m.from && statsColIds.has(m.from) ? m.from : null })));
    });
  }, [boardData?.cards, statsColumns, moveHistory, includeNocrmStats]);

  const wonColumnIds = useMemo(() => [STATS_WON_COL_ID], []);
  const lostColumnIds = useMemo(() => [STATS_LOST_COL_ID], []);
  const doneColumnIds = useMemo(
    () => [...wonColumnIds, ...lostColumnIds],
    [wonColumnIds, lostColumnIds],
  );

  const meanCycleTimeDays = useMemo(
    () => computeMeanCycleTime(statsItems, doneColumnIds),
    [statsItems, doneColumnIds],
  );

  // Handle loss reason dialog confirmation from drag
  const handleDragLossReasonConfirm = async (reason: LossReason, detail: string) => {
    setShowLossReasonDialog(false);
    if (!pendingLossCard || !user?.email) return;

    await updateCard.mutateAsync({
      id: pendingLossCard.cardId,
      updates: {
        column_id: pendingLossCard.targetColumnId,
        position: pendingLossCard.newIndex,
        sales_status: "LOST",
        lost_at: new Date().toISOString(),
        loss_reason: reason,
        loss_reason_detail: detail || null,
        status_operational: "TODAY",
        waiting_next_action_date: null,
        waiting_next_action_text: null,
      },
      actorEmail: user.email,
      oldCard: pendingLossCard.oldCard,
    });
    setPendingLossCard(null);
  };

  const handleDragLossReasonCancel = () => {
    setShowLossReasonDialog(false);
    setPendingLossCard(null);
  };

  // Celebration confetti animation for won deals
  const confettiFrameRef = useRef<number | null>(null);

  const handleCardMove = async (result: KanbanDropResult<CrmKanbanCard>) => {
    const { card, sourceColumnId, targetColumnId, newPosition } = result;
    if (!user?.email) return;

    const targetColumn = boardData?.columns.find((col) => col.id === targetColumnId);
    const sourceColumn = boardData?.columns.find((col) => col.id === sourceColumnId);
    const originalCard = boardData?.cards.find((c) => c.id === card.id);

    // Check if moving to/from a "won" or "lost" column
    const isWonColumn = targetColumn ? isWonColumnName(targetColumn.name) : false;
    const wasInWonColumn = sourceColumn ? isWonColumnName(sourceColumn.name) : false;
    const isLostColumn = targetColumn ? isLostColumnName(targetColumn.name) : false;
    const wasInLostColumn = sourceColumn ? isLostColumnName(sourceColumn.name) : false;

    // Detect transitions
    const movingToWon = isWonColumn && !wasInWonColumn;
    const movingToLost = isLostColumn && !wasInLostColumn;
    const leavingWonColumn = wasInWonColumn && !isWonColumn;
    const leavingLostColumn = wasInLostColumn && !isLostColumn;

    if (movingToLost && originalCard) {
      // Moving to lost column: intercept with loss reason dialog
      setPendingLossCard({
        cardId: card.id,
        targetColumnId,
        newIndex: Math.max(0, newPosition),
        oldCard: originalCard,
      });
      setShowLossReasonDialog(true);
    } else if (movingToWon) {
      // Moving to won column: set sales_status to WON + trigger celebration
      await updateCard.mutateAsync({
        id: card.id,
        updates: {
          column_id: targetColumnId,
          position: Math.max(0, newPosition),
          sales_status: "WON",
          won_at: new Date().toISOString(),
        },
        actorEmail: user.email,
        oldCard: originalCard!,
      });

      // Celebrate with confetti!
      celebrateWin(confettiFrameRef);

      // Check if card is a formation (or no type set) and prompt for training creation
      const cardServiceType = originalCard?.service_type;
      if (cardServiceType === "formation" || !cardServiceType) {
        setPendingTrainingCard(originalCard!);
        setShowCreateTrainingDialog(true);
      }
    } else if (leavingWonColumn || leavingLostColumn) {
      // Leaving won/lost column: reset sales_status to OPEN
      await updateCard.mutateAsync({
        id: card.id,
        updates: {
          column_id: targetColumnId,
          position: Math.max(0, newPosition),
          sales_status: "OPEN",
          won_at: null,
          lost_at: null,
          loss_reason: null,
          loss_reason_detail: null,
        },
        actorEmail: user.email,
        oldCard: originalCard!,
      });
    } else {
      // Regular move (no status change)
      moveCard.mutate({
        cardId: card.id,
        newColumnId: targetColumnId,
        newPosition: Math.max(0, newPosition),
        actorEmail: user.email,
        oldColumnId: sourceColumnId,
      });
    }
  };

  // Build training params from a card
  const buildTrainingParams = (card: CrmCard): URLSearchParams => {
    const params = new URLSearchParams();
    if (card.company) params.set("clientName", card.company);
    if (card.first_name) params.set("sponsorFirstName", card.first_name);
    if (card.last_name) params.set("sponsorLastName", card.last_name);
    if (card.email) params.set("sponsorEmail", card.email);
    if (card.phone) params.set("sponsorPhone", card.phone);
    if (card.title) params.set("trainingName", card.title.replace(/^\([^)]+\)\s*/, ""));
    params.set("fromCrmCardId", card.id);
    if (card.estimated_value && card.estimated_value > 0) {
      params.set("estimatedValue", String(card.estimated_value));
    }
    const addr = [
      card.address,
      [card.postal_code, card.city].filter(Boolean).join(" ").trim() || null,
    ].filter(Boolean).join(", ");
    if (addr) params.set("clientAddress", addr);
    return params;
  };

  const handleConfirmCreateTraining = () => {
    if (pendingTrainingCard) {
      const params = buildTrainingParams(pendingTrainingCard);
      setShowCreateTrainingDialog(false);
      navigate(`/formations/new?${params.toString()}`);
      setPendingTrainingCard(null);
    }
  };

  const handleConfirmAddParticipant = async (
    trainingId: string,
    selectedQuote: { quoteId: string; totalHt: number | null } | null,
  ) => {
    if (!pendingTrainingCard) return;

    const card = pendingTrainingCard;
    let cardAddress: string | null = card.address ?? null;
    let cardZip: string | null = card.postal_code ?? null;
    let cardCity: string | null = card.city ?? null;
    let selectedFormulaId: string | null = null;
    let participantFirstName: string | undefined;
    let participantLastName: string | undefined;
    let participantEmail: string | undefined;

    // Prefer the explicitly selected winning quote; fall back to latest quote for the card.
    const quoteQuery = supabase
      .from("quotes")
      .select("line_items, client_address, client_zip, client_city, total_ht");
    const { data: quoteRow } = selectedQuote
      ? await quoteQuery.eq("id", selectedQuote.quoteId).maybeSingle()
      : await quoteQuery
          .eq("crm_card_id", card.id)
          .order("created_at", { ascending: false })
          .limit(1)
          .maybeSingle();

    if (quoteRow) {
      if (!cardAddress && quoteRow.client_address) cardAddress = quoteRow.client_address;
      if (!cardZip && quoteRow.client_zip) cardZip = quoteRow.client_zip;
      if (!cardCity && quoteRow.client_city) cardCity = quoteRow.client_city;

      const lineItems = (quoteRow.line_items ?? []) as Array<{ participant_name?: string[] }>;
      const firstParticipantRaw = lineItems[0]?.participant_name?.[0];
      if (firstParticipantRaw && typeof firstParticipantRaw === "string") {
        const emailMatch = firstParticipantRaw.match(/[\w.-]+@[\w.-]+\.\w+/);
        if (emailMatch) {
          participantEmail = emailMatch[0].toLowerCase();
          const beforeEmail = firstParticipantRaw.replace(emailMatch[0], "").trim();
          const parts = beforeEmail.split(/\s+/).filter(Boolean);
          if (parts.length >= 1) participantFirstName = parts[0];
          if (parts.length >= 2) participantLastName = parts.slice(1).join(" ");
        }
      }
    }

    // Fallback: micro-devis stores address + formule dans activity_logs.details.form_data
    if (!cardAddress || !cardZip || !cardCity || !selectedFormulaId) {
      const { data: mdLog } = await supabase
        .from("activity_logs")
        .select("details")
        .eq("action_type", "micro_devis_sent")
        .contains("details", { crm_card_id: card.id })
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      const fd = (mdLog?.details as { form_data?: Record<string, unknown> } | null)?.form_data;
      if (fd) {
        if (!cardAddress && typeof fd.adresseClient === "string") cardAddress = fd.adresseClient;
        if (!cardZip && typeof fd.codePostalClient === "string") cardZip = fd.codePostalClient;
        if (!cardCity && typeof fd.villeClient === "string") cardCity = fd.villeClient;
        if (!selectedFormulaId && typeof fd.selectedFormulaId === "string" && fd.selectedFormulaId) {
          selectedFormulaId = fd.selectedFormulaId;
        }
      }
    }

    const params = new URLSearchParams();
    const pFirstName = participantFirstName || card.first_name;
    const pLastName = participantLastName || card.last_name;
    const pEmail = participantEmail || card.email;
    if (pFirstName) params.set("addParticipantFirstName", pFirstName);
    if (pLastName) params.set("addParticipantLastName", pLastName);
    if (pEmail) params.set("addParticipantEmail", pEmail);
    if (card.company) params.set("addParticipantCompany", card.company);
    if (cardAddress) params.set("addParticipantCompanyAddress", cardAddress);
    if (cardZip) params.set("addParticipantCompanyZip", cardZip);
    if (cardCity) params.set("addParticipantCompanyCity", cardCity);
    if (selectedFormulaId) params.set("addParticipantFormulaId", selectedFormulaId);

    // Sold price = the selected winning quote total HT (fallback to card estimated_value).
    const soldPriceHt = selectedQuote?.totalHt ?? quoteRow?.total_ht ?? card.estimated_value ?? null;
    if (soldPriceHt != null && soldPriceHt > 0) {
      params.set("addParticipantSoldPriceHt", String(soldPriceHt));
    }

    if (participantEmail && card.email && participantEmail !== card.email.toLowerCase()) {
      if (card.first_name) params.set("addParticipantSponsorFirstName", card.first_name);
      if (card.last_name) params.set("addParticipantSponsorLastName", card.last_name);
      if (card.email) params.set("addParticipantSponsorEmail", card.email);
      if (card.phone) params.set("addParticipantSponsorPhone", card.phone);
    }

    params.set("fromCrmCardId", card.id);
    setShowCreateTrainingDialog(false);
    navigate(`/formations/${trainingId}?${params.toString()}`);
    setPendingTrainingCard(null);
  };

  const handleAddColumn = async (name: string) => {
    createColumn.mutate({ name });
    setShowAddColumn(false);
  };

  const handleCardClick = useCallback((card: CrmKanbanCard) => {
    setSelectedCard(card);
  }, []);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Spinner size="lg" className="text-primary" />
      </div>
    );
  }

  if (isError) {
    return (
      <div className="flex flex-col items-center justify-center h-64 gap-3">
        <p className="text-sm text-muted-foreground">Erreur de chargement du pipeline</p>
        <Button variant="outline" size="sm" onClick={() => refetch()}>
          Réessayer
        </Button>
      </div>
    );
  }

  const tags = boardData?.tags || [];
  const allColumns = boardData?.columns || [];

  return (
    <div className="flex flex-col gap-3">
      {/* Search bar + filters */}
      <div className="flex items-center gap-3 flex-wrap">
      <div ref={searchRef} className="relative w-full max-w-md">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Rechercher une opportunité..."
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setShowSearchResults(true);
            }}
            onFocus={() => searchQuery.trim().length >= 2 && setShowSearchResults(true)}
            onKeyDown={(e) => {
              if (e.key === "Escape") {
                setSearchQuery("");
                setShowSearchResults(false);
              }
            }}
            className="pl-9 pr-8 h-9"
          />
          {searchQuery && (
            <button
              onClick={() => { setSearchQuery(""); setShowSearchResults(false); }}
              className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        {/* Search results dropdown */}
        {showSearchResults && searchQuery.trim().length >= 2 && (
          <div className="absolute z-50 top-full mt-1 w-full max-w-lg bg-background border border-border rounded-lg shadow-lg overflow-hidden">
            {searchResults.length === 0 ? (
              <div className="p-3 text-sm text-muted-foreground text-center">
                Aucun résultat pour "{searchQuery}"
              </div>
            ) : (
              <div className="max-h-80 overflow-y-auto divide-y divide-border">
                {searchResults.map((card) => {
                  const isWon = card.sales_status === "WON";
                  const isLost = card.sales_status === "LOST";
                  return (
                  <button
                    key={card.id}
                    onClick={() => handleSearchSelect(card)}
                    className="w-full text-left px-3 py-2.5 hover:bg-muted/50 transition-colors flex items-start gap-3"
                  >
                    <div
                      className="w-1 self-stretch rounded-full shrink-0 mt-0.5"
                      style={{
                        backgroundColor: card.service_type === "formation" ? "#3b82f6" : card.service_type === "mission" ? "#8b5cf6" : "#6b7280",
                      }}
                    />
                    <div className={`flex-1 min-w-0 space-y-0.5 ${isLost ? "line-through opacity-60" : ""}`}>
                      <div className="flex items-center gap-2">
                        {card.emoji && <span className="text-sm">{card.emoji}</span>}
                        <span className="text-sm font-medium truncate">{isDemoMode ? maskText(card.title) : card.title}</span>
                        {isWon && (
                          <Badge className="text-[10px] py-0 h-4 px-1.5 bg-green-100 text-green-700 hover:bg-green-100 border-green-200 no-underline">
                            Gagné
                          </Badge>
                        )}
                      </div>
                      <div className="flex items-center gap-3 text-xs text-muted-foreground">
                        {card.company && ( /* demo-safe: masque applique a l'affichage ci-dessous */
                          <span className="flex items-center gap-1">
                            <Building className="h-3 w-3" />
                            {isDemoMode ? maskText(card.company) : card.company}
                          </span>
                        )}
                        {(card.first_name || card.last_name) && ( /* demo-safe: masque applique a l'affichage ci-dessous */
                          <span className="flex items-center gap-1">
                            <User className="h-3 w-3" />
                            {isDemoMode
                              ? [card.first_name, card.last_name].filter(Boolean).map(maskName).join(" ")
                              : [card.first_name, card.last_name].filter(Boolean).join(" ")}
                          </span>
                        )}
                        {(card.estimated_value ?? 0) > 0 && ( /* demo-safe: masque applique a l'affichage ci-dessous */
                          <span className="font-semibold text-green-700">
                            {isDemoMode ? maskAmount(card.estimated_value) : `${(card.estimated_value ?? 0).toLocaleString("fr-FR")} €`}
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs text-muted-foreground bg-muted px-1.5 py-0.5 rounded no-underline">
                          {getColumnName(card.column_id)}
                        </span>
                        {card.tags && card.tags.slice(0, 2).map((tag) => (
                          <Badge
                            key={tag.id}
                            variant="secondary"
                            className="text-xs py-0 h-4 no-underline"
                            style={{ backgroundColor: tag.color + "20", color: tag.color }}
                          >
                            {tag.name}
                          </Badge>
                        ))}
                      </div>
                    </div>
                  </button>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Filter buttons */}
      <div className="flex items-center gap-1 border rounded-lg p-1">
        {([
          { key: "all", label: "Tout" },
          { key: "en_cours", label: "En cours" },
          { key: "gagne", label: "Gagné" },
          { key: "perdu", label: "Perdu" },
          { key: "a_venir", label: "À venir" },
          { key: "a_tagguer", label: "À tagguer" },
          { key: "nocrm", label: "Importé de noCRM" },
        ] as const).map(({ key, label }) => (
          <Button
            key={key}
            variant={filterMode === key ? "default" : "ghost"}
            size="sm"
            className="h-7 text-xs"
            onClick={() => setFilterMode(key)}
          >
            {label}
          </Button>
        ))}
      </div>

      <Button
        variant={sortByWaiting ? "default" : "outline"}
        size="sm"
        className="h-7 text-xs"
        onClick={() => setSortByWaiting((v) => !v)}
        title="Trier par délai d'attente le plus long en haut de chaque colonne"
      >
        <Clock className="h-3.5 w-3.5 mr-1" />
        <span className="hidden sm:inline">Attente longue</span>
      </Button>

      <Button variant="outline" size="sm" className="h-7 text-xs" onClick={() => setShowStats(true)} title="Statistiques du pipeline">
        <BarChart3 className="h-3.5 w-3.5 mr-1" />
        <span className="hidden sm:inline">Statistiques</span>
      </Button>
      <label className="flex items-center gap-1.5 text-xs text-muted-foreground" title="Inclure les fiches importées de noCRM (2020-2026) dans les statistiques">
        <Switch checked={includeNocrmStats} onCheckedChange={setIncludeNocrmStats} className="scale-75" />
        Historique noCRM
      </label>
      </div>

      <GenericKanbanBoard<CrmKanbanCard, CrmKanbanColumn>
        columns={kanbanColumns}
        cards={kanbanCards}
        loading={isLoading}
        config={{ enableKeyboard: true }}
        boardClassName="!h-auto"
        renderCard={(card, isDragging) => {
          const overdue = !isDragging && meanCycleTimeDays > 0
            && card.sales_status !== "WON" && card.sales_status !== "LOST"
            && cardAgeDays(card.created_at) > meanCycleTimeDays;
          return (
            <div
              style={overdue ? { boxShadow: "0 0 0 2px #fbbf24", borderRadius: "8px" } : undefined}
              title={overdue ? `Délai dépassé (${Math.round(cardAgeDays(card.created_at))}j > moy. ${Math.round(meanCycleTimeDays)}j)` : undefined}
            >
              <CrmCardComponent
                card={card}
                isDragging={isDragging}
                serviceTypeColors={serviceTypeColors}
              />
            </div>
          );
        }}
        renderColumnHeader={(col, colCards) => (
          <CrmColumnHeader column={col} cards={colCards} />
        )}
        renderAfterColumns={() => (
          <div className="flex-shrink-0 w-72">
            <Button
              variant="outline"
              className="w-full h-12 border-dashed"
              onClick={() => setShowAddColumn(true)}
            >
              <Plus className="w-4 h-4 mr-2" />
              Ajouter une colonne
            </Button>
          </div>
        )}
        onCardMove={handleCardMove}
        onCardClick={handleCardClick}
      />

      <AddColumnDialog
        open={showAddColumn}
        onOpenChange={setShowAddColumn}
        onAdd={handleAddColumn}
      />

      <CardDetailDrawer
        card={selectedCard}
        open={!!selectedCard}
        onOpenChange={(open) => !open && setSelectedCard(null)}
        allTags={tags}
        allColumns={allColumns}
        tagUsageCounts={tagUsageCounts}
      />

      {/* Create Training Dialog for drag-to-won */}
      <CreateTrainingDialog
        open={showCreateTrainingDialog}
        onOpenChange={(open) => {
          setShowCreateTrainingDialog(open);
          if (!open) setPendingTrainingCard(null);
        }}
        onConfirmCreate={handleConfirmCreateTraining}
        onConfirmAddParticipant={handleConfirmAddParticipant}
        opportunityTitle={pendingTrainingCard?.title || ""}
        isFormation={pendingTrainingCard?.service_type === "formation" || !pendingTrainingCard?.service_type}
        crmCardId={pendingTrainingCard?.id ?? null}
        initialSiren={pendingTrainingCard?.siren ?? null /* demo-safe: siren transmis a la recherche entreprise, non affiche */}
        onSirenResolved={(overrides) =>
          setPendingTrainingCard((prev) => (prev ? { ...prev, ...overrides } : prev))
        }
      />

      {/* Loss Reason Dialog for drag-to-lost */}
      <LossReasonDialog
        open={showLossReasonDialog}
        onConfirm={handleDragLossReasonConfirm}
        onCancel={handleDragLossReasonCancel}
      />

      <KanbanStatsDialog
        open={showStats}
        onOpenChange={setShowStats}
        columns={statsColumns}
        items={statsItems}
        doneColumnIds={doneColumnIds}
        wonColumnIds={wonColumnIds}
        lostColumnIds={lostColumnIds}
        tooltipColumnIds={statsColumns.slice().sort((a, b) => {
          const order = ["entrant", "contacté", "devis envoyé", "gagné", "perdu"];
          const rank = (name: string) => {
            const index = order.indexOf(name.trim().toLocaleLowerCase("fr"));
            return index < 0 ? order.length : index;
          };
          return rank(a.name) - rank(b.name);
        }).map((col) => col.id)}
      />
    </div>
  );
};

export default CrmKanbanBoard;
