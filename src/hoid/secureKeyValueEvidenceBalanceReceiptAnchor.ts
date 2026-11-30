import type {
  HoidEvidenceBalanceReceiptHead,
  HoidEvidenceBalanceReceiptLedgerAnchorPort,
} from "./epistemicEvidenceBalanceReceiptLedger";

/**
 * Minimal secure key-value capability. A host may adapt Expo SecureStore,
 * native Keychain/Keystore code, or another protected store without importing
 * that provider into Hoid's domain layer.
 */
export type HoidSecureKeyValueStorePort = Readonly<{
  getItemAsync(key: string): Promise<string | null>;
  setItemAsync(key: string, value: string): Promise<void>;
}>;

type StoredEnvelope = Readonly<{
  schemaVersion: 1;
  generation: number;
  sequence: number;
  digest: string;
}>;

type DecodedHead = HoidEvidenceBalanceReceiptHead | null | "invalid";

const DIGEST_PATTERN = /^[a-f0-9]{64}$/u;
const KEY_PATTERN = /^hoid\.receipt-anchor\.[a-z0-9][a-z0-9._-]{0,80}$/u;
const MAX_SERIALIZED_LENGTH = 512;
const ENVELOPE_KEYS = Object.freeze(["schemaVersion", "generation", "sequence", "digest"]);
const HEAD_KEYS = Object.freeze(["sequence", "digest"]);
const INVALID_ANCHOR = Object.freeze({ invalidHoidSecureReceiptAnchor: true });

/**
 * A per-storage-object, per-key queue. It serializes writers from every
 * adapter instance that shares the same port object in this JavaScript
 * runtime. It is not a cross-process or hardware monotonic primitive.
 */
const storageKeyQueues = new WeakMap<object, Map<string, Promise<void>>>();

function withExclusiveStorageKey<T>(
  storage: object,
  key: string,
  operation: () => Promise<T>,
): Promise<T> {
  let queues = storageKeyQueues.get(storage);
  if (!queues) {
    queues = new Map<string, Promise<void>>();
    storageKeyQueues.set(storage, queues);
  }

  const previous = queues.get(key) ?? Promise.resolve();
  let release!: () => void;
  const gate = new Promise<void>(resolve => {
    release = resolve;
  });
  const queued = previous.then(() => gate, () => gate);
  queues.set(key, queued);

  return previous
    .catch(() => undefined)
    .then(operation)
    .finally(() => {
      release();
      if (queues?.get(key) === queued) queues.delete(key);
    });
}

function exactRecord(
  value: unknown,
  expectedKeys: readonly string[],
): Record<string, unknown> | null {
  try {
    if (value === null || typeof value !== "object" || Array.isArray(value)) return null;
    const prototype = Object.getPrototypeOf(value);
    if (prototype !== Object.prototype && prototype !== null) return null;
    const ownKeys = Reflect.ownKeys(value);
    if (ownKeys.length !== expectedKeys.length ||
        ownKeys.some(key => typeof key !== "string" || !expectedKeys.includes(key))) return null;

    const result = Object.create(null) as Record<string, unknown>;
    for (const key of expectedKeys) {
      const descriptor = Object.getOwnPropertyDescriptor(value, key);
      if (!descriptor ||
          !Object.prototype.hasOwnProperty.call(descriptor, "value") ||
          descriptor.enumerable !== true) return null;
      result[key] = descriptor.value;
    }
    return result;
  } catch {
    return null;
  }
}

function canonicalHead(value: unknown): HoidEvidenceBalanceReceiptHead | null {
  const raw = exactRecord(value, HEAD_KEYS);
  if (!raw ||
      !Number.isSafeInteger(raw.sequence) ||
      (raw.sequence as number) < 1 ||
      typeof raw.digest !== "string" ||
      !DIGEST_PATTERN.test(raw.digest)) return null;
  return Object.freeze({
    sequence: raw.sequence as number,
    digest: raw.digest,
  });
}

function decodeEnvelope(value: unknown): DecodedHead {
  if (value === null) return null;
  if (typeof value !== "string" || value.length < 2 || value.length > MAX_SERIALIZED_LENGTH) {
    return "invalid";
  }

  try {
    const parsed: unknown = JSON.parse(value);
    const raw = exactRecord(parsed, ENVELOPE_KEYS);
    if (!raw ||
        raw.schemaVersion !== 1 ||
        !Number.isSafeInteger(raw.generation) ||
        (raw.generation as number) < 1 ||
        !Number.isSafeInteger(raw.sequence) ||
        (raw.sequence as number) < 1 ||
        raw.generation !== raw.sequence ||
        typeof raw.digest !== "string" ||
        !DIGEST_PATTERN.test(raw.digest) ||
        JSON.stringify(parsed) !== value) return "invalid";

    return Object.freeze({
      sequence: raw.sequence as number,
      digest: raw.digest,
    });
  } catch {
    return "invalid";
  }
}

