import { useState, useEffect } from "react";
import { Plus, AlertTriangle } from "lucide-react";
import { Spinner } from "@/components/ui/spinner";
import type { FormationFormula } from "@/types/training";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Checkbox } from "@/components/ui/checkbox";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Check, ChevronsUpDown } from "lucide-react";
import { cn } from "@/lib/utils";
import { useToast } from "@/hooks/use-toast";
import { useAddParticipant } from "@/hooks/useAddParticipant";
import PaymentSubrogationField from "./PaymentSubrogationField";
import { getEmailMode } from "@/lib/emailScheduling";
import { fetchExistingFinanceurs } from "@/services/participants";
import { SourceFinancementSelector } from "./FormationFormFields";
import { useDemoMode } from "@/contexts/DemoModeContext";
import { demoBlur, maskText } from "@/lib/demoMask";

interface AddParticipantDialogProps {
  trainingId: string;
  trainingStartDate?: string;
  trainingEndDate?: string | null;
  clientName?: string;
  formatFormation?: string | null;
  isInterEntreprise?: boolean;
  isFreeTraining?: boolean;
  availableFormulas?: FormationFormula[];
  trainingFormulaId?: string | null;
  onParticipantAdded: () => void;
  onScheduledEmailsRefresh?: () => void;
  initialFirstName?: string;
  initialLastName?: string;
  initialEmail?: string;
  initialCompany?: string;
  initialCompanyAddress?: string;
  initialCompanyZip?: string;
  initialCompanyCity?: string;
  initialSponsorFirstName?: string;
  initialSponsorLastName?: string;
  initialSponsorEmail?: string;
  initialSponsorPhone?: string;
  initialSoldPriceHt?: string;
  initialFormulaId?: string;
  initialPaymentMode?: "online" | "invoice";
  initialPaymentSubrogation?: boolean;
  initialFinanceurSameAsSponsor?: boolean;
  initialFinanceurName?: string;
  initialFinanceurUrl?: string;
  initialTypeStagiaireBpf?: string;
  initialSourceFinancementBpf?: string;
  externalOpen?: boolean;
  onExternalOpenChange?: (open: boolean) => void;
  trigger?: React.ReactNode;
  title?: string;
  description?: string;
}

