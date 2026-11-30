ALTER TABLE public.distribution_contract_signatures
  ADD COLUMN IF NOT EXISTS delegate_token_hash text,
  ADD COLUMN IF NOT EXISTS delegated_at timestamptz,
  ADD COLUMN IF NOT EXISTS delegated_by_email text,
  ADD COLUMN IF NOT EXISTS delegated_by_name text,
  ADD COLUMN IF NOT EXISTS signer_role text,
  ADD COLUMN IF NOT EXISTS original_recipient_email text,
  ADD COLUMN IF NOT EXISTS original_recipient_name text;
CREATE UNIQUE INDEX IF NOT EXISTS distribution_contract_signatures_delegate_token_idx
  ON public.distribution_contract_signatures (delegate_token_hash) WHERE delegate_token_hash IS NOT NULL;