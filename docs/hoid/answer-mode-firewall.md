# Hoid answer-mode firewall

## Purpose

The answer mode is an explicit, server-validated decision. The system must never silently broaden an in-book question into external Cosmere retrieval, nor use chapter evidence to answer a separately requested external-lore question.

## Modes

- `in_book`: exact work, edition, chapter frontier and progress revision; chapter evidence only.
- `cross_work`: a server-owned reading-plan handle and revision; chapter evidence only, with every required work frontier checked.
- `external_cosmere`: external context only; requires an explicit spoiler scope and a downstream spoiler review. Output must be labelled as external context.
- `reading_recommendation`: catalogue and reading-graph metadata only; no narrative evidence.

## Security invariants

1. No implicit/default mode.
2. No fallback between retrieval channels.
3. No client-supplied work list for cross-work plans.
4. External sources never become chapter evidence through this policy.
5. Every mode returns a closed channel allowlist.
6. This module is a request-policy boundary, not authentication, source admission, semantic spoiler detection, or atomic publication. Those remain separate mandatory gates.
7. Inputs are snapshotted from own data descriptors; accessors and unexpected properties fail closed.

## Validation

Run:

```bash
node --test packages/hoid-core/answer-mode-policy.test.mjs
```

The test file uses Node's built-in test runner and has no provider or database dependency.
