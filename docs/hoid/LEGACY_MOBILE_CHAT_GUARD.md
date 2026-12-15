# Hoid legacy mobile chat guard

## Decision
The legacy Expo chat must abstain until an authenticated server gateway is wired
into the screen. The current client implementation cannot safely authorize
Cosmere answers: its reading flags are local state, its demo progress is seeded
in the client context, and its previous provider path exposed a user-supplied
provider key directly from the app.

## Security properties
- No provider API key is collected or sent by the mobile screen.
- Client-side reading flags are not sent as authorization.
- No local canned narrative answers are emitted.
- Until a server gateway is integrated, the screen returns a stable abstention.

## Re-enable criteria
Replace this guard only when the screen uses the authenticated gateway contract:
server-derived reader identity, server-owned per-work progress, verified source
evidence, claim-level spoiler review, progress revalidation, and server-confirmed
atomic publication. Render only a response explicitly marked published.

This is an intentional temporary availability trade-off. It is not a backend,
authentication implementation, EPUB ingestion, or proof of spoiler detection.
