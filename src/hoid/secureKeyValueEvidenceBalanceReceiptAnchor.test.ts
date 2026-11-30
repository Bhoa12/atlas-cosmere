import { describe, expect, it } from "vitest";
import {
  HOID_INVALID_SECURE_RECEIPT_ANCHOR,
  SerializedSecureKeyValueHoidReceiptLedgerAnchor,
  type HoidSecureKeyValueStorePort,
} from "./secureKeyValueEvidenceBalanceReceiptAnchor";

const KEY = "hoid.receipt-anchor.atlas-cosmere";
const HEAD_ONE = Object.freeze({ sequence: 1, digest: "a".repeat(64) });
const HEAD_OTHER = Object.freeze({ sequence: 1, digest: "b".repeat(64) });
const HEAD_TWO = Object.freeze({ sequence: 2, digest: "c".repeat(64) });

class MemorySecureStore implements HoidSecureKeyValueStorePort {
  readonly values = new Map<string, string>();
  failRead = false;
  failBeforeWrite = false;
  failAfterWrite = false;
  corruptAfterWrite: string | null = null;
  writes = 0;

  async getItemAsync(key: string): Promise<string | null> {
    if (this.failRead) throw new Error("Synthetic secure-store read failure");
    return this.values.get(key) ?? null;
  }

  async setItemAsync(key: string, value: string): Promise<void> {
    this.writes += 1;
    if (this.failBeforeWrite) throw new Error("Synthetic secure-store write failure");
    this.values.set(key, this.corruptAfterWrite ?? value);
    if (this.failAfterWrite) throw new Error("Synthetic post-commit secure-store failure");
  }
}

function createAnchor(storage: HoidSecureKeyValueStorePort = new MemorySecureStore()) {
  return new SerializedSecureKeyValueHoidReceiptLedgerAnchor(storage, KEY);
}

describe("SerializedSecureKeyValueHoidReceiptLedgerAnchor", () => {
  it("reads an absent key as an uninitialized anchor", async () => {
    const storage = new MemorySecureStore();
    const anchor = createAnchor(storage);
    await expect(anchor.read()).resolves.toBeNull();
  });

  it("persists only the sequence and digest in a canonical envelope", async () => {
    const storage = new MemorySecureStore();
    const anchor = createAnchor(storage);

    await expect(anchor.compareAndSwap(null, HEAD_ONE)).resolves.toBe("saved");
    await expect(anchor.read()).resolves.toEqual(HEAD_ONE);

    const serialized = storage.values.get(KEY);
    expect(serialized).toBe(JSON.stringify({
      schemaVersion: 1,
      generation: 1,
      sequence: 1,
      digest: HEAD_ONE.digest,
    }));
    const keys = Object.keys(JSON.parse(serialized ?? "{}")).sort();
    expect(keys).toEqual(["digest", "generation", "schemaVersion", "sequence"]);
    expect(serialized).not.toContain("chapter");
    expect(serialized).not.toContain("claim");
    expect(serialized).not.toContain("epub");
  });

  it("rejects a stale expected head without overwriting the current anchor", async () => {
    const storage = new MemorySecureStore();
    const anchor = createAnchor(storage);
    await expect(anchor.compareAndSwap(null, HEAD_ONE)).resolves.toBe("saved");

    await expect(anchor.compareAndSwap(null, HEAD_OTHER)).resolves.toBe("conflict");
    await expect(anchor.read()).resolves.toEqual(HEAD_ONE);
  });

  it("serializes competing adapter instances sharing the same port and key", async () => {
    const storage = new MemorySecureStore();
    const first = createAnchor(storage);
    const second = createAnchor(storage);

    const outcomes = await Promise.all([
      first.compareAndSwap(null, HEAD_ONE),
      second.compareAndSwap(null, HEAD_OTHER),
    ]);

    expect(outcomes.filter(value => value === "saved")).toHaveLength(1);
    expect(outcomes.filter(value => value === "conflict")).toHaveLength(1);
    expect(await first.read()).toEqual(HEAD_ONE);
  });

  it("fails closed on malformed or non-canonical stored data", async () => {
    const storage = new MemorySecureStore();
    storage.values.set(KEY, "{not-json");
    const anchor = createAnchor(storage);

    await expect(anchor.read()).resolves.toEqual(HOID_INVALID_SECURE_RECEIPT_ANCHOR);
    await expect(anchor.compareAndSwap(null, HEAD_ONE)).resolves.toBe("unavailable");
    expect(storage.writes).toBe(0);
  });

  it("fails closed on an oversized stored envelope", async () => {
    const storage = new MemorySecureStore();
    storage.values.set(KEY, "x".repeat(513));
    const anchor = createAnchor(storage);

    await expect(anchor.read()).resolves.toEqual(HOID_INVALID_SECURE_RECEIPT_ANCHOR);
    await expect(anchor.compareAndSwap(null, HEAD_ONE)).resolves.toBe("unavailable");
  });

  it("verifies read-back when the platform rejects after committing the value", async () => {
    const storage = new MemorySecureStore();
    storage.failAfterWrite = true;
    const anchor = createAnchor(storage);

    await expect(anchor.compareAndSwap(null, HEAD_ONE)).resolves.toBe("saved");
    await expect(anchor.read()).resolves.toEqual(HEAD_ONE);
  });

  it("returns unavailable when a write cannot be confirmed", async () => {
    const storage = new MemorySecureStore();
    storage.corruptAfterWrite = "corrupt";
    const anchor = createAnchor(storage);

    await expect(anchor.compareAndSwap(null, HEAD_ONE)).resolves.toBe("unavailable");
    await expect(anchor.read()).resolves.toEqual(HOID_INVALID_SECURE_RECEIPT_ANCHOR);
  });

  it("rejects invalid key names and non-consecutive generations", async () => {
    const storage = new MemorySecureStore();
    expect(() => new SerializedSecureKeyValueHoidReceiptLedgerAnchor(storage, "ledger")).toThrow();

    const anchor = createAnchor(storage);
    await expect(anchor.compareAndSwap(null, HEAD_TWO)).resolves.toBe("unavailable");
    expect(storage.writes).toBe(0);
  });

  it("does not claim success when secure storage is unavailable", async () => {
    const storage = new MemorySecureStore();
    storage.failRead = true;
    const anchor = createAnchor(storage);

    await expect(anchor.compareAndSwap(null, HEAD_ONE)).resolves.toBe("unavailable");
    await expect(anchor.read()).rejects.toThrow("secure-store read failure");
    expect(storage.writes).toBe(0);
  });
});
