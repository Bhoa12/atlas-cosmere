# Version-bound entailment assessment contract

The provider adapter must return one assessment for every requested claim, and no others. Each evidence reference must identify an evidence ID and the exact version supplied to the verifier. Missing claims, duplicate claims, unknown evidence, stale versions, or malformed output fail closed.

This validator checks shape and referential integrity only. It does not prove entailment, authorize sources, or decide spoiler safety. A separately trusted semantic verifier must produce the verdict; the existing progress, source, same-work, and cross-work gates remain upstream. The claim-support gate remains downstream.

The module returns identifiers and versions only. Tests use synthetic fixtures and do not read EPUBs.

Run: `node --test tests/hoid/validateEntailmentAssessment.test.mjs`
