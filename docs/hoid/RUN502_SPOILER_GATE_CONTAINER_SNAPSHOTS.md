# Run 502 — Snapshot all spoiler-gate containers

## Change
The claim spoiler gate now snapshots arrays and records using own data descriptors before iteration. It rejects sparse arrays, accessor elements, extra array properties, symbols, unexpected record fields, exotic prototypes, and reflection failures. This prevents getters on array elements from running during authorization and prevents provider payload fields from being silently accepted.

## Scope
The gate remains a chapter-number compatibility API. It does not replace the canonical edition/manifest coordinate path and does not verify editorial truth, evidence provenance, source availability, or EPUB access. Host integration must continue to supply trusted, edition-scoped inputs and must revalidate freshness before rendering.

## Tests
Synthetic regressions cover accessor-backed array entries, sparse/extended arrays, unexpected claim fields, hostile proxies, and a normal safe authorization. No narrative claims or EPUB text are used.

## Validation
Tests are added but have not been executed in this change. Do not treat this PR as validated until CI completes on its final head.

## Isolation and privacy
Branch `feat/hoid-ia-core-run502`, based on `feat/hoid-ia-core-run501`. No merge or auto-merge. No changes to `main` or other branches. No EPUB passages, extracted text, or protected narrative material added.
