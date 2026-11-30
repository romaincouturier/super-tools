import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { CheckCircle2 } from "lucide-react";
import SupertiltLogo from "@/components/SupertiltLogo";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Spinner } from "@/components/ui/spinner";
import { delegateOnboarding, type DelegateOnboarding } from "@/services/authorOnboarding";
import { SignStep } from "./ProposerMonJeu";

const eur = (v: unknown) => (v === null || v === undefined || v === "" ? "" : `${v} € HT`);

export default function SignerContratDistribution() {
  const { token = "" } = useParams();
  const [data, setData] = useState<DelegateOnboarding | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [signedUrl, setSignedUrl] = useState<string | null | undefined>(undefined);

  useEffect(() => { delegateOnboarding.get(token).then(setData).catch((e) => setError((e as Error).message)); }, [token]);

  if (error) return <div className="min-h-screen flex items-center justify-center p-6"><Card className="max-w-md"><CardContent className="p-6 text-center">{error}</CardContent></Card></div>;
  if (!data) return <div className="min-h-screen flex items-center justify-center"><Spinner size="md" /></div>;

  const f = data.form;
  const rows: [string, unknown][] = [
    ["Société", f.legal_name],
    ["SIREN", f.siren],
    ["Adresse", [f.postal_address, [f.postal_code, f.city].filter(Boolean).join(" ")].filter(Boolean).join(", ")],
    ["Représentant indiqué", [f.legal_rep_first_name, f.legal_rep_last_name].filter(Boolean).join(" ")],
    ["Jeu", f.game_name],
    ["Commission SuperTilt", data.commission],
    ...(f.sale_enabled !== false ? [["Prix de vente", eur(f.price_ht)] as [string, unknown]] : []),
    ...(f.location_enabled ? [
      ["Location", "30 jours renouvelables"], ["Tarif de location", eur(f.location_price_ht)],
      ["Pénalité de retard par mois", eur(f.location_late_fee_month)], ["Prix de remplacement", eur(f.location_replacement_price)],
    ] as [string, unknown][] : []),
  ];
  const signed = data.status === "signed" || signedUrl !== undefined;
  const downloadUrl = signedUrl ?? data.contract_pdf_url;

  return (
    <div className="min-h-screen bg-muted/30">
      <div className="max-w-3xl mx-auto p-4 sm:p-8 space-y-6">
        <div className="flex items-center gap-3"><SupertiltLogo className="h-10" /><h1 className="text-2xl font-bold">Contrat de distribution {data.contract.reference}</h1></div>
        {signed ? (
          <Card><CardContent className="p-6 space-y-3 text-center">
            <CheckCircle2 className="h-10 w-10 mx-auto text-primary" />
            <p className="font-semibold">Contrat signé, merci !</p>
            <p className="text-sm text-muted-foreground">Une copie vous a été envoyée par email.</p>
            {downloadUrl && <Button variant="outline" asChild><a href={downloadUrl} target="_blank" rel="noopener noreferrer">Télécharger le contrat signé</a></Button>}
          </CardContent></Card>
        ) : <>
          <p className="text-sm text-muted-foreground">{data.delegated_by} vous a désigné(e) pour signer ce contrat en tant que {data.signer.name}{data.signer.role ? `, ${data.signer.role}` : ""}. Les informations ci-dessous ont été saisies par cette personne et ne sont pas modifiables ici ; contactez-la ou SuperTilt pour toute correction.</p>
          <Card><CardHeader><CardTitle className="text-lg">Récapitulatif</CardTitle></CardHeader>
            <CardContent><dl className="grid sm:grid-cols-2 gap-x-6 gap-y-2 text-sm">
              {rows.filter(([, v]) => v !== "" && v !== null && v !== undefined).map(([k, v]) => (
                <div key={k}><dt className="text-muted-foreground">{k}</dt><dd className="font-medium">{String(v)}</dd></div>
              ))}
            </dl></CardContent>
          </Card>
          <SignStep token={token} data={{ contract: data.contract, contract_pdf_url: data.contract_pdf_url, form: data.form }} delegate={{ name: data.signer.name }} onSigned={setSignedUrl} />
        </>}
      </div>
    </div>
  );
}
