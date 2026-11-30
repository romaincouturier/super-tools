# Architecture
- Signature delegation lives on the contract row (own hashed delegate token; recipient_* become the real signer, originals kept); the invitation token cannot sign once delegated and reminders use the delegate token, so the real signer has their own OTP and proof trail.
