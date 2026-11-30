# Hoid IA Run 423 — native Expo SQLite receipt ledger adapter

## Objective

Run 422 defined the provider-neutral append-only receipt ledger and the separate anti-rollback anchor contract. Run 423 supplies a native Expo SQLite implementation for the local ledger store without moving SQLite into the domain layer. A process-wide factory reuses the existing host-owned Hoid database connection.

## Adapter

**ExpoSqliteHoidEvidenceBalanceReceiptLedgerStore** implements the existing **HoidEvidenceBalanceReceiptLedgerStorePort** and receives a host-owned **SQLiteDatabase** instance. It does not open, close, or own the application database.

The adapter creates two tables:

- **hoid_evidence_balance_receipt_ledger_meta**: one singleton row containing schema version, generation, sequence and local head digest.
- **hoid_evidence_balance_receipt_ledger_records**: immutable, ordered serialized receipts.

SQLite triggers reject UPDATE and DELETE against receipt rows. The append operation advances the local head and inserts the receipt inside one **withExclusiveTransactionAsync** transaction. All transactional queries use the transaction object supplied by Expo SQLite.

The adapter uses bound parameters for all record values. Only fixed internal table names and constants are interpolated into the schema statements.

## Read and write semantics

**read()** returns a snapshot-shaped value for the domain validator. Invalid stored JSON becomes a null record entry, causing the existing canonical snapshot validator to reject the ledger rather than silently dropping a record.

**append(expectedHead, serializedRecord)** performs local compare-and-swap against generation, sequence and digest. It rejects non-canonical JSON, unknown top-level record fields, an unexpected next sequence, a previous-digest mismatch, invalid digests and oversized records before opening a transaction.

The metadata head is updated before the row insert inside the same transaction. If insertion fails, Expo SQLite rolls the head update back. Concurrent writers are serialized by the native exclusive transaction; a stale writer receives **conflict**.

## Platform constraints

Expo documents **withExclusiveTransactionAsync()** as a native transaction API and notes that it is not supported on web. The existing Hoid database provider already rejects web and shares one process-wide connection. This adapter is therefore intended for the app's Android/iOS runtime. A web build must use a separate store implementation with an appropriate serialized transaction strategy; this adapter must not silently fall back to a weaker transaction.

The adapter expects the application to provide its existing database connection. The composition factory obtains the same shared connection used by progress, preferences and recovery; it does not open a second database. Database lifecycle, opening, closing, WAL policy and application-level migrations remain owned by the existing database provider.

## Security boundary

SQLite triggers prevent accidental UPDATE/DELETE through ordinary SQL operations, but they are not a security boundary against an attacker who can replace the database file, drop triggers or edit the database schema.

The domain ledger still validates the full SHA-256 chain before accepting a write. The independent monotonic anchor remains mandatory to detect whole-database rollback. This run does not implement a secure-storage anchor: no secure key-value dependency or platform key management policy is currently configured in the project.

The adapter stores only the signed receipt metadata already defined by Run 422. It does not store claim prose, evidence identifiers, reviewer rationales, chapter locators, EPUB/XHTML bodies, provider payloads, reading progress or spoiler state.

The adapter does not authenticate reviewers itself, resolve disputes, approve claims, authorize answers, unlock evidence or promote theories to facts. Those remain outside its authority.

## Tests

Synthetic adapter tests cover schema initialization, immutable triggers, atomic head/record writes, stale compare-and-swap, malformed and oversized input, transaction rollback, concurrent writers, corrupt stored JSON and initialization coalescing.

The fake SQLite executor validates the adapter's contract and transaction orchestration. It is not a substitute for an Android/iOS device smoke test against the native Expo SQLite module.

## Validation

The dedicated workflow runs the new adapter tests plus the Run 422 ledger, Run 421 signature, Run 420 evidence-balance, trust-registry and exact-unit regression suites. It also runs strict TypeScript and git diff --check against the exact Run 422 base.

No private EPUB passage, XHTML, quoted text, summary, locator or Cosmere factual claim is read or committed. Fixtures contain synthetic metadata only.
