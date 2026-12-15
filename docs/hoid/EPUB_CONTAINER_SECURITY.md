# EPUB container security policy

This module validates metadata supplied by a ZIP inspection adapter before any entry is
expanded or parsed. It is deliberately not a ZIP decoder and does not claim that an EPUB
has been ingested.

## Enforced limits

- Relative POSIX paths only; no traversal, drive paths, URLs or backslashes.
- No duplicate paths after Unicode NFC normalization and case folding.
- No symlinks or encrypted entries.
- Bounded entry count, expanded size per entry, aggregate expanded size and compression ratio.
- Safe-integer checks for all byte counts and limits.

The ZIP adapter must inspect central-directory metadata first, apply this policy, and only
then stream selected entries into bounded temporary storage. It must independently verify
actual decompressed byte counts while streaming; central-directory values are untrusted.
Do not extract with an API that follows symlinks or writes paths without containment checks.

## Explicit non-goals

This policy does not parse ZIP bytes, validate CRCs, resolve OPF/spine/navigation, establish
book identity, or authorize narrative evidence. A successful result means only that the
provided entry metadata satisfies these limits.

No EPUB content is copied into the repository. Hoid should retain bibliographic metadata,
a deterministic reading manifest, and independently authored summaries with provenance.
