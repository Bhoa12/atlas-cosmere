# Claim/evidence work-scope contract

Run this structural check after evidence authorization and claim-to-evidence linkage validation. Every claim and every evidence item must carry a stable, edition-independent `workId`; evidence referenced by a claim must have exactly the same `workId`. Cross-work support is rejected rather than inferred from shared universe, series, publication order, or model knowledge.

This prevents accidental mixing of evidence from separate books. It does **not** establish semantic entailment, chapter/section authorization, edition identity, source provenance, or spoiler safety. Those controls remain mandatory upstream. A cross-work comparison must be modeled as an explicit request with separately authorized work scopes, not by weakening this validator.

Synthetic metadata only; no EPUB text or narrative summaries are included.
