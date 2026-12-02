# Run 494 — Harden claim spoiler gate inputs

## Change
The claim spoiler gate now snapshots own data properties through descriptors rather than ordinary property reads. Accessors are rejected without invocation, symbol properties are rejected, and reflection/array failures are caught at the public boundary and fail closed.

## Security scope
This hardening prevents getters and hostile proxies from changing values between validation and use or throwing out of the gate. It does not establish editorial truth, source availability, edition identity, or trustworthy progress; those remain host responsibilities.

## Tests
Added adversarial tests for an accessor-backed claim ID and a proxy that throws during own-key reflection. Tests have been added but have not been executed in this environment.

## Content policy
No EPUB content or narrative claims were used or added.
