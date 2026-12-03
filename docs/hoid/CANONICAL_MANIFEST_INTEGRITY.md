# Canonical manifest integrity

`validateCanonicalManifest` is a provider-neutral structural guard for reading-order manifests.

It rejects missing/blank work and revision identifiers, empty section lists, non-string/blank section IDs, and duplicate section IDs. It returns a frozen copy so later mutation of the caller's array cannot change the validated order.

## Security boundary

This check is necessary but not sufficient for spoiler safety. It does not authenticate the manifest, establish that it matches a particular EPUB edition, prove source retrieval, or authorize claims. The trusted host must authenticate the manifest revision and bind progress/evidence to that exact revision before invoking the progress policy.

## Validation

Synthetic unit cases cover valid ordered input, duplicate coordinates, malformed/empty input, and defensive copying. The repository currently has no configured test runner in its package scripts; these tests use Vitest conventions and are not claimed to have run.
