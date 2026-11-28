import { describe, expect, it } from "vitest";
import {
  createExpoSqliteHoidConversationRecoveryStore,
} from "./sqliteConversationRecoveryStore";
import type {
  HoidSqliteDatabasePort,
  HoidSqliteTransactionPort,
} from "./sqliteProgressStore";

type Row = { schema_version: number; generation: number; payload: string };

function createFakeDatabase() {
  let row: Row | null = null;
  let failNextInitialization = false;
  let failNextTransaction = false;
  let tail: Promise<void> = Promise.resolve();

  const transaction: HoidSqliteTransactionPort = {
    async execAsync(source) {
      if (!source.includes("hoid_conversation_recovery_v1")) {
        throw new Error("Unexpected DDL");
      }
      if (failNextInitialization) {
        failNextInitialization = false;
        throw new Error("temporary DDL failure");
      }
    },
    async getFirstAsync<T>(source: string) {
      if (!source.includes("SELECT schema_version, generation, payload")) {
        throw new Error("Unexpected query");
      }
      return row === null ? null : ({ ...row } as unknown as T);
    },
    async runAsync(source, ...params) {
      if (source.includes("INSERT INTO hoid_conversation_recovery_v1")) {
        if (row !== null) return { changes: 0 };
        row = {
          schema_version: 1,
          generation: 0,
          payload: String(params[0]),
        };
        return { changes: 1 };
      }
      if (source.includes("UPDATE hoid_conversation_recovery_v1")) {
        const [generation, payload, expected] = params;
        if (row === null || row.generation !== expected) return { changes: 0 };
        row = {
          schema_version: 1,
          generation: Number(generation),
          payload: String(payload),
        };
        return { changes: 1 };
      }
      if (source.includes("DELETE FROM hoid_conversation_recovery_v1")) {
        if (row === null || row.generation !== params[0]) return { changes: 0 };
        row = null;
        return { changes: 1 };
      }
      throw new Error("Unexpected SQL mutation");
    },
  };

  const database: HoidSqliteDatabasePort = {
    ...transaction,
    async withExclusiveTransactionAsync(task) {
      const run = tail.then(async () => {
        if (failNextTransaction) {
          failNextTransaction = false;
          throw Object.assign(new Error("database is locked"), { code: "SQLITE_BUSY" });
        }
        await task(transaction);
      });
      tail = run.then(() => undefined, () => undefined);
      return run;
    },
  };

  return {
    database,
    inspect: () => row && Object.freeze({ ...row }),
    corrupt: (next: Row) => { row = next; },
    failInitialization: () => { failNextInitialization = true; },
    failTransaction: () => { failNextTransaction = true; },
  };
}

const payloadA = JSON.stringify({ schemaVersion: 1, intent: "reader-preferences" });
const payloadB = JSON.stringify({ schemaVersion: 1, intent: "updated-reader-preferences" });

