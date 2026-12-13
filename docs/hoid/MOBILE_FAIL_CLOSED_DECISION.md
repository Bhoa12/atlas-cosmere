# Hoid mobile fail-closed state

## Decision

The current mobile screen must not generate Cosmere answers until a trusted Hoid
server is deployed and connected. The previous screen accepted a provider API key
inside the app, constructed spoiler policy from client-owned boolean book flags,
and contained hard-coded narrative fallback answers. None of those mechanisms can
prove chapter-level authorization.

This change replaces those paths with an explicit unavailable state.

## Release requirements before re-enabling chat

1. Authenticate the reader on a trusted server; never accept a client-supplied reader ID.
2. Load authoritative progress independently for every requested work, edition and manifest.
3. Resolve chapter boundaries from a verified source manifest.
4. Retrieve only evidence within each authorized range.
5. Bind every answer claim to evidence and run an independent direct/indirect spoiler review.
6. Revalidate progress and publish atomically against the exact progress revisions.
7. Return only a server-confirmed published answer through the provider-neutral mobile gateway.
8. Keep provider credentials exclusively on the server.

## Explicit non-goals

This UI-only change does not implement a backend, authentication, EPUB ingestion,
semantic spoiler detection, persistence or a production answer pipeline. It does
not infer progress from the demo values in the current app context. It does not
include private EPUB text or plot-derived fixtures.

## Re-enablement

Replace the unavailable state only after the authenticated server and its
end-to-end acceptance suite are deployed. Wire the UI to the trusted gateway;
never restore direct provider calls or a local narrative fallback.
