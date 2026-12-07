# Safe boundary-gate facade

`safeAuthorizeEvidenceByBoundary` wraps the fine-grained evidence gate at an untrusted-input boundary.

- Ordinary decisions preserve the underlying gate result.
- If proxy traps, accessors, or other inspection operations throw, the facade returns `inspection_failed` and an empty authorized list.
- A malformed gate result is rejected as `invalid_gate_result`.
- This is exception containment, not authenticity validation: boundary ordinals still require a verified map for the exact edition, and progress must be revalidated atomically before publication.

The facade does not read EPUB content or emit narrative text. Tests are synthetic.
