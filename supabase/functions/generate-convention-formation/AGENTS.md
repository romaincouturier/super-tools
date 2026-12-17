# Convention dates

- Resolve the displayed dates and missing-date validation together in `convention-dates.ts`: undated e-learning uses permanent access, while other formats still require a schedule, so validation cannot reject a supported PDF label. No dates are written to the session.
- Verify internal credentials or staff training-module rights before reading the body or accessing session data, because the endpoint has no gateway JWT enforcement.

# Payment subrogation

- The convention's subrogation is never a request parameter: `convention-subrogation.ts` reads `payment_subrogation` from the session (intra) or from every grouped enrollment (inter), refuses mixed groups by naming the people, and the generator stores the value used in `convention_subrogation`, because callers hard-coding it produced conventions contradicting signed quotes.
- `preview: true` returns amount and subrogation without generating, so the UI confirms before generating and emailing; changing the setting never regenerates or resends, the UI only flags the convention as outdated via `_shared/payment-subrogation.ts`.
