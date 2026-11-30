import { describe, expect, it } from "vitest";
import {
  HOID_EVIDENCE_BALANCE_RECEIPT_GENESIS_DIGEST,
} from "./epistemicEvidenceBalanceReceiptLedger";
import type {
  HoidSqliteEvidenceBalanceReceiptDatabasePort,
} from "./expoSqliteEvidenceBalanceReceiptLedgerStore";
import {
  ExpoSqliteHoidEvidenceBalanceReceiptLedgerStore,
} from "./expoSqliteEvidenceBalanceReceiptLedgerStore";

type Meta = {
  schema_version: number;
  generation: number;
  head_sequence: number;
  head_digest: string;
};

type StoredRow = {
  sequence: number;
  serialized_record: string;
};

type State = {
  meta: Meta | null;
  rows: StoredRow[];
  schemaSql: string[];
};

type RunResult = { changes: number; lastInsertRowId: number };

class FakeExecutor {
  constructor(
    protected readonly state: State,
    protected readonly owner?: FakeDatabase,
  ) {}

  async execAsync(source: string): Promise<void> {
    this.state.schemaSql.push(source);
  }

  async getFirstAsync<T>(source: string): Promise<T | null> {
    if (!source.includes("hoid_evidence_balance_receipt_ledger_meta")) {
      throw new Error("Unexpected SELECT in fake SQLite executor");
    }
    return this.state.meta as T | null;
  }

  async getAllAsync<T>(source: string): Promise<T[]> {
    if (!source.includes("hoid_evidence_balance_receipt_ledger_records")) {
      throw new Error("Unexpected SELECT in fake SQLite executor");
    }
    return this.state.rows.map(row => ({ ...row })) as T[];
  }

  async runAsync(source: string, ...params: (string | number | null)[]): Promise<RunResult> {
    if (source.includes("UPDATE hoid_evidence_balance_receipt_ledger_meta")) {
      const [nextGeneration, nextSequence, nextDigest, expectedGeneration, expectedSequence, expectedDigest] = params;
      const meta = this.state.meta;
      if (
        !meta ||
        meta.generation !== expectedGeneration ||
        meta.head_sequence !== expectedSequence ||
        meta.head_digest !== expectedDigest
      ) return { changes: 0, lastInsertRowId: 0 };

      this.state.meta = {
        ...meta,
        generation: nextGeneration as number,
        head_sequence: nextSequence as number,
        head_digest: nextDigest as string,
      };
      return { changes: 1, lastInsertRowId: 0 };
    }

    if (source.includes("INSERT INTO hoid_evidence_balance_receipt_ledger_records")) {
      if (this.owner?.failNextRecordInsert) {
        this.owner.failNextRecordInsert = false;
        throw new Error("Synthetic SQLite insert failure");
      }
      const [sequence, previousDigest, recordDigest, serializedRecord] = params;
      if (this.state.rows.some(row => row.sequence === sequence)) {
        throw new Error("Duplicate receipt sequence");
      }
      this.state.rows.push({
        sequence: sequence as number,
        serialized_record: serializedRecord as string,
      });
      return { changes: 1, lastInsertRowId: sequence as number };
    }

    throw new Error("Unexpected SQL mutation in fake SQLite executor");
  }
}

class FakeDatabase extends FakeExecutor {
  private lock: Promise<void> = Promise.resolve();
  failNextRecordInsert = false;
  exclusiveTransactionCount = 0;

  constructor() {
    const state: State = { meta: null, rows: [], schemaSql: [] };
    super(state);
  }

  override async execAsync(source: string): Promise<void> {
    this.state.schemaSql.push(source);
    if (!this.state.meta && source.includes("INSERT OR IGNORE INTO hoid_evidence_balance_receipt_ledger_meta")) {
      this.state.meta = {
        schema_version: 1,
        generation: 0,
        head_sequence: 0,
        head_digest: HOID_EVIDENCE_BALANCE_RECEIPT_GENESIS_DIGEST,
      };
    }
  }

  async withExclusiveTransactionAsync(
    task: (transaction: FakeExecutor) => Promise<void>,
  ): Promise<void> {
    this.exclusiveTransactionCount += 1;
    const previous = this.lock;
    let release!: () => void;
    this.lock = new Promise<void>(resolve => { release = resolve; });
    await previous;

    const draft: State = {
      meta: this.state.meta ? { ...this.state.meta } : null,
      rows: this.state.rows.map(row => ({ ...row })),
      schemaSql: [...this.state.schemaSql],
    };

    try {
      await task(new FakeExecutor(draft, this));
      this.state.meta = draft.meta;
      this.state.rows = draft.rows;
      this.state.schemaSql = draft.schemaSql;
    } finally {
      release();
    }
  }

