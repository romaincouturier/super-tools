import { useEffect, useState } from "react";
import DOMPurify from "dompurify";
import { Mail } from "lucide-react";
import type { AuditSendEvidence } from "@/lib/auditChecks";
import { fetchAuditSendEvidence, type AuditLoggedEmail } from "@/services/auditSendEvidence";
import { useDemoMode } from "@/contexts/DemoModeContext";
import { demoBlur, maskText } from "@/lib/demoMask";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Spinner } from "@/components/ui/spinner";

const dateTime = (value: string) => new Intl.DateTimeFormat("fr-FR", {
  timeZone: "Europe/Paris",
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
}).format(new Date(value));

export function AuditSendEvidenceList({ items }: { items: AuditSendEvidence[] }) {
  const { isDemoMode } = useDemoMode();
  const [selected, setSelected] = useState<AuditSendEvidence | null>(null);
  const [emails, setEmails] = useState<AuditLoggedEmail[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!selected) return;
    let cancelled = false;
    setLoading(true);
    setError(null);
    fetchAuditSendEvidence(selected.emailIds)
      .then((rows) => { if (!cancelled) setEmails(rows); })
      .catch(() => { if (!cancelled) setError("Impossible de charger les preuves d’envoi."); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [selected]);

  if (items.length === 0) return null;

  return (
    <>
      <div className="mt-2 space-y-2 rounded-md border border-primary/20 bg-primary/5 p-3">
        {items.map((item) => (
          <div key={item.trainingId} className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div className="text-xs">
              <p className="font-medium">{isDemoMode ? maskText(item.trainingName) : item.trainingName}</p>
              <p className="text-muted-foreground">
                envoyé le {dateTime(item.sentAt)}, sans réponse
                {item.reminderCount > 0 ? ` · ${item.reminderCount} relance${item.reminderCount > 1 ? "s" : ""}` : ""}
              </p>
            </div>
            <Button type="button" variant="outline" size="sm" className="shrink-0" onClick={() => setSelected(item)}>
              <Mail className="mr-2 h-3.5 w-3.5" />
              Consulter {item.emailIds.length > 1 ? `les ${item.emailIds.length} envois` : "l’envoi"}
            </Button>
          </div>
        ))}
      </div>

      <Dialog open={selected !== null} onOpenChange={(open) => { if (!open) setSelected(null); }}>
        <DialogContent className="w-full max-w-3xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Preuves d’envoi{selected ? ` — ${isDemoMode ? maskText(selected.trainingName) : selected.trainingName}` : ""}</DialogTitle>
            <DialogDescription>
              Envois et relances effectivement journalisés, sans réponse des participants.
            </DialogDescription>
          </DialogHeader>
          {loading && <Spinner className="mx-auto h-6 w-6" />}
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          {!loading && !error && emails.length === 0 && (
            <p className="text-sm text-muted-foreground">Aucun contenu retrouvé pour ces envois.</p>
          )}
          <div className="space-y-3">
            {emails.map((email) => (
              <article key={email.id} className="rounded-md border p-4 space-y-3">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-sm font-medium">{email.subject}</h3>
                    {email.email_type?.includes("reminder") && <Badge variant="secondary">Relance</Badge>}
                  </div>
                  <p className="text-xs text-muted-foreground">envoyé le {dateTime(email.sent_at)}</p>
                </div>
                <div
                  className="prose prose-sm max-w-none border-t pt-3 text-sm [&_img]:max-w-full"
                  style={demoBlur(isDemoMode)}
                  dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(email.html_content || "", { ADD_ATTR: ["target"] }) }}
                />
              </article>
            ))}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