const AddParticipantDialog = ({ trainingId, trainingStartDate, trainingEndDate, clientName, formatFormation, isInterEntreprise: isInterEntrepriseProp, isFreeTraining = false, availableFormulas = [], trainingFormulaId, onParticipantAdded, onScheduledEmailsRefresh, initialFirstName, initialLastName, initialEmail, initialCompany, initialCompanyAddress, initialCompanyZip, initialCompanyCity, initialSponsorFirstName, initialSponsorLastName, initialSponsorEmail, initialSponsorPhone, initialSoldPriceHt, initialFormulaId, initialPaymentMode, initialPaymentSubrogation, initialFinanceurSameAsSponsor, initialFinanceurName, initialFinanceurUrl, initialTypeStagiaireBpf, initialSourceFinancementBpf, externalOpen, onExternalOpenChange, trigger, title, description }: AddParticipantDialogProps) => {
  const [internalOpen, setInternalOpen] = useState(false);
  const open = externalOpen !== undefined ? externalOpen : internalOpen;
  const { isDemoMode } = useDemoMode();
  const blur = demoBlur(isDemoMode);
  const setOpen = (v: boolean) => {
    if (onExternalOpenChange) onExternalOpenChange(v);
    setInternalOpen(v);
  };
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [soldPriceHt, setSoldPriceHt] = useState("");
  const [email, setEmail] = useState("");
  const [company, setCompany] = useState("");
  const [companyAddress, setCompanyAddress] = useState("");
  const [companyZip, setCompanyZip] = useState("");
  const [companyCity, setCompanyCity] = useState("");
  const [typeStagiaireBpf, setTypeStagiaireBpf] = useState("");
  const [sourceFinancementBpf, setSourceFinancementBpf] = useState("");
  const [sponsorSameAsParticipant, setSponsorSameAsParticipant] = useState(false);
  const [sponsorFirstName, setSponsorFirstName] = useState("");
  const [sponsorLastName, setSponsorLastName] = useState("");
  const [sponsorEmail, setSponsorEmail] = useState("");
  const [sponsorPhone, setSponsorPhone] = useState("");
  const [financeurSameAsSponsor, setFinanceurSameAsSponsor] = useState(true);
  const [financeurName, setFinanceurName] = useState("");
  const [financeurUrl, setFinanceurUrl] = useState("");
  const [paymentMode, setPaymentMode] = useState<"online" | "invoice">("invoice");
  const [paymentSubrogation, setPaymentSubrogation] = useState(false);
  // WooCommerce coupon generation removed (feature decommissioned)
  const [formulaId, setFormulaId] = useState<string>(trainingFormulaId || (availableFormulas.length === 1 ? availableFormulas[0].id : ""));
  const selectedFormula = availableFormulas.find(f => f.id === formulaId);
  const formula = selectedFormula?.name || "";
  const [financeurPopoverOpen, setFinanceurPopoverOpen] = useState(false);
  const [existingFinanceurs, setExistingFinanceurs] = useState<string[]>([]);
  const [isManualMode, setIsManualMode] = useState(false);
  const { toast } = useToast();

  const isInterEntreprise = isInterEntrepriseProp ?? (formatFormation === "inter-entreprises" || formatFormation === "e_learning");

  const resetForm = () => {
    setFirstName("");
    setLastName("");
    setEmail("");
    setCompany("");
    setCompanyAddress("");
    setCompanyZip("");
    setCompanyCity("");
    setTypeStagiaireBpf("");
    setSourceFinancementBpf("");
    setSoldPriceHt("");
    setSponsorSameAsParticipant(false);
    setSponsorFirstName("");
    setSponsorLastName("");
    setSponsorEmail("");
    setSponsorPhone("");
    setFinanceurSameAsSponsor(true);
    setFinanceurName("");
    setFinanceurUrl("");
    setPaymentMode("invoice");
    setPaymentSubrogation(false);
    setFormulaId(trainingFormulaId || (availableFormulas.length === 1 ? availableFormulas[0].id : ""));
  };

  const mutation = useAddParticipant({
    trainingId,
    trainingStartDate,
    trainingEndDate,
    formatFormation,
    isInterEntreprise,
    onSuccess: () => {
      resetForm();
      setOpen(false);
      onParticipantAdded();
    },
    onScheduledEmailsRefresh,
  });

  // Populate initial values when dialog opens with prefill data
  useEffect(() => {
    if (open) {
      if (initialFirstName) setFirstName(initialFirstName);
      if (initialLastName) setLastName(initialLastName);
      if (initialEmail) setEmail(initialEmail);
      if (initialCompany) {
        setCompany(initialCompany);
      } else if (!isInterEntreprise && clientName) {
        // For intra trainings, prefill company with the training's client name
        setCompany(clientName);
      }
      if (initialCompanyAddress) setCompanyAddress(initialCompanyAddress);
      if (initialCompanyZip) setCompanyZip(initialCompanyZip);
      if (initialCompanyCity) setCompanyCity(initialCompanyCity);
      if (initialSoldPriceHt) setSoldPriceHt(initialSoldPriceHt);
      if (initialTypeStagiaireBpf) setTypeStagiaireBpf(initialTypeStagiaireBpf);
      if (initialSourceFinancementBpf) setSourceFinancementBpf(initialSourceFinancementBpf);
      if (initialFormulaId) setFormulaId(initialFormulaId);
      if (initialPaymentMode) setPaymentMode(initialPaymentMode);
      if (initialPaymentSubrogation !== undefined) setPaymentSubrogation(initialPaymentSubrogation);
      if (initialFinanceurSameAsSponsor !== undefined) setFinanceurSameAsSponsor(initialFinanceurSameAsSponsor);
      if (initialFinanceurName) setFinanceurName(initialFinanceurName);
      if (initialFinanceurUrl) setFinanceurUrl(initialFinanceurUrl);

      // Prefill sponsor fields if provided (from CRM micro-devis flow)
      if (initialSponsorEmail || initialSponsorFirstName || initialSponsorLastName) {
        const participantEmail = (initialEmail || "").toLowerCase().trim();
        const sponsorEmailNorm = (initialSponsorEmail || "").toLowerCase().trim();
        const same = !!sponsorEmailNorm && sponsorEmailNorm === participantEmail;
        setSponsorSameAsParticipant(same);
        if (!same) {
          if (initialSponsorFirstName) setSponsorFirstName(initialSponsorFirstName);
          if (initialSponsorLastName) setSponsorLastName(initialSponsorLastName);
          if (initialSponsorEmail) setSponsorEmail(initialSponsorEmail);
        }
      }
      if (initialSponsorPhone) setSponsorPhone(initialSponsorPhone);
    }
  }, [open, initialFirstName, initialLastName, initialEmail, initialCompany, initialCompanyAddress, initialCompanyZip, initialCompanyCity, initialSponsorFirstName, initialSponsorLastName, initialSponsorEmail, initialSponsorPhone, initialSoldPriceHt, initialTypeStagiaireBpf, initialSourceFinancementBpf, initialFormulaId, initialPaymentMode, initialPaymentSubrogation, initialFinanceurSameAsSponsor, initialFinanceurName, initialFinanceurUrl, clientName, isInterEntreprise]);

  // Fetch existing funders when dialog opens
  useEffect(() => {
    if (open && isInterEntreprise) {
      fetchExistingFinanceurs().then(setExistingFinanceurs);
    }
  }, [open, isInterEntreprise]);

  useEffect(() => {
    if (trainingStartDate) {
      const { status } = getEmailMode(trainingStartDate);
      setIsManualMode(status === "non_envoye");
    }
  }, [trainingStartDate]);

  // Sync sponsor fields when "same as participant" is checked
  useEffect(() => {
    if (sponsorSameAsParticipant) {
      setSponsorFirstName(firstName);
      setSponsorLastName(lastName);
      setSponsorEmail(email);
    }
  }, [sponsorSameAsParticipant, firstName, lastName, email]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!email.trim()) {
      toast({
        title: "Email requis",
        description: "L'adresse email est obligatoire.",
        variant: "destructive",
      });
      return;
    }

    mutation.mutate({
      firstName,
      lastName,
      email,
      company,
      companyAddress,
      companyZip,
      companyCity,
      formulaId,
      formulaName: formula,
      selectedFormula,
      sponsorFirstName,
      sponsorLastName,
      sponsorEmail,
      sponsorPhone,
      financeurSameAsSponsor,
      financeurName,
      financeurUrl,
      paymentMode,
      paymentSubrogation: paymentMode === "invoice" && paymentSubrogation,
      soldPriceHt: isFreeTraining ? "" : soldPriceHt,
      typeStagiaireBpf: isFreeTraining ? "" : typeStagiaireBpf,
      sourceFinancementBpf: isFreeTraining ? "" : sourceFinancementBpf,
    });
  };

  const saving = mutation.isPending;

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {trigger ?? (
          <Button>
            <Plus className="h-4 w-4 mr-2" />
            Ajouter
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="max-h-[85vh] flex flex-col w-full sm:max-w-3xl">
        <form onSubmit={handleSubmit} className="flex flex-col overflow-hidden">
          <DialogHeader>
            <DialogTitle>{title ?? "Ajouter un participant"}</DialogTitle>
            <DialogDescription>
              {description ?? "Ajoutez un participant à cette formation. Seul l'email est obligatoire."}
            </DialogDescription>
          </DialogHeader>

          {isManualMode && (
            <Alert className="mt-4">
              <AlertTriangle className="h-4 w-4" />
              <AlertDescription>
                La formation est déjà passée ou commence aujourd'hui. Aucun mail ne sera envoyé automatiquement.
              </AlertDescription>
            </Alert>
          )}

          <div className="space-y-4 py-4 overflow-y-auto flex-1 pr-1">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="firstName">Prénom</Label>
                <Input
                  id="firstName"
                  value={firstName}
                  style={blur}
                  onChange={(e) => setFirstName(e.target.value)}
                  placeholder="Jean"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="lastName">Nom</Label>
                <Input
                  id="lastName"
                  value={lastName}
                  style={blur}
                  onChange={(e) => setLastName(e.target.value)}
                  placeholder="Dupont"
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="email">Email *</Label>
              <Input
                id="email"
                type="email"
                value={email}
                style={blur}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="jean.dupont@example.com"
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="company">Société</Label>
              <Input
                id="company"
                value={company}
                style={blur}
                onChange={(e) => setCompany(e.target.value)}
                placeholder="ACME Corp"
              />
            </div>

            {isInterEntreprise && !isFreeTraining && (
              <div className="space-y-2">
                <Label htmlFor="companyAddress">Adresse de la société</Label>
                <Input
                  id="companyAddress"
                  value={companyAddress}
                  style={blur}
                  onChange={(e) => setCompanyAddress(e.target.value)}
                  placeholder="12 rue de la République"
                />
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <Input
                    value={companyZip}
                    style={blur}
                    onChange={(e) => setCompanyZip(e.target.value)}
                    placeholder="Code postal"
                  />
                  <div className="sm:col-span-2">
                    <Input
                      value={companyCity}
                      style={blur}
                      onChange={(e) => setCompanyCity(e.target.value)}
                      placeholder="Ville"
                    />
                  </div>
                </div>
              </div>
            )}

            {/* Formula selector (shown when catalog has 2+ formulas, hidden for permanent formations) */}
            {availableFormulas.length >= 2 && !trainingFormulaId && (
              <div className="space-y-2">
                <Label htmlFor="formula">Formule</Label>
                <Select value={formulaId} onValueChange={setFormulaId}>
                  <SelectTrigger>
                    <SelectValue placeholder="Sélectionner une formule" />
                  </SelectTrigger>
                  <SelectContent>
                    {availableFormulas.map((f) => (
                      <SelectItem key={f.id} value={f.id}>
                        {f.name}
                        {(f.prix != null || f.duree_heures != null) && ( // demo-safe: test de presence
                          <span className="text-muted-foreground">
                            {" — "}
                            {f.prix != null ? `${f.prix}€` : ""}{/* demo-safe: tarif du catalogue SuperTilt */}
                            {f.prix != null && f.duree_heures != null ? " · " : ""}{/* demo-safe: separateur */}
                            {f.duree_heures != null ? `${f.duree_heures}h` : ""}
                          </span>
                        )}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            {/* Sale amount for inter-enterprise trainings */}
            {isInterEntreprise && (
              <div className="space-y-2">
                <Label htmlFor="soldPriceHt">Montant vendu HT (€)</Label>
                <Input
                  id="soldPriceHt"
                  type="number"
                  step="0.01"
                  min="0"
                  value={soldPriceHt}
                  style={blur}
                  onChange={(e) => setSoldPriceHt(e.target.value)}
                  placeholder="1500.00"
                />
              </div>
            )}

            {/* BPF: type de stagiaire + source de financement */}
            {isInterEntreprise && !isFreeTraining && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Type de stagiaire (BPF)</Label>
                  <Select value={typeStagiaireBpf} onValueChange={setTypeStagiaireBpf}>
                    <SelectTrigger>
                      <SelectValue placeholder="Sélectionner le type de stagiaire" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="salarie_prive">Salarié d'employeur privé</SelectItem>
                      <SelectItem value="apprenti">Apprenti</SelectItem>
                      <SelectItem value="demandeur_emploi">Demandeur d'emploi</SelectItem>
                      <SelectItem value="particulier">Particulier à ses propres frais</SelectItem>
                      <SelectItem value="autre">Autre stagiaire</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <SourceFinancementSelector
                  value={sourceFinancementBpf || null}
                  onChange={setSourceFinancementBpf}
                />
              </div>
            )}

            {/* Sponsor/Commanditaire fields for inter-enterprise trainings */}
            {isInterEntreprise && (
              <>
                <div className="pt-4 border-t">
                  <Label className="text-sm font-medium text-muted-foreground">Commanditaire (facturation)</Label>
                </div>
                <div className="flex items-center space-x-2">
                  <Checkbox
                    id="sponsorSameAsParticipant"
                    checked={sponsorSameAsParticipant}
                    onCheckedChange={(checked) => setSponsorSameAsParticipant(checked === true)}
                  />
                  <Label htmlFor="sponsorSameAsParticipant" className="text-sm font-normal cursor-pointer">
                    Le commanditaire est le participant
                  </Label>
                </div>
                {!sponsorSameAsParticipant && (
                  <>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label htmlFor="sponsorFirstName">Prénom</Label>
                        <Input
                          id="sponsorFirstName"
                          value={sponsorFirstName}
                          style={blur}
                          onChange={(e) => setSponsorFirstName(e.target.value)}
                          placeholder="Marie"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="sponsorLastName">Nom</Label>
                        <Input
                          id="sponsorLastName"
                          value={sponsorLastName}
                          style={blur}
                          onChange={(e) => setSponsorLastName(e.target.value)}
                          placeholder="Martin"
                        />
                      </div>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label htmlFor="sponsorEmail">Email du commanditaire</Label>
                        <Input
                          id="sponsorEmail"
                          type="email"
                          value={sponsorEmail}
                          style={blur}
                          onChange={(e) => setSponsorEmail(e.target.value)}
                          placeholder="marie.martin@example.com"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="sponsorPhone">Téléphone</Label>
                        <Input
                          id="sponsorPhone"
                          type="tel"
                          value={sponsorPhone}
                          style={blur}
                          onChange={(e) => setSponsorPhone(e.target.value)}
                          placeholder="06 12 34 56 78"
                        />
                      </div>
                    </div>
                  </>
                )}

                {/* Funder section for inter-enterprise */}
                <div className="pt-4 border-t">
                  <Label className="text-sm font-medium text-muted-foreground">Financeur</Label>
                </div>
                <div className="flex items-center space-x-2">
                  <Checkbox
                    id="financeurSameAsSponsor"
                    checked={financeurSameAsSponsor}
                    onCheckedChange={(checked) => setFinanceurSameAsSponsor(checked === true)}
                  />
                  <Label htmlFor="financeurSameAsSponsor" className="text-sm font-normal cursor-pointer">
                    Le financeur est identique au commanditaire
                  </Label>
                </div>
                {!financeurSameAsSponsor && (
                  <>
                    <div className="space-y-2">
                      <Label htmlFor="financeurName">Nom du financeur</Label>
                      <Popover open={financeurPopoverOpen} onOpenChange={setFinanceurPopoverOpen}>
                        <PopoverTrigger asChild>
                          <Button
                            variant="outline"
                            role="combobox"
                            aria-expanded={financeurPopoverOpen}
                            className="w-full justify-between font-normal"
                          >
                            {(isDemoMode ? maskText(financeurName) : financeurName) || "Sélectionner ou saisir un financeur..."}
                            <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                          </Button>
                        </PopoverTrigger>
                        <PopoverContent className="w-full p-0" align="start">
                          <Command>
                            <CommandInput
                              placeholder="Rechercher ou saisir un financeur..."
                              value={financeurName}
                              onValueChange={setFinanceurName}
                              style={blur}
                            />
                            <CommandList>
                              <CommandEmpty>
                                <div className="p-2 text-sm text-muted-foreground">
                                  Appuyez sur Entrée pour utiliser "{isDemoMode ? maskText(financeurName) : financeurName}"
                                </div>
                              </CommandEmpty>
                              <CommandGroup>
                                {existingFinanceurs.map((f) => (
                                  <CommandItem
                                    key={f}
                                    value={f}
                                    onSelect={(value) => {
                                      setFinanceurName(value);
                                      setFinanceurPopoverOpen(false);
                                    }}
                                  >
                                    <Check
                                      className={cn(
                                        "mr-2 h-4 w-4",
                                        financeurName === f ? "opacity-100" : "opacity-0"
                                      )}
                                    />
                                    {isDemoMode ? maskText(f) : f}
                                  </CommandItem>
                                ))}
                              </CommandGroup>
                            </CommandList>
                          </Command>
                        </PopoverContent>
                      </Popover>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="financeurUrl">URL du financeur</Label>
                      <Input
                        id="financeurUrl"
                        type="url"
                        value={financeurUrl}
                        style={blur}
                        onChange={(e) => setFinanceurUrl(e.target.value)}
                        placeholder="https://..."
                      />
                    </div>
                  </>
                )}

                {/* Payment mode */}
                <div className="pt-4 border-t">
                  <Label className="text-sm font-medium text-muted-foreground">Mode de paiement</Label>
                </div>
                <RadioGroup value={paymentMode} onValueChange={(v) => setPaymentMode(v as "online" | "invoice")} className="flex gap-4">
                  <div className="flex items-center space-x-2">
                    <RadioGroupItem value="online" id="paymentOnline" />
                    <Label htmlFor="paymentOnline" className="font-normal cursor-pointer">Payé en ligne</Label>
                  </div>
                  <div className="flex items-center space-x-2">
                    <RadioGroupItem value="invoice" id="paymentInvoice" />
                    <Label htmlFor="paymentInvoice" className="font-normal cursor-pointer">À facturer</Label>
                  </div>
                </RadioGroup>
                {paymentMode === "invoice" && (
                  <PaymentSubrogationField id="paymentSubrogation" checked={paymentSubrogation} onCheckedChange={setPaymentSubrogation} />
                )}

              </>
            )}
          </div>

          <DialogFooter className="shrink-0 pt-4 border-t">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Annuler
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? (
                <>
                  <Spinner className="mr-2" />
                  Ajout...
                </>
              ) : (
                "Ajouter"
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};

export default AddParticipantDialog;
