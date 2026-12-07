# Publication-time progress freshness guard

`validatePublicationFreshness` is a provider-neutral final check immediately before a response is released.

The host must read an authoritative progress revision when evidence is authorized and read it again immediately before publication. If the opaque revision token differs, discard the generated answer and restart authorization/retrieval; never publish against stale progress.

- Missing or empty revision tokens fail closed.
- Empty, malformed, or sparse evidence arrays fail closed; at least one authorized evidence item is required.
- Inspection exceptions fail closed.
- This helper does not itself read a progress store, generate answers, publish content, authenticate revision tokens, or establish factual support. The host must make the revision read/compare atomic with its publication boundary (or use an equivalent transactional/CAS mechanism).
- Synthetic tests contain no private EPUB content.
