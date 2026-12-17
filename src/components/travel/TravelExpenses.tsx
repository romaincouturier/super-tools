import { useRef, useState } from "react";
import { ExternalLink, Paperclip, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { toastError } from "@/lib/toastError";
import { useDemoMode } from "@/contexts/DemoModeContext";
import { maskAmount } from "@/lib/demoMask";
import { receiptUrl, type TripView } from "@/services/travel";
import type { useTravelMutations } from "@/hooks/useTravel";
import { EXPENSE_TYPES, EXPENSE_TYPE_LABELS, type ExpenseType } from "../../../supabase/functions/_shared/travel-rules";

const euro = (n: number) => n.toLocaleString("fr-FR", { style: "currency", currency: "EUR" });
const frDate = (d: string) => `${d.slice(8, 10)}/${d.slice(5, 7)}/${d.slice(0, 4)}`;
const RECEIPT_TYPES = "application/pdf,image/*";

interface Props {
  trip: TripView;
  mutations: ReturnType<typeof useTravelMutations>;
  readOnly?: boolean;
}

/** Frais d'un déplacement : justificatif, à refacturer, refacturé. Aucune facture n'est créée. */
export function TravelExpenses({ trip, mutations, readOnly = false }: Props) {
  const { toast } = useToast();
  const { isDemoMode } = useDemoMode();
  const shown = (n: number) => (isDemoMode ? maskAmount(n) : euro(n));
  const [type, setType] = useState<ExpenseType>("train");
  const [date, setDate] = useState(trip.start_date);
  const [amount, setAmount] = useState("");
  const [rebillable, setRebillable] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const attachRef = useRef<HTMLInputElement>(null);
  const [attachTo, setAttachTo] = useState<string | null>(null);
  const busy = mutations.saveExpense.isPending || mutations.deleteExpense.isPending;

  const run = async (fn: () => Promise<unknown>) => {
    try { await fn(); } catch (err) { toastError(toast, err instanceof Error ? err : "Impossible d'enregistrer le frais."); }
  };

  const add = () => run(async () => {
    const value = Number(amount.replace(",", "."));
    if (!amount.trim() || !Number.isFinite(value) || value < 0) throw new Error("Saisissez un montant valide.");
    await mutations.saveExpense.mutateAsync({ tripId: trip.id, expense: { expense_type: type, expense_date: date, amount: value, rebillable }, file });
    setAmount("");
    setFile(null);
    setRebillable(false);
    if (fileRef.current) fileRef.current.value = "";
  });

  const open = (path: string) => run(async () => { window.open(await receiptUrl(path), "_blank", "noopener"); });

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <h5 className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Frais et justificatifs</h5>
        {trip.expenses.length > 0 && (
          <span className="text-xs text-muted-foreground">
            Total {shown(trip.totals.total)}, dont {shown(trip.totals.rebillable)} à refacturer
          </span>
        )}
      </div>

      {trip.expenses.length > 0 && (
        <ul className="divide-y rounded-md border bg-background text-sm">
          {trip.expenses.map((e) => (
            <li key={e.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-2 py-1.5">
              <span className="w-16 font-medium">{EXPENSE_TYPE_LABELS[e.expense_type]}</span>
              <span className="w-20 text-muted-foreground">{frDate(e.expense_date)}</span>
              <span className="w-20 tabular-nums">{isDemoMode ? maskAmount(e.amount) : euro(Number(e.amount))}</span>
              {e.receipt_path ? (
                <Button type="button" variant="link" size="sm" className="h-6 px-0 text-xs gap-1" onClick={() => open(e.receipt_path!)}>
                  <ExternalLink className="h-3 w-3" /> Justificatif
                </Button>
              ) : (
                <Button type="button" variant="link" size="sm" className="h-6 px-0 text-xs gap-1 text-amber-700" disabled={readOnly || busy}
                  onClick={() => { setAttachTo(e.id); attachRef.current?.click(); }}>
                  <Paperclip className="h-3 w-3" /> Joindre le justificatif
                </Button>
              )}
              <label className="ml-auto flex items-center gap-1.5 text-xs">
                <Checkbox checked={e.rebillable} disabled={readOnly || busy}
                  onCheckedChange={(v) => run(() => mutations.saveExpense.mutateAsync({ tripId: trip.id, expenseId: e.id, expense: { rebillable: v === true, ...(v === true ? {} : { rebilled: false }) } }))} />
                À refacturer
              </label>
              <label className="flex items-center gap-1.5 text-xs">
                <Checkbox checked={e.rebilled} disabled={readOnly || busy || !e.rebillable}
                  onCheckedChange={(v) => run(() => mutations.saveExpense.mutateAsync({ tripId: trip.id, expenseId: e.id, expense: { rebilled: v === true } }))} />
                Refacturé
              </label>
              {!readOnly && (
                <Button type="button" variant="ghost" size="icon" className="h-6 w-6" aria-label={`Supprimer le frais ${EXPENSE_TYPE_LABELS[e.expense_type]}`} disabled={busy}
                  onClick={() => run(() => mutations.deleteExpense.mutateAsync(e.id))}>
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}

      <input ref={attachRef} type="file" accept={RECEIPT_TYPES} className="hidden"
        onChange={(ev) => {
          const picked = ev.target.files?.[0];
          ev.target.value = "";
          if (picked && attachTo) run(() => mutations.saveExpense.mutateAsync({ tripId: trip.id, expenseId: attachTo, expense: {}, file: picked }));
        }} />

      {!readOnly && (
        <div className="flex flex-wrap items-end gap-2">
          <div>
            <Select value={type} onValueChange={(v) => setType(v as ExpenseType)}>
              <SelectTrigger className="h-8 w-28 text-xs" aria-label="Type de frais"><SelectValue /></SelectTrigger>
              <SelectContent>
                {EXPENSE_TYPES.map((t) => <SelectItem key={t} value={t}>{EXPENSE_TYPE_LABELS[t]}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <Input type="date" aria-label="Date du frais" className="h-8 w-36 text-xs" value={date} onChange={(e) => setDate(e.target.value)} />
          <Input inputMode="decimal" aria-label="Montant en euros" placeholder="Montant €" className="h-8 w-24 text-xs" value={amount} onChange={(e) => setAmount(e.target.value)} />
          <Input ref={fileRef} type="file" accept={RECEIPT_TYPES} aria-label="Justificatif (PDF ou photo)" className="h-8 w-48 text-xs" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
          <label className="flex h-8 items-center gap-1.5 text-xs">
            <Checkbox checked={rebillable} onCheckedChange={(v) => setRebillable(v === true)} /> À refacturer
          </label>
          <Button type="button" size="sm" variant="outline" className="h-8 text-xs gap-1" onClick={add} disabled={busy}>
            <Plus className="h-3.5 w-3.5" /> Ajouter le frais
          </Button>
        </div>
      )}
    </div>
  );
}