describe("Expo SQLite conversation recovery store", () => {
  it("creates its table lazily and returns an empty store without inserting a default row", async () => {
    const fake = createFakeDatabase();
    const store = createExpoSqliteHoidConversationRecoveryStore(fake.database);

    expect(await store.read()).toBeNull();
    expect(await store.read()).toBeNull();
    expect(fake.inspect()).toBeNull();
  });

  it("performs insert and update compare-and-swap with monotonically increasing generations", async () => {
    const fake = createFakeDatabase();
    const store = createExpoSqliteHoidConversationRecoveryStore(fake.database);

    expect(await store.compareAndSwap(null, payloadA)).toBe("saved");
    expect(await store.read()).toEqual({ generation: 0, payload: payloadA });
    expect(await store.compareAndSwap(null, payloadB)).toBe("conflict");
    expect(await store.compareAndSwap(0, payloadB)).toBe("saved");
    expect(await store.read()).toEqual({ generation: 1, payload: payloadB });
    expect(await store.compareAndSwap(0, payloadA)).toBe("conflict");
    expect(fake.inspect()?.generation).toBe(1);
  });

  it("uses a generation-checked logical clear and prevents the ABA race after a new save", async () => {
    const fake = createFakeDatabase();
    const store = createExpoSqliteHoidConversationRecoveryStore(fake.database);

    expect(await store.compareAndSwap(null, payloadA)).toBe("saved");
    expect(await store.compareAndSwap(0, payloadB)).toBe("saved");
    expect(await store.clear(0)).toBe("conflict");
    expect(fake.inspect()?.payload).toBe(payloadB);
    expect(await store.clear(1)).toBe("cleared");
    expect(await store.read()).toEqual({ generation: 2, payload: "" });
    expect(fake.inspect()).toEqual({
      schema_version: 1,
      generation: 2,
      payload: "",
    });

    // A delayed writer that read the pre-clear empty state carries null and
    // cannot revive the tombstone. A fresh reader carries generation 2.
    expect(await store.compareAndSwap(null, payloadA)).toBe("conflict");
    expect(await store.compareAndSwap(2, payloadA)).toBe("saved");
    expect(await store.read()).toEqual({ generation: 3, payload: payloadA });
    expect(await store.clear(1)).toBe("conflict");
    expect(await store.read()).toEqual({ generation: 3, payload: payloadA });
  });

  it("rejects invalid generations and oversized payloads before touching SQLite", async () => {
    const fake = createFakeDatabase();
    const store = createExpoSqliteHoidConversationRecoveryStore(fake.database);

    expect(await store.compareAndSwap(-1, payloadA)).toBe("unavailable");
    expect(await store.compareAndSwap(null, "x".repeat(8_193))).toBe("unavailable");
    expect(await store.clear(Number.NaN)).toBe("unavailable");
    expect(fake.inspect()).toBeNull();
  });

  it("fails closed on corrupt rows and never overwrites them as empty defaults", async () => {
    const fake = createFakeDatabase();
    const store = createExpoSqliteHoidConversationRecoveryStore(fake.database);
    fake.corrupt({ schema_version: 2, generation: 4, payload: payloadA });

    const record = await store.read() as Record<string, unknown>;
    expect(record.schemaVersion).toBe(2);
    expect(await store.compareAndSwap(4, payloadB)).toBe("unavailable");
    expect(fake.inspect()).toEqual({
      schema_version: 2,
      generation: 4,
      payload: payloadA,
    });
  });

  it("maps SQLite busy/locked contention during compare-and-swap to a retryable conflict", async () => {
    const fake = createFakeDatabase();
    const store = createExpoSqliteHoidConversationRecoveryStore(fake.database);
    // Complete lazy DDL first so this lock occurs in the actual write transaction.
    expect(await store.read()).toBeNull();
    fake.failTransaction();

    expect(await store.compareAndSwap(null, payloadA)).toBe("conflict");
    expect(fake.inspect()).toBeNull();
    expect(await store.compareAndSwap(null, payloadA)).toBe("saved");
  });

  it("maps SQLite busy/locked contention during lazy initialization to a retryable conflict", async () => {
    const fake = createFakeDatabase();
    const store = createExpoSqliteHoidConversationRecoveryStore(fake.database);
    fake.failTransaction();

    expect(await store.compareAndSwap(null, payloadA)).toBe("conflict");
    expect(fake.inspect()).toBeNull();
    expect(await store.compareAndSwap(null, payloadA)).toBe("saved");
  });

  it("maps SQLite busy/locked contention during clear to a retryable conflict", async () => {
    const fake = createFakeDatabase();
    const store = createExpoSqliteHoidConversationRecoveryStore(fake.database);
    expect(await store.compareAndSwap(null, payloadA)).toBe("saved");
    fake.failTransaction();

    expect(await store.clear(0)).toBe("conflict");
    expect(await store.read()).toEqual({ generation: 0, payload: payloadA });
    expect(await store.clear(0)).toBe("cleared");
  });

  it("retries initialization after a transient DDL failure", async () => {
    const fake = createFakeDatabase();
    const store = createExpoSqliteHoidConversationRecoveryStore(fake.database);
    fake.failInitialization();

    await expect(store.read()).rejects.toThrow("temporary DDL failure");
    expect(await store.read()).toBeNull();
  });
});
