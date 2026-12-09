# Progress gate: hostile-input boundary

The progress authorization gate reads only own data properties from plain records and snapshots each required field once. Accessor properties, exotic prototypes, and inspection failures are denied as `invalid_input`; caller-controlled getters are not invoked.

This is input hardening only. The gate still assumes that work identity and chapter ordinals originate from a verified edition manifest. It does not authenticate that manifest, evaluate narrative spoilers, authorize cross-work dependencies, establish factual entailment, or perform atomic publication.

Synthetic regressions cover throwing accessors and proxy traps. Run:

```sh
node --test src/hoid/core/authorizeEvidenceByProgress.test.mjs src/hoid/core/authorizeEvidenceByProgress.hostile.test.mjs
```

Tests are authored but have not been executed in this environment.
