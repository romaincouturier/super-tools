import { useParams, Link } from "react-router-dom";
import { ArrowLeft, Download, FileText, ShieldCheck } from "lucide-react";
import ModuleLayout from "@/components/ModuleLayout";
import PageHeader from "@/components/PageHeader";
import { useDemoMode } from "@/contexts/DemoModeContext";
import { maskEmail, maskName } from "@/lib/demoMask";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Spinner } from "@/components/ui/spinner";
import { useToast } from "@/hooks/use-toast";
import { useAuthorInvitationDetail, useOnboardingAction } from "@/hooks/useAuthorOnboarding";
import { weightWarning, formValueLabel, productSheetMissing } from "../../supabase/functions/_shared/author-onboarding";
import { staffOnboarding } from "@/services/authorOnboarding";
import { AUTHOR_STATUS_LABELS, FORM_SECTIONS } from "@/lib/authorOnboardingLabels";

const KIND_LABEL: Record<string, string> = { logo: "Logo", photo: "Photo", pdf: "PDF" };

export default function AuthorOnboardingDetail() {
  const { id } = useParams();
  const { isDemoMode } = useDemoMode();
  const { data, isLoading, error } = useAuthorInvitationDetail(id);
  const { toast } = useToast();
  const reopenSheet = useOnboardingAction(staffOnboarding.reopenSheet);
  const finalize = useOnboardingAction(staffOnboarding.finalizeSigned);
  const onReopenSheet = async (invitationId: string) => {
    try {
      const r = await reopenSheet.mutateAsync(invitationId);
      toast({ title: "Fiche produit rouverte", description: `Le lien de l'auteur est valable jusqu'au ${new Date(r.expires_at).toLocaleDateString("fr-FR")}. Le contrat ne change pas.` });
    } catch (e) { toast({ title: "Réouverture impossible", description: (e as Error).message, variant: "destructive" }); }
  };
  const onFinalize = async (contractId: string) => {
    if (!confirm("Relancer la finalisation ? Le PDF signé et la preuve seront générés, et la copie signée sera envoyée par email au signataire.")) return;
    try { await finalize.mutateAsync(contractId); toast({ title: "Contrat finalisé", description: "PDF signé, preuve et copie par email sont en place." }); }
    catch (e) { toast({ title: "Finalisation impossible", description: (e as Error).message, variant: "destructive" }); }
  };
  const open = async (path: string | null, download?: string) => {
    const url = await staffOnboarding.fileUrl(path, download);
    if (url) window.open(url, "_blank", "noopener"); else toast({ title: "Fichier introuvable", variant: "destructive" });
  };

  return (
    <ModuleLayout>
      <PageHeader title="Onboarding auteur" />
      <div className="max-w-4xl mx-auto p-4 sm:p-6 space-y-4">
        <Button variant="ghost" size="sm" asChild><Link to="/commandes-jeux?tab=auteurs"><ArrowLeft className="h-4 w-4 mr-1" />Auteurs</Link></Button>
        {isLoading && <Spinner size="md" />}
        {error && <p className="text-destructive">Accès impossible à cette fiche.</p>}
        {data && (() => {
          const { invitation: inv, response, files } = data;
          const form = response?.data ?? {};
          const contracts = (inv.distribution_contract_signatures ?? []).sort((a: any, b: any) => b.created_at.localeCompare(a.created_at));
          const status = inv.game_authors?.onboarding_status ?? "invited";
          const hasSigned = contracts.some((c: any) => c.status === "signed");
          const linkExpired = new Date(inv.expires_at).getTime() < Date.now();
          const weightNote = weightWarning(form.weight_g, form.package_dimensions);
          return <>
            <div className="flex items-center gap-3 flex-wrap">
              <h1 className="text-2xl font-bold">{inv.games?.title}</h1>
              <Badge>{AUTHOR_STATUS_LABELS[status] ?? status}</Badge>
            </div>
            <p className="text-sm text-muted-foreground">{isDemoMode ? maskName(inv.game_authors?.name) : inv.game_authors?.name} · {isDemoMode ? maskEmail(inv.recipient_email) : inv.recipient_email} · commission {Math.round(Number(inv.commission_rate) * 10000) / 100} %</p>

            {hasSigned && (
              <div className="flex items-center justify-between gap-3 flex-wrap border rounded p-3 text-sm">
                <span>Fiche produit : l'auteur peut la mettre à jour (présentation, photos, logistique) avec son lien, {linkExpired ? "expiré depuis le" : "valable jusqu'au"} {new Date(inv.expires_at).toLocaleDateString("fr-FR")}. Le contrat reste inchangé.</span>
                <Button size="sm" variant="outline" disabled={reopenSheet.isPending} onClick={() => onReopenSheet(inv.id)}>{reopenSheet.isPending ? <Spinner /> : "Rouvrir la fiche produit"}</Button>
              </div>
            )}

            <Card><CardHeader><CardTitle className="text-lg">Contrat</CardTitle></CardHeader>
              <CardContent className="space-y-2 text-sm">
                {!contracts.length && <p className="text-muted-foreground">Aucun contrat généré.</p>}
                {contracts.map((c: any) => (
                  <div key={c.id} className="flex items-center justify-between gap-2 flex-wrap border rounded p-2">
                    <span>{c.contrat_reference} · {c.status === "signed" ? `signé le ${new Date(c.signed_at).toLocaleString("fr-FR")}` : c.status === "cancelled" ? "annulé" : "en attente de signature"}{c.delegated_at ? ` · transmis le ${new Date(c.delegated_at).toLocaleDateString("fr-FR")} à ${isDemoMode ? maskName(c.recipient_name) : c.recipient_name} (${c.signer_role ?? ""}, ${isDemoMode ? maskEmail(c.recipient_email) : c.recipient_email})` : ""}</span>
                    <div className="flex gap-1">
                      <Button size="sm" variant="outline" onClick={() => open(c.pdf_url)}><FileText className="h-4 w-4 mr-1" />Original</Button>
                      {c.signed_pdf_url && <Button size="sm" variant="outline" onClick={() => open(c.signed_pdf_url)}><FileText className="h-4 w-4 mr-1" />Signé</Button>}
                      {c.proof_file_url && <Button size="sm" variant="outline" onClick={() => open(c.proof_file_url)}><ShieldCheck className="h-4 w-4 mr-1" />Preuve</Button>}
                    </div>
                    {c.status === "signed" && !c.signed_pdf_url && (
                      <div className="w-full flex items-center justify-between gap-2 flex-wrap border-l-4 border-destructive bg-destructive/10 px-3 py-2">
                        <span>Finalisation interrompue : le PDF signé, la preuve et la copie par email manquent.</span>
                        <Button size="sm" disabled={finalize.isPending} onClick={() => onFinalize(c.id)}>{finalize.isPending ? <Spinner /> : "Relancer la finalisation"}</Button>
                      </div>
                    )}
                  </div>
                ))}
              </CardContent>
            </Card>

            <Card><CardHeader><CardTitle className="text-lg">Médias</CardTitle></CardHeader>
              <CardContent className="space-y-1 text-sm">
                {!files.length && <p className="text-muted-foreground">Aucun fichier.</p>}
                {files.map((f: any) => (
                  <div key={f.id} className="flex items-center justify-between border rounded px-2 py-1">
                    <span><Badge variant="secondary" className="mr-2">{KIND_LABEL[f.kind]}</Badge>{f.original_name}</span>
                    <Button size="icon" variant="ghost" onClick={() => open(f.storage_path, f.original_name || "fichier")}><Download className="h-4 w-4" /></Button>
                  </div>
                ))}
              </CardContent>
            </Card>

            {FORM_SECTIONS.map((s) => (
              <Card key={s.title}><CardHeader><CardTitle className="text-lg">{s.title}</CardTitle></CardHeader>
                <CardContent><dl className="grid sm:grid-cols-[220px_1fr] gap-x-4 gap-y-2 text-sm">
                  {s.fields.map(([k, label]) => {
                    if (s.title === "Location" && k !== "location_enabled" && !form.location_enabled) return null;
                    return [<dt key={`${k}-l`} className="text-muted-foreground">{label}</dt>,
                      <dd key={`${k}-v`} className="whitespace-pre-wrap break-words">{formValueLabel(k, form) || "—"}</dd>];
                  })}
                </dl>
                {s.title === "Fiche produit" && productSheetMissing(form).length > 0 && <p role="status" className="text-sm mt-3 border-l-4 border-warning bg-warning/10 px-3 py-2">À compléter par l'auteur : {productSheetMissing(form).join(", ")}.</p>}
                {s.title === "Logistique" && weightNote && <p role="status" className="text-sm mt-3 border-l-4 border-warning bg-warning/10 px-3 py-2">{weightNote}</p>}
                </CardContent>
              </Card>
            ))}
          </>;
        })()}
      </div>
    </ModuleLayout>
  );
}
