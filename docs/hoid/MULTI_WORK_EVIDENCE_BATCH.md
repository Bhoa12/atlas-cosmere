# Multi-work evidence batch authorization

## Purpose
This gate composes the existing per-work authorization primitive into one all-or-nothing authorization receipt for a question that explicitly depends on multiple works.

## Contract
- The scope set must come from authenticated, server-owned progress.
- At least two distinct work/edition scopes must be explicitly requested.
- Every requested scope must exist in the scope set.
- Every evidence item must pass `authorizeWorkEvidence` for its own reader, work, edition, manifest and completed-unit frontier.
- Evidence identifiers must be unique.
- Evidence from undeclared scopes is rejected.
- Every requested scope must contribute at least one evidence item; missing work evidence causes abstention rather than silently weakening a cross-work answer.
- The receipt contains immutable copies of evidence identifiers and the progress revision/manifest/frontier for each scope.

## Security boundary
This is structural authorization, not semantic spoiler detection, claim entailment, source authenticity, or transactional publication. A downstream answer pipeline must bind every claim to this exact receipt, evaluate narrative dependencies and spoilers, and atomically revalidate every included work revision at publication.

## Run
```bash
node --test src/hoid/context/multiWorkScope.test.cjs src/hoid/context/multiWorkEvidenceBatch.test.cjs
```

Tests use synthetic identifiers and evidence only. No private EPUB bytes, excerpts, chapter maps, or narrative summaries are included.
