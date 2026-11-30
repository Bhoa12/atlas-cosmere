import {
  HOID_EVIDENCE_BALANCE_RECEIPT_GENESIS_DIGEST,
  type HoidEvidenceBalanceReceiptLedgerExpectedHead,
  type HoidEvidenceBalanceReceiptLedgerStorePort,
} from "./epistemicEvidenceBalanceReceiptLedger";
import type {
  HoidSqliteBindValue,
  HoidSqliteDatabasePort,
  HoidSqliteTransactionPort,
} from "./sqliteProgressStore";

export type HoidSqliteEvidenceBalanceReceiptTransactionPort =
  HoidSqliteTransactionPort & Readonly<{
    getAllAsync<T>(source: string, ...params: HoidSqliteBindValue[]): Promise<T[]>;
  }>;

export type HoidSqliteEvidenceBalanceReceiptDatabasePort =
  Omit<HoidSqliteDatabasePort, "withExclusiveTransactionAsync"> & Readonly<{
    getAllAsync<T>(source: string, ...params: HoidSqliteBindValue[]): Promise<T[]>;
    withExclusiveTransactionAsync(
      task: (transaction: HoidSqliteEvidenceBalanceReceiptTransactionPort) => Promise<void>,
    ): Promise<void>;
  }>;

type LedgerMetaRow = Readonly<{
  schema_version: number;
  generation: number;
  head_sequence: number;
  head_digest: string;
}>;

type LedgerRecordRow = Readonly<{
  sequence: number;
  serialized_record: string;
}>;

type ParsedRecord = Readonly<{
  schemaVersion: number;
  sequence: number;
  previousDigest: string;
  recordDigest: string;
}>;

const META_TABLE = "hoid_evidence_balance_receipt_ledger_meta";
const RECORDS_TABLE = "hoid_evidence_balance_receipt_ledger_records";
const MAX_RECORD_LENGTH = 65_536;
const SHA256_PATTERN = /^[a-f0-9]{64}$/u;

const RECORD_KEYS = Object.freeze([
  "assessmentDigest",
  "claimSha256",
  "context",
  "contextFingerprint",
  "evidenceSha256",
  "previousDigest",
  "recordDigest",
  "registryRevision",
  "reviewers",
  "schemaVersion",
  "sequence",
  "trustRegistry",
  "verifiedAt",
]);

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  if (value === null || typeof value !== "object" || Array.isArray(value)) return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

function parseStoredRecord(serialized: string): unknown {
  try {
    const value: unknown = JSON.parse(serialized);
    return isPlainRecord(value) ? value : null;
  } catch {
    return null;
  }
}

function parseAppendRecord(
  serialized: string,
  expected: HoidEvidenceBalanceReceiptLedgerExpectedHead,
): ParsedRecord | null {
  if (serialized.length < 2 || serialized.length > MAX_RECORD_LENGTH) return null;
  const value = parseStoredRecord(serialized);
  if (!isPlainRecord(value)) return null;

  const keys = Object.keys(value).sort();
  if (JSON.stringify(keys) !== JSON.stringify([...RECORD_KEYS].sort())) return null;
  if (
    value.schemaVersion !== 1 ||
    !Number.isSafeInteger(value.sequence) ||
    value.sequence !== expected.sequence + 1 ||
    value.previousDigest !== expected.digest ||
    typeof value.recordDigest !== "string" ||
    !SHA256_PATTERN.test(value.recordDigest) ||
    JSON.stringify(value) !== serialized
  ) return null;

  return Object.freeze({
    schemaVersion: 1,
    sequence: value.sequence as number,
    previousDigest: value.previousDigest as string,
    recordDigest: value.recordDigest,
  });
}

/**
 * Native Expo SQLite implementation of the append-only receipt store.
 *
 * The core ledger remains independent of SQLite. The host passes the
 * SQLiteDatabase instance it owns; this adapter never opens or closes it.
 * withExclusiveTransactionAsync keeps the head compare-and-swap and immutable
 * record insert in one native transaction.
 */
