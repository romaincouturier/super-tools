# run-qualiopi-audit

- `run-qualiopi-audit` is scheduled as a Lovable-managed HTTP schedule authenticated by `hasManagedCronCredential` (LOVABLE_CRON_SECRET, any header, constant-time), opt-in per function, because inline cron secrets cannot be written without exposing them.
- The schedule stays daily (`40 6 * * *` UTC, weekends included) so `audit_runs` keeps an unbroken control history; the summary email is skipped on Saturday and Sunday (Europe/Paris) inside `shouldSendAuditSummary`, because the owner wants no audit mail at weekends and Monday still compares against the last summary actually sent.
