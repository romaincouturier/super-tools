import { AlertTriangle } from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { CONVENTION_OUTDATED_MESSAGE, PAYMENT_SUBROGATION_HELP } from "@/lib/paymentSubrogation";

interface PaymentSubrogationFieldProps {
  id: string;
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  disabled?: boolean;
  /** Une convention existe avec une autre modalité que celle cochée. */
  conventionOutdated?: boolean;
}

const PaymentSubrogationField = ({ id, checked, onCheckedChange, disabled, conventionOutdated }: PaymentSubrogationFieldProps) => (
  <div className="space-y-2">
    <div className="flex items-start space-x-2">
      <Checkbox id={id} className="mt-0.5" checked={checked} disabled={disabled}
        onCheckedChange={(value) => onCheckedChange(value === true)} />
      <div className="space-y-0.5">
        <Label htmlFor={id} className="text-sm font-normal cursor-pointer">Subrogation de paiement</Label>
        <p className="text-xs text-muted-foreground">{PAYMENT_SUBROGATION_HELP}</p>
      </div>
    </div>
    {conventionOutdated && (
      <div role="alert" className="flex items-start gap-2 rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-200">
        <AlertTriangle className="h-4 w-4 mt-0.5 shrink-0" />
        <span>{CONVENTION_OUTDATED_MESSAGE}</span>
      </div>
    )}
  </div>
);

export default PaymentSubrogationField;
