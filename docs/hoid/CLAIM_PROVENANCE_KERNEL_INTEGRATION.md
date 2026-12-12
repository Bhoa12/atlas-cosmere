# Claim provenance in the Conversation Kernel

The generation adapter must return both a user-facing draft answer and structured claims. Each claim is validated against the exact evidence batch and authorization receipt produced by the chapter boundary.

The kernel performs this structural validation before calling the evaluator. Invalid or untraceable claims fail closed: the evaluator and publisher are not invoked. The evaluator receives the normalized claims, authorized evidence, receipt, and reading context. The publisher receives the same normalized claims only after the evaluator approves.

This is a provenance gate, not semantic entailment. It does not prove that cited evidence logically supports a claim, classify indirect spoilers, authenticate a reviewer, or provide transactional progress revalidation. Those remain mandatory responsibilities of the evaluator/review adapter and authoritative publisher.

Tests use synthetic records only. Private EPUB bytes, excerpts, and narrative summaries are not stored here.