  inspect(): State {
    return {
      meta: this.state.meta ? { ...this.state.meta } : null,
      rows: this.state.rows.map(row => ({ ...row })),
      schemaSql: [...this.state.schemaSql],
    };
  }

  corruptRow(serializedRecord: string): void {
    if (this.state.rows[0]) this.state.rows[0].serialized_record = serializedRecord;
  }
}

function createRecord(sequence: number, previousDigest: string, recordDigest: string): string {
  const record = {
    schemaVersion: 1,
    sequence,
    previousDigest,
    recordDigest,
    context: {
      schemaVersion: 1,
      repositoryFullName: "Bhoa12/atlas-cosmere",
      pullRequestNumber: 315,
      baseRef: "feat/hoid-ia-core-run421",
      baseSha: "2f9bd6ffa0f59434d791ac4a064223bd3b0d4e02",
      headRef: "feat/hoid-ia-core-run422",
      headSha: "c3a712f7169fbd7e98f1c3b06b4d54f87747a449",
    },
    assessmentDigest: "1".repeat(64),
    contextFingerprint: "2".repeat(64),
    claimSha256: "3".repeat(64),
    evidenceSha256: "4".repeat(64),
    registryRevision: 7,
    verifiedAt: "2026-11-30T00:00:00.000Z",
    trustRegistry: {
      schemaVersion: 1,
      revision: 7,
      issuedAt: "2026-11-29T00:00:00.000Z",
      expiresAt: "2027-11-29T00:00:00.000Z",
      keys: [{
        keyId: "reviewer-a-key",
        reviewerId: "reviewer-a",
        algorithm: "Ed25519",
        publicKeyHex: "5".repeat(64),
        status: "active",
        validFrom: "2026-01-01T00:00:00.000Z",
        validUntil: "2027-01-01T00:00:00.000Z",
        revokedAt: null,
        allowedRepositoryFullNames: ["Bhoa12/atlas-cosmere"],
      }],
      rootSignature: {
        algorithm: "Ed25519",
        keyId: "root-key",
        signatureHex: "6".repeat(128),
      },
    },
    reviewers: [
      {
        reviewerId: "reviewer-a",
        keyId: "reviewer-a-key",
        reviewedAt: "2026-11-29T23:00:00.000Z",
        message: "synthetic-message-a",
        signatureHex: "7".repeat(128),
      },
      {
        reviewerId: "reviewer-b",
        keyId: "reviewer-b-key",
        reviewedAt: "2026-11-29T23:01:00.000Z",
        message: "synthetic-message-b",
        signatureHex: "8".repeat(128),
      },
    ],
  };
  return JSON.stringify(record);
}

const databaseAsExpo = (database: FakeDatabase): HoidSqliteEvidenceBalanceReceiptDatabasePort =>
  database as unknown as HoidSqliteEvidenceBalanceReceiptDatabasePort;

