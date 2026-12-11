# Convention dates

- Resolve the displayed dates and missing-date validation together in `convention-dates.ts`: undated e-learning uses permanent access, while other formats still require a schedule, so validation cannot reject a supported PDF label. No dates are written to the session.
- Verify internal credentials or staff training-module rights before reading the body or accessing session data, because the endpoint has no gateway JWT enforcement.