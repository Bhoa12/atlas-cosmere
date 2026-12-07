# Claim-to-evidence bundle contract

This validator is a structural publication gate, not an evidence authorizer. The caller must first retrieve source material, verify provenance and rights, and apply the edition-specific spoiler/progress gate.

A bundle binds every answer claim to one or more evidence IDs and binds all evidence to the same progress revision. It rejects missing references, duplicate IDs, orphan evidence, sparse arrays, missing authorization identifiers, and stale revisions. Errors fail closed.

The host must still perform progress freshness validation atomically with publication. A matching revision string here is not a substitute for a trusted progress store or CAS transaction. The validator does not assess semantic entailment, detect spoilers inside a passage, authenticate authorization IDs, or read EPUB content.

All tests use synthetic metadata only. No private EPUB text or narrative summaries belong in this contract.
