# Evidence authorization by reading progress

The authorizeEvidenceByProgress helper is a provider-neutral, fail-closed policy. It authorizes evidence only when its work has an explicit readable-unit ceiling and its edition-specific unit ordinal is at or below that ceiling.

## Contract

- workUnitCeilings must be derived from confirmed progress and explicit cross-work permissions by a trusted host.
- A missing work ceiling is denial, not an invitation to infer chronology.
- Unit ordinals must come from a verified structural map for the matching edition. Chapter numbers across books are not comparable.
- Malformed and sparse candidate lists are denied entry-by-entry; invalid policy input denies the entire batch.
- This helper does not establish source authenticity, passage-level provenance, factual support, or rights to reproduce text. Those checks remain separate.
- Run this helper before evidence is sent to a generation provider.

## Integration note

Wire the helper into the injected authorizeEvidence and authorizeCrossWorkEvidence ports only after the host has verified the progress snapshot and source edition. Do not construct ceilings from model output or user-supplied arbitrary ordinals.
