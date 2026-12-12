# Authorized retrieval in the Conversation Kernel

The kernel treats the retriever as an untrusted candidate producer. Its output is snapshotted, then every evidence record is checked by `authorizeEvidenceBatch` before the generator is invoked.

## Required reading context

Each progress entry binds one work to an exact edition, chapter-manifest revision and completed chapter ordinal. The global progress revision is carried into evaluation and publication.

## Evidence contract

Every evidence record must contain exactly: `evidenceId`, `workId`, `editionId`, `manifestRevision`, `chapter`, `sourceRef`, and `content`. The boundary rejects unknown fields, duplicates, malformed values, edition/manifest mismatches and any chapter after the reader's completed boundary. A mixed batch is rejected as a whole.

## Pipeline invariant

`retrieve -> snapshot -> authorize -> generate -> evaluate -> publish`

The generation adapter receives only the accepted evidence plus a frozen authorization receipt. Retrieval candidates never reach the provider directly. The publisher must still perform an authoritative atomic comparison of the current progress revision; this in-process gate does not provide storage atomicity.

## Limits

This gate enforces structural chapter scope. It does not prove that evidence entails a claim, authenticate source locators, or detect semantic/indirect spoilers. Those remain independent mandatory gates. Tests use synthetic records only; no EPUB text is included.
