# Analytics investigation

The private `#investigation` page accepts a LANIS account (`school_id:username`), opaque PostHog account reference (`la_…`), diagnostic reference (`ld_…`) or request UUID. Deploy the analytics backend endpoints first (lanis_api PR #79).

Account investigation shows diagnostic metadata and up to 100 recent technical requests. Raw diagnostic details are decrypted only after selecting “Details entschlüsseln”; every server-side lookup/decryption is audited. Details are held in component memory, can be hidden, are not saved to browser storage and clear on navigation/logout. API results are no-store. Aborted/superseded investigations cannot replace a newer result.

The health card shows observed five-minute counts and conservative server-error/diagnostic-burst warnings, plus coverage wording. It is refreshed explicitly; this is not automatic notification delivery. Missing data must not be interpreted as healthy service or zero usage. Only consenting authenticated traffic appears, retention is limited, and HTTP success does not prove business success.

Feedback displays explicitly attached release/safe-route/request references. Use those request UUIDs in investigation. Feedback prose is not sent to PostHog.

Validation: production build; isolated Chromium desktop/mobile checks with mocked backend fixtures, account lookup without automatic decryption, explicit decryption, no uncaught errors/overflow. Screenshots use fictitious account data.