export class ExpoSqliteHoidEvidenceBalanceReceiptLedgerStore
implements HoidEvidenceBalanceReceiptLedgerStorePort {
  private schemaInitialization: Promise<void> | null = null;

  constructor(private readonly database: HoidSqliteEvidenceBalanceReceiptDatabasePort) {}

  private ensureSchema(): Promise<void> {
    if (this.schemaInitialization) return this.schemaInitialization;

    const schemaSql = [
      "CREATE TABLE IF NOT EXISTS " + META_TABLE + " (",
      "  singleton_id INTEGER PRIMARY KEY NOT NULL CHECK (singleton_id = 1),",
      "  schema_version INTEGER NOT NULL CHECK (schema_version = 1),",
      "  generation INTEGER NOT NULL CHECK (generation >= 0),",
      "  head_sequence INTEGER NOT NULL CHECK (head_sequence >= 0),",
      "  head_digest TEXT NOT NULL CHECK (length(head_digest) = 64),",
      "  CHECK (generation = head_sequence)",
      ");",
      "INSERT OR IGNORE INTO " + META_TABLE +
        " (singleton_id, schema_version, generation, head_sequence, head_digest)",
      "VALUES (1, 1, 0, 0, '" + HOID_EVIDENCE_BALANCE_RECEIPT_GENESIS_DIGEST + "');",
      "CREATE TABLE IF NOT EXISTS " + RECORDS_TABLE + " (",
      "  sequence INTEGER PRIMARY KEY NOT NULL CHECK (sequence > 0),",
      "  previous_digest TEXT NOT NULL CHECK (length(previous_digest) = 64),",
      "  record_digest TEXT NOT NULL UNIQUE CHECK (length(record_digest) = 64),",
      "  serialized_record TEXT NOT NULL CHECK (length(serialized_record) <= " + MAX_RECORD_LENGTH + ")",
      ");",
      "CREATE TRIGGER IF NOT EXISTS hoid_receipt_records_no_update",
      "BEFORE UPDATE ON " + RECORDS_TABLE,
      "BEGIN SELECT RAISE(ABORT, 'Hoid receipt records are immutable'); END;",
      "CREATE TRIGGER IF NOT EXISTS hoid_receipt_records_no_delete",
      "BEFORE DELETE ON " + RECORDS_TABLE,
      "BEGIN SELECT RAISE(ABORT, 'Hoid receipt records are append-only'); END;",
    ].join("\n");

    const initialization = this.database.execAsync(schemaSql).catch(error => {
      this.schemaInitialization = null;
      throw error;
    });

    this.schemaInitialization = initialization;
    return initialization;
  }

  async read(): Promise<unknown> {
    await this.ensureSchema();
    let snapshot: unknown = null;

    // Read the head and all records from one SQLite snapshot. Without this
    // transaction a concurrent append could pair an old head with new rows.
    await this.database.withExclusiveTransactionAsync(async transaction => {
      const meta = await transaction.getFirstAsync<LedgerMetaRow>(
        "SELECT schema_version, generation, head_sequence, head_digest FROM " +
          META_TABLE + " WHERE singleton_id = 1",
      );
      if (!meta) return;

      const rows = await transaction.getAllAsync<LedgerRecordRow>(
        "SELECT sequence, serialized_record FROM " + RECORDS_TABLE + " ORDER BY sequence ASC",
      );

      const records = rows.map(row => {
        if (
          !Number.isSafeInteger(row.sequence) ||
          typeof row.serialized_record !== "string"
        ) return null;
        const parsed = parseStoredRecord(row.serialized_record);
        if (!isPlainRecord(parsed) || parsed.sequence !== row.sequence) return null;
        return parsed;
      });

      snapshot = Object.freeze({
        schemaVersion: meta.schema_version,
        generation: meta.generation,
        headSequence: meta.head_sequence,
        headDigest: meta.head_digest,
        records: Object.freeze(records),
      });
    });

    return snapshot;
  }

  async append(
    expected: HoidEvidenceBalanceReceiptLedgerExpectedHead,
    serializedRecord: string,
  ): Promise<"appended" | "conflict" | "unavailable"> {
    if (
      !Number.isSafeInteger(expected.generation) ||
      expected.generation < 0 ||
      !Number.isSafeInteger(expected.sequence) ||
      expected.sequence < 0 ||
      expected.generation !== expected.sequence ||
      typeof expected.digest !== "string" ||
      !SHA256_PATTERN.test(expected.digest)
    ) return "conflict";

    const record = parseAppendRecord(serializedRecord, expected);
    if (!record) return "unavailable";

    try {
      await this.ensureSchema();
      let outcome: "appended" | "conflict" | "unavailable" = "unavailable";

      await this.database.withExclusiveTransactionAsync(async transaction => {
        const current = await transaction.getFirstAsync<LedgerMetaRow>(
          "SELECT schema_version, generation, head_sequence, head_digest FROM " +
            META_TABLE + " WHERE singleton_id = 1",
        );

        if (!current) {
          outcome = "unavailable";
          return;
        }

        if (
          current.schema_version !== 1 ||
          current.generation !== expected.generation ||
          current.head_sequence !== expected.sequence ||
          current.head_digest !== expected.digest
        ) {
          outcome = "conflict";
          return;
        }

        const advanced = await transaction.runAsync(
          "UPDATE " + META_TABLE +
            " SET generation = ?, head_sequence = ?, head_digest = ?" +
            " WHERE singleton_id = 1 AND schema_version = 1" +
            " AND generation = ? AND head_sequence = ? AND head_digest = ?",
          record.sequence,
          record.sequence,
          record.recordDigest,
          expected.generation,
          expected.sequence,
          expected.digest,
        );

        if (advanced.changes !== 1) {
          outcome = "conflict";
          return;
        }

        // If this insert fails, Expo SQLite rolls the head update back because
        // both statements execute on the same exclusive transaction.
        await transaction.runAsync(
          "INSERT INTO " + RECORDS_TABLE +
            " (sequence, previous_digest, record_digest, serialized_record) VALUES (?, ?, ?, ?)",
          record.sequence,
          record.previousDigest,
          record.recordDigest,
          serializedRecord,
        );
        outcome = "appended";
      });

      return outcome;
    } catch {
      return "unavailable";
    }
  }
}
