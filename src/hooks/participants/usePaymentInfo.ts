import { useState, useEffect } from "react";
import { fetchCouponCode } from "@/services/participants";
import type { Participant } from "@/hooks/useEditParticipant";

export interface UsePaymentInfoOptions {
  participant: Participant;
  open: boolean;
  formatFormation?: string | null;
}

export interface UsePaymentInfoReturn {
  paymentMode: "online" | "invoice";
  setPaymentMode: React.Dispatch<React.SetStateAction<"online" | "invoice">>;
  paymentSubrogation: boolean;
  setPaymentSubrogation: React.Dispatch<React.SetStateAction<boolean>>;
  soldPriceHt: string;
  setSoldPriceHt: React.Dispatch<React.SetStateAction<string>>;
  couponCode: string | null;
}

export function usePaymentInfo({
  participant,
  open,
  formatFormation,
}: UsePaymentInfoOptions): UsePaymentInfoReturn {
  const [paymentMode, setPaymentMode] = useState<"online" | "invoice">(
    (participant.payment_mode as "online" | "invoice") || "invoice",
  );
  const [paymentSubrogation, setPaymentSubrogation] = useState(participant.payment_subrogation === true);
  const [soldPriceHt, setSoldPriceHt] = useState(
    participant.sold_price_ht != null ? String(participant.sold_price_ht) : "",
  );
  const [couponCode, setCouponCode] = useState<string | null>(null);

  useEffect(() => {
    setPaymentMode(
      (participant.payment_mode as "online" | "invoice") || "invoice",
    );
    setPaymentSubrogation(participant.payment_subrogation === true);
    setSoldPriceHt(
      participant.sold_price_ht != null
        ? String(participant.sold_price_ht)
        : "",
    );
  }, [participant]);

  useEffect(() => {
    if (!open || formatFormation !== "e_learning") return;
    fetchCouponCode(participant.id).then(setCouponCode);
  }, [open, formatFormation, participant.id]);

  return {
    paymentMode,
    setPaymentMode,
    paymentSubrogation,
    setPaymentSubrogation,
    soldPriceHt,
    setSoldPriceHt,
    couponCode,
  };
}
