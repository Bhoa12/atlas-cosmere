# Guarded semantic trust ports

This adapter wraps the three asynchronous dependencies used by the semantic
spoiler gate. A rejected promise, thrown exception, malformed result, or
non-literal evidence-verification result becomes a denial value:

- progress read: `null`
- semantic assessment: `null`
- evidence verification: `false`

The downstream semantic gate already treats these values as non-authorizing.
Adapter exception messages are intentionally discarded so credentials and
internal details cannot enter client-visible errors.

## Security boundary

This is fail-closed error handling, not process isolation. JavaScript code
executed in-process can still consume resources or perform side effects before
throwing. Any third-party or otherwise untrusted assessor must run in a separate
process/container with restricted credentials and resource limits.

## Usage

Wrap the trusted adapters once during server composition, then inject the
returned functions into `createSemanticSpoilerGate`. Never pass mobile-supplied
functions or provider callbacks as trusted ports.

## Test

`node --test src/hoid/safety/guardSemanticPorts.test.cjs`

Tests use synthetic metadata only. No EPUB contents or copyrighted passages
are read, stored, or committed.