function sameHead(
  left: HoidEvidenceBalanceReceiptHead | null,
  right: HoidEvidenceBalanceReceiptHead | null,
): boolean {
  return left === null
    ? right === null
    : right !== null && left.sequence === right.sequence && left.digest === right.digest;
}

function makeEnvelope(head: HoidEvidenceBalanceReceiptHead): StoredEnvelope {
  return Object.freeze({
    schemaVersion: 1,
    generation: head.sequence,
    sequence: head.sequence,
    digest: head.digest,
  });
}

/**
 * Secure key-value anchor adapter for the append-only receipt ledger.
 *
 * It stores only the sequence and digest, never narrative text or EPUB
 * locators. Writes are serialized for all instances sharing the same storage
 * port object and key in one JS runtime, then verified by reading the value
 * back. The underlying secure store must provide durable protected storage.
 *
 * IMPORTANT: generic secure key-value APIs do not promise an atomic
 * cross-process compare-and-swap or a hardware monotonic counter. This
 * adapter must not be described as rollback-proof against device/OS backup
 * restoration, a compromised runtime, or writers in another process.
 */
export class SerializedSecureKeyValueHoidReceiptLedgerAnchor
implements HoidEvidenceBalanceReceiptLedgerAnchorPort {
  constructor(
    private readonly storage: HoidSecureKeyValueStorePort,
    private readonly key: string,
  ) {
    if (storage === null || typeof storage !== "object" ||
        typeof storage.getItemAsync !== "function" ||
        typeof storage.setItemAsync !== "function") {
      throw new TypeError("A secure key-value storage port is required");
    }
    if (typeof key !== "string" || !KEY_PATTERN.test(key)) {
      throw new TypeError("A namespaced Hoid receipt-anchor key is required");
    }
  }

  async read(): Promise<unknown> {
    const decoded = decodeEnvelope(await this.storage.getItemAsync(this.key));
    return decoded === "invalid" ? INVALID_ANCHOR : decoded;
  }

  async compareAndSwap(
    expected: HoidEvidenceBalanceReceiptHead | null,
    next: HoidEvidenceBalanceReceiptHead,
  ): Promise<"saved" | "conflict" | "unavailable"> {
    const canonicalExpected = expected === null ? null : canonicalHead(expected);
    const canonicalNext = canonicalHead(next);
    if ((expected !== null && canonicalExpected === null) ||
        !canonicalNext ||
        canonicalNext.sequence !== (canonicalExpected === null ? 1 : canonicalExpected.sequence + 1)) {
      return "unavailable";
    }

    try {
      return await withExclusiveStorageKey(this.storage, this.key, async () => {
        let current: DecodedHead;
        try {
          current = decodeEnvelope(await this.storage.getItemAsync(this.key));
        } catch {
          return "unavailable";
        }
        if (current === "invalid") return "unavailable";
        if (!sameHead(current, canonicalExpected)) return "conflict";

        const serialized = JSON.stringify(makeEnvelope(canonicalNext));
        try {
          await this.storage.setItemAsync(this.key, serialized);
        } catch {
          // A platform API may reject after committing. Read-back distinguishes
          // that case from a failed write without claiming success prematurely.
          return this.verifyAfterWrite(canonicalNext, canonicalExpected);
        }
        return this.verifyAfterWrite(canonicalNext, canonicalExpected);
      });
    } catch {
      return "unavailable";
    }
  }

  private async verifyAfterWrite(
    next: HoidEvidenceBalanceReceiptHead,
    expected: HoidEvidenceBalanceReceiptHead | null,
  ): Promise<"saved" | "conflict" | "unavailable"> {
    let observed: DecodedHead;
    try {
      observed = decodeEnvelope(await this.storage.getItemAsync(this.key));
    } catch {
      return "unavailable";
    }
    if (observed === "invalid") return "unavailable";
    if (sameHead(observed, next)) return "saved";
    if (!sameHead(observed, expected)) return "conflict";
    return "unavailable";
  }
}

/** Invalid stored data is returned as an opaque non-head value so the ledger's
 * canonical anchor validator fails closed instead of treating corruption as
 * an uninitialized anchor. */
export const HOID_INVALID_SECURE_RECEIPT_ANCHOR = INVALID_ANCHOR;
