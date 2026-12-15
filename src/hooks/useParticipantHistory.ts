import { useState, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { fetchAllRows } from "@/lib/supabase-helpers";
import { accentTolerantPattern, nameMatchesWords, searchWords } from "@/lib/trainingSearch";

export interface ParticipantTraining {
  training_id: string;
  training_name: string;
  start_date: string | null;
  end_date: string | null;
  first_name: string | null;
  last_name: string | null;
  company: string | null;
  added_at: string;
  needs_survey_status: string;
  needs_survey_sent_at: string | null;
  convention_file_url: string | null;
  signed_convention_url: string | null;
  invoice_file_url: string | null;
}

export interface ParticipantEvaluation {
  training_id: string;
  training_name: string;
  appreciation_generale: number | null;
  commentaire_general: string | null;
  date_soumission: string | null;
  certificate_url: string | null;
}

export interface ParticipantHistory {
  email: string;
  name: string;
  company: string | null;
  trainings: ParticipantTraining[];
  evaluations: ParticipantEvaluation[];
}

export function useParticipantHistory() {
  const [loading, setLoading] = useState(false);
  const [history, setHistory] = useState<ParticipantHistory | null>(null);
  const [error, setError] = useState<string | null>(null);

  const search = useCallback(async (query: string) => {
    const trimmed = query.trim().toLowerCase();
    setError(null);
    if (!trimmed) {
      setHistory(null);
      return;
    }

    setLoading(true);
    try {
      // Search participants by email or name
      const isEmail = trimmed.includes("@");
      const words = searchWords(trimmed);
      // Motif large (une voyelle = un joker) : lu par pages, sinon le plafond de 1000 lignes masque des inscrits
      const { data: candidates, error: searchError } = await fetchAllRows((from, to) => {
        let participantQuery = supabase
          .from("training_participants")
          .select("*, trainings!training_participants_training_id_fkey(id, training_name, start_date, end_date)")
          .order("added_at", { ascending: false })
          .order("id", { ascending: true });

        if (isEmail) {
          participantQuery = participantQuery.ilike("email", `%${trimmed}%`);
        } else {
          // Chaque mot dans le prénom ou le nom ; affiné ci-dessous sans accents
          for (const word of words) {
            const pattern = accentTolerantPattern(word);
            participantQuery = participantQuery.or(`first_name.ilike.${pattern},last_name.ilike.${pattern}`);
          }
        }
        return participantQuery.range(from, to);
      });
      if (searchError) throw searchError;

      const participants = isEmail
        ? candidates || []
        : (candidates || []).filter((p) => nameMatchesWords(p.first_name, p.last_name, words));

      if (participants.length === 0) {
        setHistory(null);
        return;
      }

      // Get the first match's email to aggregate
      const email = participants[0].email;
      const name = [participants[0].first_name, participants[0].last_name].filter(Boolean).join(" ") || email;
      const company = participants[0].company;

      // Get all participations for this email
      const { data: allParticipations, error: participationsError } = await supabase
        .from("training_participants")
        .select("*, trainings!training_participants_training_id_fkey(id, training_name, start_date, end_date)")
        .eq("email", email)
        .order("added_at", { ascending: false });
      if (participationsError) throw participationsError;

      const trainings: ParticipantTraining[] = (allParticipations || []).map((p) => ({
        training_id: (p.trainings as { id: string; training_name: string; start_date: string | null; end_date: string | null } | null)?.id || p.training_id,
        training_name: (p.trainings as { training_name: string } | null)?.training_name || "—",
        start_date: (p.trainings as { start_date: string | null } | null)?.start_date || null,
        end_date: (p.trainings as { end_date: string | null } | null)?.end_date || null,
        first_name: p.first_name,
        last_name: p.last_name,
        company: p.company,
        added_at: p.added_at,
        needs_survey_status: p.needs_survey_status,
        needs_survey_sent_at: p.needs_survey_sent_at,
        convention_file_url: p.convention_file_url ?? null,
        signed_convention_url: p.signed_convention_url ?? null,
        invoice_file_url: p.invoice_file_url,
      }));

      // Fetch evaluations for this email across all trainings
      const trainingIds = trainings.map((t) => t.training_id).filter(Boolean);
      let evaluations: ParticipantEvaluation[] = [];

      if (trainingIds.length > 0) {
        const { data: evalData, error: evalError } = await supabase
          .from("training_evaluations")
          .select("*, trainings(training_name)")
          .eq("email", email)
          .in("training_id", trainingIds);
        if (evalError) throw evalError;

        evaluations = (evalData || []).map((e) => ({
          training_id: e.training_id,
          training_name: (e.trainings as { training_name: string } | null)?.training_name || "—",
          appreciation_generale: e.appreciation_generale,
          commentaire_general: (e as any).commentaire_general,
          date_soumission: e.date_soumission,
          certificate_url: e.certificate_url,
        }));
      }

      setHistory({ email, name, company, trainings, evaluations });
    } catch (error) {
      console.error("Error searching participant:", error);
      setHistory(null);
      setError("La recherche a échoué. Réessaie dans un instant.");
    } finally {
      setLoading(false);
    }
  }, []);

  return { search, loading, history, error };
}
