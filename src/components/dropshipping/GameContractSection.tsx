import type React from "react";
import { FileText } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Spinner } from "@/components/ui/spinner";
import { useToast } from "@/hooks/use-toast";
import { toastError } from "@/lib/toastError";
import { Link } from "react-router-dom";
import { useGameAuthorInvitation, useGameContracts, useGamePhotos, useUploadGameContract, openGameContract } from "@/hooks/useDropshipping";

const DATE = (s: string) => new Date(s).toLocaleDateString("fr-FR");

function GamePhotos({ gameId }: { gameId: string }) {
  const { data: photos, isLoading } = useGamePhotos(gameId);
  if (isLoading || !photos?.length) return null;
  return (
    <div className="space-y-2 rounded-md border p-3">
      <Label>Photos du jeu ({photos.length})</Label>
      <ul className="grid grid-cols-3 sm:grid-cols-4 gap-2">
        {photos.map((p, i) => (
          <li key={p.path} className="relative">
            <a href={p.url} target="_blank" rel="noopener noreferrer">
              <img src={p.url} alt={`Photo ${i + 1} du jeu`} loading="lazy" className="aspect-square w-full rounded object-cover" />
            </a>
            {p.isCover && <span className="absolute left-1 top-1 rounded bg-background/90 px-1 text-xs">Couverture</span>}
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function GameContractSection({ gameId }: { gameId: string }) {
  const { data: contracts, isLoading } = useGameContracts(gameId);
  const { mutateAsync: upload, isPending } = useUploadGameContract(gameId);
  const { data: invitationId } = useGameAuthorInvitation(gameId);
  const { toast } = useToast();
  const hasUpload = contracts?.some((c) => c.source === "upload");
  const onFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (file.size > 20 * 1024 * 1024) { toastError(toast, "Fichier trop lourd (20 Mo maximum)"); return; }
    try { await upload(file); toast({ title: "Contrat signé importé" }); }
    catch (err) { toastError(toast, "Import du contrat impossible", { cause: err }); }
  };
  return (<>
    <GamePhotos gameId={gameId} />
    <div className="space-y-2 rounded-md border p-3">
      <Label>Contrat de distribution signé</Label>
      {isLoading ? <Spinner /> : !contracts?.length ? (
        <p className="text-sm text-muted-foreground">Aucun contrat signé pour ce jeu.</p>
      ) : (
        <ul className="space-y-1">
          {contracts.map((c) => (
            <li key={c.path} className="flex items-center justify-between gap-2 text-sm">
              <span>{c.label}{c.signedAt ? ` · ${c.source === "upload" ? "importé" : "signé"} le ${DATE(c.signedAt)}` : ""}</span>
              <Button variant="ghost" size="sm" onClick={() => openGameContract(c.path).catch((err) => toastError(toast, "Ouverture impossible", { cause: err }))}>
                <FileText className="h-3.5 w-3.5 mr-1" />Ouvrir
              </Button>
            </li>
          ))}
        </ul>
      )}
      {invitationId && (
        <Button variant="link" size="sm" className="px-0" asChild>
          <Link to={`/dropshipping/auteurs/${invitationId}`}>Voir la synthèse du formulaire auteur (infos, photos, fichiers)</Link>
        </Button>
      )}
      <Button variant="outline" size="sm" asChild disabled={isPending}>
        <label className="cursor-pointer">
          {isPending ? <Spinner /> : hasUpload ? "Remplacer le contrat importé" : "Importer un contrat signé"}
          <input type="file" accept="application/pdf,.pdf,image/*" className="hidden" onChange={onFile} disabled={isPending} />
        </label>
      </Button>
    </div>
  </>);
}