describe("Expo SQLite append-only receipt store", () => {
  it("initializes a single genesis head and immutable record triggers", async () => {
    const database = new FakeDatabase();
    const store = new ExpoSqliteHoidEvidenceBalanceReceiptLedgerStore(databaseAsExpo(database));

    const snapshot = await store.read() as {
      generation: number;
      headSequence: number;
      headDigest: string;
      records: unknown[];
    };
    const state = database.inspect();

    expect(snapshot).toEqual({
      schemaVersion: 1,
      generation: 0,
      headSequence: 0,
      headDigest: HOID_EVIDENCE_BALANCE_RECEIPT_GENESIS_DIGEST,
      records: [],
    });
    expect(state.schemaSql[0]).toContain("hoid_receipt_records_no_update");
    expect(state.schemaSql[0]).toContain("hoid_receipt_records_no_delete");
  });

  it("appends the record and advances the local head in one exclusive transaction", async () => {
    const database = new FakeDatabase();
    const store = new ExpoSqliteHoidEvidenceBalanceReceiptLedgerStore(databaseAsExpo(database));
    const serialized = createRecord(1, HOID_EVIDENCE_BALANCE_RECEIPT_GENESIS_DIGEST, "a".repeat(64));

    const result = await store.append({
      generation: 0,
      sequence: 0,
      digest: HOID_EVIDENCE_BALANCE_RECEIPT_GENESIS_DIGEST,
    }, serialized);

    expect(result).toBe("appended");
    expect(database.inspect().meta).toEqual({
      schema_version: 1,
      generation: 1,
      head_sequence: 1,
      head_digest: "a".repeat(64),
    });
    expect(database.inspect().rows).toHaveLength(1);
    expect(database.inspect().rows[0].serialized_record).toBe(serialized);
  });

  it("returns a conflict for a stale compare-and-swap head without writing", async () => {
    const database = new FakeDatabase();
    const store = new ExpoSqliteHoidEvidenceBalanceReceiptLedgerStore(databaseAsExpo(database));
    const serialized = createRecord(1, HOID_EVIDENCE_BALANCE_RECEIPT_GENESIS_DIGEST, "a".repeat(64));

    const result = await store.append({
      generation: 4,
      sequence: 4,
      digest: "b".repeat(64),
    }, serialized);

    expect(result).toBe("conflict");
    expect(database.inspect().rows).toHaveLength(0);
    expect(database.inspect().meta?.head_sequence).toBe(0);
  });

  it("rejects malformed, non-canonical, oversized, or extra-field records before opening a transaction", async () => {
    const database = new FakeDatabase();
    const store = new ExpoSqliteHoidEvidenceBalanceReceiptLedgerStore(databaseAsExpo(database));
    const expected = {
      generation: 0,
      sequence: 0,
      digest: HOID_EVIDENCE_BALANCE_RECEIPT_GENESIS_DIGEST,
    };
    const valid = JSON.parse(createRecord(1, expected.digest, "a".repeat(64))) as Record<string, unknown>;

    expect(await store.append(expected, "{")).toBe("unavailable");
    expect(await store.append(expected, "x".repeat(65_537))).toBe("unavailable");
    expect(await store.append(expected, JSON.stringify({ ...valid, extra: "not-allowed" }))).toBe("unavailable");
    expect(database.inspect().meta).toBeNull();
  });

  it("rolls back the head update when the immutable record insert fails", async () => {
    const database = new FakeDatabase();
    const store = new ExpoSqliteHoidEvidenceBalanceReceiptLedgerStore(databaseAsExpo(database));
    const serialized = createRecord(1, HOID_EVIDENCE_BALANCE_RECEIPT_GENESIS_DIGEST, "a".repeat(64));
    database.failNextRecordInsert = true;

    const result = await store.append({
      generation: 0,
      sequence: 0,
      digest: HOID_EVIDENCE_BALANCE_RECEIPT_GENESIS_DIGEST,
    }, serialized);

    expect(result).toBe("unavailable");
    expect(database.inspect().meta?.head_sequence).toBe(0);
    expect(database.inspect().rows).toHaveLength(0);
  });

  it("serializes concurrent writers and permits only one matching head update", async () => {
    const database = new FakeDatabase();
    const store = new ExpoSqliteHoidEvidenceBalanceReceiptLedgerStore(databaseAsExpo(database));
    const expected = {
      generation: 0,
      sequence: 0,
      digest: HOID_EVIDENCE_BALANCE_RECEIPT_GENESIS_DIGEST,
    };
    const first = createRecord(1, expected.digest, "a".repeat(64));
    const second = createRecord(1, expected.digest, "b".repeat(64));

    const results = await Promise.all([
      store.append(expected, first),
      store.append(expected, second),
    ]);

    expect(results.sort()).toEqual(["appended", "conflict"]);
    expect(database.inspect().rows).toHaveLength(1);
    expect(database.inspect().meta?.head_sequence).toBe(1);
  });

  it("returns a fail-closed snapshot when a stored JSON record is corrupt", async () => {
    const database = new FakeDatabase();
    const store = new ExpoSqliteHoidEvidenceBalanceReceiptLedgerStore(databaseAsExpo(database));
    const serialized = createRecord(1, HOID_EVIDENCE_BALANCE_RECEIPT_GENESIS_DIGEST, "a".repeat(64));
    await store.append({
      generation: 0,
      sequence: 0,
      digest: HOID_EVIDENCE_BALANCE_RECEIPT_GENESIS_DIGEST,
    }, serialized);
    database.corruptRow("{broken-json");

    const snapshot = await store.read() as { records: unknown[] };
    expect(snapshot.records).toEqual([null]);
  });

  it("shares one schema initialization promise across concurrent reads", async () => {
    const database = new FakeDatabase();
    const store = new ExpoSqliteHoidEvidenceBalanceReceiptLedgerStore(databaseAsExpo(database));

    await Promise.all([store.read(), store.read(), store.read()]);

    expect(database.inspect().schemaSql).toHaveLength(1);
    expect(database.exclusiveTransactionCount).toBe(3);
  });
});
