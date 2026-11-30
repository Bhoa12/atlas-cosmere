# Run 424 — secure key-value receipt anchor bridge

## Goal

Add a provider-neutral adapter for the separate anchor required by the append-only
epistemic receipt ledger. The adapter stores only a monotonically increasing
sequence and the SHA-256 digest of the ledger head. It never stores narrative
claims, evidence identifiers, chapter locators, EPUB data, reading progress, or
spoiler state.

## Implementation

- `HoidSecureKeyValueStorePort` is the only storage dependency. A host may
  implement it with Expo SecureStore, native Keychain/Keystore code, or another
  protected key-value service.
- `SerializedSecureKeyValueHoidReceiptLedgerAnchor` implements
  `HoidEvidenceBalanceReceiptLedgerAnchorPort`.
- Values use a strict canonical envelope:
  `{ schemaVersion, generation, sequence, digest }`.
- `generation` must equal `sequence`; sequence starts at one and advances
  exactly one step per compare-and-swap.
- The adapter serializes writers across instances that share the same storage
  port object and key in one JavaScript runtime.
- A successful write is read back and checked before returning `saved`.
- A platform write that rejects after committing is handled by read-back:
  the adapter returns `saved` only if the exact next head is observed.
- Malformed, non-canonical, oversized, or unavailable values fail closed.
  Corruption is returned as an opaque invalid value so the ledger's canonical
  anchor validator rejects it instead of treating it as an empty anchor.
- There is intentionally no delete or reset operation.

## Security boundary and limitations

This adapter is a protected-storage bridge, **not a hardware monotonic counter**.

Generic secure key-value APIs do not guarantee an atomic cross-process
compare-and-swap. The in-memory queue only serializes callers sharing the same
port object and key in one JavaScript runtime. Hosts must therefore:

1. Construct one long-lived storage port object and share it across all Hoid
   anchor instances in the runtime.
2. Keep the key namespaced to the application, repository, environment, and
   schema version.
3. Use platform-protected storage and define backup/restore behavior explicitly.
4. Keep the SQLite ledger and anchor in separate rollback domains.
5. Treat device backup restoration, a compromised runtime, or a second writer
   in another process as outside this adapter's guarantees.

Expo SecureStore may be used as a host implementation of the two-method port,
but this change does not add the Expo SecureStore dependency or claim that its
API supplies a hardware-backed monotonic counter. A production threat model
requiring rollback resistance across device restore or multiple processes needs
a remote witness, a platform-native monotonic service, or another independently
administered checkpoint.

## Failure semantics

| Condition | Result |
| --- | --- |
| Missing key and expected head is null | May write generation 1 |
| Expected head differs from current head | `conflict` |
| Invalid input or malformed stored envelope | `unavailable` / invalid read value |
| Secure storage unavailable | `unavailable` or read rejection |
| Write succeeds and exact read-back matches | `saved` |
| Write reports failure but exact read-back matches | `saved` |
| Read-back is corrupt or cannot be confirmed | `unavailable` |

The ledger coordinator remains responsible for mapping an anchor failure to
`anchor-pending` and reconciling a single authenticated tail record. This
adapter does not approve claims, resolve reviewer disagreements, authorize
answers, modify reading progress, or unlock spoilers.

## Tests

Synthetic tests cover initialization, canonical persistence, stale compare and
swap, two adapter instances sharing one storage object, malformed and oversized
values, post-commit write rejection, failed read-back, invalid keys and
sequences, and storage unavailability. No private Cosmere text or EPUB payload
is used.

## Next integration gate

Before production wiring, the native host must select and configure its secure
storage provider, define per-platform backup exclusions/restoration semantics,
and add Android/iOS device tests. A device-level or remote monotonic witness is
still required if the product promises rollback detection across full device
restore or multiple OS processes.
