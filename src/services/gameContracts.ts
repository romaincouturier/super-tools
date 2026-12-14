import { supabase } from "@/integrations/supabase/client";

const BUCKET = "author-onboarding";

export interface GameContract {
  source: "workflow" | "upload";
  label: string;
  path: string;
  signedAt: string | null;
}

export const gameContracts = {
  async list(gameId: string): Promise<GameContract[]> {
    const sb = supabase as any;
    const [sigs, game] = await Promise.all([
      sb.from("distribution_contract_signatures").select("contrat_reference, signed_pdf_url, pdf_url, signed_at")
        .eq("game_id", gameId).eq("status", "signed").order("signed_at", { ascending: false }),
      sb.from("games").select("signed_contract_path, signed_contract_uploaded_at").eq("id", gameId).single(),
    ]);
    if (sigs.error) throw sigs.error;
    if (game.error) throw game.error;
    const out: GameContract[] = (sigs.data ?? []).map((c: any) => ({
      source: "workflow", label: c.contrat_reference, path: c.signed_pdf_url ?? c.pdf_url, signedAt: c.signed_at,
    }));
    if (game.data?.signed_contract_path) {
      out.push({ source: "upload", label: "Contrat importé", path: game.data.signed_contract_path, signedAt: game.data.signed_contract_uploaded_at });
    }
    return out;
  },
  /** Photos du jeu reprises du formulaire auteur, avec un lien temporaire d'affichage. */
  async photos(gameId: string): Promise<{ path: string; url: string; isCover: boolean }[]> {
    const { data: game, error } = await (supabase as any).from("games").select("photo_paths, cover_url").eq("id", gameId).single();
    if (error) throw error;
    const paths: string[] = game?.photo_paths ?? [];
    if (!paths.length) return [];
    const { data: signed, error: signErr } = await supabase.storage.from(BUCKET).createSignedUrls(paths, 3600);
    if (signErr) throw signErr;
    return (signed ?? []).flatMap((s) => s.signedUrl && s.path ? [{ path: s.path, url: s.signedUrl, isCover: s.path === game.cover_url }] : []);
  },
  async authorInvitationId(gameId: string): Promise<string | null> {
    const { data, error } = await (supabase as any).from("author_onboarding_invitations").select("id").eq("game_id", gameId).order("created_at", { ascending: false }).limit(1);
    if (error) throw error;
    return data?.[0]?.id ?? null;
  },
  async importSigned(gameId: string, file: File) {
    const fd = new FormData();
    fd.append("action", "upload_game_contract");
    fd.append("game_id", gameId);
    fd.append("file", file);
    const { error } = await supabase.functions.invoke("author-onboarding", { body: fd });
    if (error) throw error;
  },
  async url(path: string) {
    const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(path, 3600);
    if (error) throw error;
    return data.signedUrl;
  },
};
