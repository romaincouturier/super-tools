import { supabase } from "@/integrations/supabase/client";

export interface AuditLoggedEmail {
  id: string;
  subject: string;
  html_content: string;
  email_type: string | null;
  sent_at: string;
}

export async function fetchAuditSendEvidence(emailIds: string[]): Promise<AuditLoggedEmail[]> {
  if (emailIds.length === 0) return [];
  const { data, error } = await supabase
    .from("sent_emails_log")
    .select("id, subject, html_content, email_type, sent_at")
    .in("id", emailIds)
    .order("sent_at", { ascending: true });
  if (error) throw error;
  return data ?? [];
}
