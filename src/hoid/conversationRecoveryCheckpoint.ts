import { isKnownHoidSource } from "./bibliography";
import {
  isHoidConversationProgressScope,
  sameHoidConversationProgressScope,
  type HoidConversationProgressScope,
} from "./conversationHistoryPolicy";
import { sha256Hex } from "./sha256";
import { HOID_TOPIC_TAXONOMY, type HoidTopicId } from "./topicTaxonomy";
import { isHoidExplanationDepth, type HoidExplanationDepth } from "./explanationDepth";

/**
 * A recovery checkpoint stores reader intent only. It deliberately excludes
 * narrative text, citations, evidence IDs, EPUB locators, cursors, provider
 * payloads and runtime-branded envelopes.
 */
export type HoidConversationRecoveryAnswerScope = Readonly<{
  mode: "automatic" | "single-work" | "cross-work";
  bookIds: readonly string[];
}>;

export type HoidConversationRecoveryDomain =
  | "character-evolution"
  | "magic-system"
  | "entity-dossier"
  | "entity-relationship"
  | "entity-timeline";

export type HoidConversationRecoveryTopic =
  | "overview"
  | "perspective"
  | "knowledge"
  | "capability"
  | "affiliation"
  | "relationship"
  | "status"
  | "motivation"
  | "cause"
  | "principle"
  | "rule"
  | "limitation"
  | "cost"
  | "application"
  | "exception"
  | "interaction"
  | "timeline";

export type HoidConversationRecoveryInvestigationIntent = Readonly<{
  domain: HoidConversationRecoveryDomain;
  topic: HoidConversationRecoveryTopic;
}>;

type RecoveryPayload = Readonly<{
  schemaVersion: 1;
  progressScope: HoidConversationProgressScope;
  readingFocusBookId?: string;
  answerScope: HoidConversationRecoveryAnswerScope;
  selectedTopicIds: readonly HoidTopicId[];
  investigationIntent?: HoidConversationRecoveryInvestigationIntent;
  /** Presentation preference only; never changes the authorized evidence set. */
  explanationDepth?: HoidExplanationDepth;
}>;

export type HoidConversationRecoveryCheckpoint = RecoveryPayload & Readonly<{
  digest: string;
}>;

export type HoidConversationRecoveryRestorePlan = Readonly<{
  status: "ready" | "progress-changed" | "scope-pruned";
  progressScope: HoidConversationProgressScope;
  readingFocusBookId?: string;
  answerScope: HoidConversationRecoveryAnswerScope;
  selectedTopicIds: readonly HoidTopicId[];
  investigationIntent?: HoidConversationRecoveryInvestigationIntent;
  explanationDepth: HoidExplanationDepth;
  /** A checkpoint can restore UI intent, never silently dispatch a query or navigation. */
  requiresExplicitResume: true;
}>;

export type HoidConversationRecoveryStorePort = Readonly<{
  /**
   * Returns null for a never-created store, a generation-bearing empty-payload
   * tombstone after clear, or an opaque { generation, payload } record.
   * Tombstone generations must be preserved for compare-and-swap safety.
   */
  read(): Promise<unknown>;
  /** Must be atomic and local-only; never forward payloads to AI or recommendation providers. */
  compareAndSwap(
    expectedGeneration: number | null,
    nextPayload: string,
  ): Promise<"saved" | "conflict" | "unavailable">;
  /** Must remove only the record at the expected generation. */
  clear(expectedGeneration: number): Promise<"cleared" | "conflict" | "unavailable">;
}>;

export type HoidConversationRecoveryCoordinator = Readonly<{
  save(input: unknown): Promise<
    "saved" | "conflict" | "invalid-checkpoint" | "invalid-store-record" | "unavailable"
  >;
  restore(context: unknown): Promise<
    | Readonly<{ status: "empty" }>
    | Readonly<{ status: "invalid-store-record" }>
    | Readonly<{ status: "invalid-checkpoint" }>
    | Readonly<{ status: "unavailable" }>
    | HoidConversationRecoveryRestorePlan
  >;
  clear(): Promise<"cleared" | "empty" | "conflict" | "invalid-store-record" | "unavailable">;
}>;

const SHA256_PATTERN = /^[a-f0-9]{64}$/u;
const MAX_SERIALIZED_LENGTH = 8_192;
const MAX_BOOKS = 4;
const MAX_TOPICS = HOID_TOPIC_TAXONOMY.length;
const TOPIC_IDS = new Set<string>(HOID_TOPIC_TAXONOMY.map(topic => topic.id));

function exactRecord(
  value: unknown,
  requiredKeys: readonly string[],
  optionalKeys: readonly string[] = [],
): Record<string, unknown> | null {
  try {
    if (value === null || typeof value !== "object" || Array.isArray(value)) return null;
    const prototype = Object.getPrototypeOf(value);
    if (prototype !== Object.prototype && prototype !== null) return null;
    const allowed = new Set([...requiredKeys, ...optionalKeys]);
    const keys = Reflect.ownKeys(value);
    if (keys.length < requiredKeys.length || keys.length > allowed.size) return null;
    const result = Object.create(null) as Record<string, unknown>;
    for (const key of keys) {
      if (typeof key !== "string" || !allowed.has(key)) return null;
      const descriptor = Object.getOwnPropertyDescriptor(value, key);
      if (!descriptor ||
          !Object.prototype.hasOwnProperty.call(descriptor, "value") ||
          descriptor.enumerable !== true) return null;
      result[key] = descriptor.value;
    }
    return requiredKeys.every(key => Object.prototype.hasOwnProperty.call(result, key))
      ? result
      : null;
  } catch {
    return null;
  }
}

function denseArray(value: unknown, maximum: number): readonly unknown[] | null {
  try {
    if (!Array.isArray(value) || value.length > maximum ||
        Object.getPrototypeOf(value) !== Array.prototype) return null;
    const keys = Reflect.ownKeys(value);
    if (keys.length !== value.length + 1 || !keys.includes("length")) return null;
    const result: unknown[] = [];
    for (let index = 0; index < value.length; index += 1) {
      const descriptor = Object.getOwnPropertyDescriptor(value, String(index));
      if (!descriptor ||
          !Object.prototype.hasOwnProperty.call(descriptor, "value") ||
          descriptor.enumerable !== true) return null;
      result.push(descriptor.value);
    }
    for (const key of keys) {
      if (key === "length") continue;
      if (typeof key !== "string" || !/^(0|[1-9][0-9]*)$/u.test(key) ||
          Number(key) >= value.length) return null;
    }
    return Object.freeze(result);
  } catch {
    return null;
  }
}

function canonicalProgressScope(value: unknown): HoidConversationProgressScope | null {
  if (!isHoidConversationProgressScope(value)) return null;
  return Object.freeze({
    revision: value.revision,
    fingerprint: value.fingerprint,
  });
}

function canonicalBookIds(value: unknown, minimum: number, maximum: number): readonly string[] | null {
  const entries = denseArray(value, maximum);
  if (!entries || entries.length < minimum) return null;
  const ids: string[] = [];
  const seen = new Set<string>();
  for (const entry of entries) {
    if (typeof entry !== "string" || entry !== entry.trim() ||
        !isKnownHoidSource(entry) || seen.has(entry)) return null;
    seen.add(entry);
    ids.push(entry);
  }
  return Object.freeze(ids.sort());
}

function canonicalAnswerScope(value: unknown): HoidConversationRecoveryAnswerScope | null {
  const raw = exactRecord(value, ["mode", "bookIds"]);
  if (!raw) return null;
  if (raw.mode === "automatic") {
    const bookIds = canonicalBookIds(raw.bookIds, 0, MAX_BOOKS);
    return bookIds?.length === 0
      ? Object.freeze({ mode: "automatic", bookIds })
      : null;
  }
  if (raw.mode === "single-work") {
    const bookIds = canonicalBookIds(raw.bookIds, 1, 1);
    return bookIds ? Object.freeze({ mode: "single-work", bookIds }) : null;
  }
  if (raw.mode === "cross-work") {
    const bookIds = canonicalBookIds(raw.bookIds, 2, MAX_BOOKS);
    return bookIds ? Object.freeze({ mode: "cross-work", bookIds }) : null;
  }
  return null;
}

function canonicalTopicIds(value: unknown): readonly HoidTopicId[] | null {
  const entries = denseArray(value, MAX_TOPICS);
  if (!entries) return null;
  const ids: HoidTopicId[] = [];
  const seen = new Set<string>();
  for (const entry of entries) {
    if (typeof entry !== "string" || !TOPIC_IDS.has(entry) || seen.has(entry)) return null;
    seen.add(entry);
    ids.push(entry as HoidTopicId);
  }
  return Object.freeze(ids.sort());
}

function canonicalInvestigationIntent(
  value: unknown,
): HoidConversationRecoveryInvestigationIntent | null {
  const raw = exactRecord(value, ["domain", "topic"]);
  if (!raw) return null;
  const domain = raw.domain;
  const topic = raw.topic;
  if (typeof domain !== "string" || typeof topic !== "string") return null;

  const allowed: Readonly<Record<HoidConversationRecoveryDomain, readonly string[]>> = {
    "character-evolution": [
      "overview", "perspective", "knowledge", "capability", "affiliation",
      "relationship", "status", "motivation", "cause",
    ],
    "magic-system": [
      "overview", "principle", "rule", "limitation", "cost",
      "application", "exception", "interaction",
    ],
    "entity-dossier": ["overview"],
    "entity-relationship": ["relationship"],
    "entity-timeline": ["timeline"],
  };
  if (!Object.prototype.hasOwnProperty.call(allowed, domain) ||
      !allowed[domain as HoidConversationRecoveryDomain].includes(topic)) return null;
  return Object.freeze({
    domain: domain as HoidConversationRecoveryDomain,
    topic: topic as HoidConversationRecoveryTopic,
  });
}

function payloadDigest(payload: RecoveryPayload): string {
  const digestParts: unknown[] = [
    "hoid-conversation-recovery-checkpoint-v1",
    payload.progressScope.revision,
    payload.progressScope.fingerprint,
    payload.readingFocusBookId ?? null,
    payload.answerScope.mode,
    payload.answerScope.bookIds,
    payload.selectedTopicIds,
    payload.investigationIntent?.domain ?? null,
    payload.investigationIntent?.topic ?? null,
  ];
  // Preserve v1 digests for older checkpoints that predate this optional
  // presentation preference. New checkpoints bind the preference into digest.
  if (payload.explanationDepth !== undefined) digestParts.push(payload.explanationDepth);
  return sha256Hex(JSON.stringify(digestParts));
}

function canonicalPayload(value: unknown): RecoveryPayload | null {
  const raw = exactRecord(
    value,
    ["schemaVersion", "progressScope", "answerScope", "selectedTopicIds"],
    ["readingFocusBookId", "investigationIntent", "explanationDepth"],
  );
  if (!raw || raw.schemaVersion !== 1) return null;
  const progressScope = canonicalProgressScope(raw.progressScope);
  const answerScope = canonicalAnswerScope(raw.answerScope);
  const selectedTopicIds = canonicalTopicIds(raw.selectedTopicIds);
  if (!progressScope || !answerScope || !selectedTopicIds) return null;

  let readingFocusBookId: string | undefined;
  if (Object.prototype.hasOwnProperty.call(raw, "readingFocusBookId")) {
    if (typeof raw.readingFocusBookId !== "string" ||
        !isKnownHoidSource(raw.readingFocusBookId)) return null;
    readingFocusBookId = raw.readingFocusBookId;
  }

  let investigationIntent: HoidConversationRecoveryInvestigationIntent | undefined;
  if (Object.prototype.hasOwnProperty.call(raw, "investigationIntent")) {
    const canonical = canonicalInvestigationIntent(raw.investigationIntent);
    if (!canonical) return null;
    investigationIntent = canonical;
  }

  let explanationDepth: HoidExplanationDepth | undefined;
  if (Object.prototype.hasOwnProperty.call(raw, "explanationDepth")) {
    if (!isHoidExplanationDepth(raw.explanationDepth)) return null;
    explanationDepth = raw.explanationDepth;
  }

  return Object.freeze({
    schemaVersion: 1,
    progressScope,
    ...(readingFocusBookId ? { readingFocusBookId } : {}),
    answerScope,
    selectedTopicIds,
    ...(investigationIntent ? { investigationIntent } : {}),
    ...(explanationDepth ? { explanationDepth } : {}),
  });
}

function canonicalCheckpoint(value: unknown): HoidConversationRecoveryCheckpoint | null {
  const raw = exactRecord(
    value,
    ["schemaVersion", "progressScope", "answerScope", "selectedTopicIds", "digest"],
    ["readingFocusBookId", "investigationIntent", "explanationDepth"],
  );
  if (!raw || typeof raw.digest !== "string" || !SHA256_PATTERN.test(raw.digest)) return null;
  const payload = canonicalPayload({
    schemaVersion: raw.schemaVersion,
    progressScope: raw.progressScope,
    answerScope: raw.answerScope,
    selectedTopicIds: raw.selectedTopicIds,
    ...(Object.prototype.hasOwnProperty.call(raw, "readingFocusBookId")
      ? { readingFocusBookId: raw.readingFocusBookId }
      : {}),
    ...(Object.prototype.hasOwnProperty.call(raw, "investigationIntent")
      ? { investigationIntent: raw.investigationIntent }
      : {}),
    ...(Object.prototype.hasOwnProperty.call(raw, "explanationDepth")
      ? { explanationDepth: raw.explanationDepth }
      : {}),
  });
  if (!payload || payloadDigest(payload) !== raw.digest) return null;
  return Object.freeze({ ...payload, digest: raw.digest });
}

/** Create a canonical metadata-only checkpoint. Invalid or extra data is rejected. */
export function createHoidConversationRecoveryCheckpoint(
  input: unknown,
): HoidConversationRecoveryCheckpoint | null {
  const payload = canonicalPayload(input);
  if (!payload) return null;
  return Object.freeze({ ...payload, digest: payloadDigest(payload) });
}

/** Serialize only the closed checkpoint schema; no runtime trust markers survive. */
export function serializeHoidConversationRecoveryCheckpoint(input: unknown): string | null {
  const checkpoint = canonicalCheckpoint(input) ??
    createHoidConversationRecoveryCheckpoint(input);
  if (!checkpoint) return null;
  const serialized = JSON.stringify(checkpoint);
  return serialized.length <= MAX_SERIALIZED_LENGTH ? serialized : null;
}

export type HoidConversationRecoveryDecodeResult =
  | Readonly<{ status: "valid"; checkpoint: HoidConversationRecoveryCheckpoint }>
  | Readonly<{ status: "invalid"; reason: "invalid-serialization" | "invalid-checkpoint" }>;

/** Parse untrusted local storage. A digest detects corruption; it is not an authorization signature. */
export function deserializeHoidConversationRecoveryCheckpoint(
  serialized: unknown,
): HoidConversationRecoveryDecodeResult {
  if (typeof serialized !== "string" || serialized.length < 2 ||
      serialized.length > MAX_SERIALIZED_LENGTH) {
    return Object.freeze({ status: "invalid", reason: "invalid-serialization" });
  }
  try {
    const parsed: unknown = JSON.parse(serialized);
    const checkpoint = canonicalCheckpoint(parsed);
    return checkpoint
      ? Object.freeze({ status: "valid", checkpoint })
      : Object.freeze({ status: "invalid", reason: "invalid-checkpoint" });
  } catch {
    return Object.freeze({ status: "invalid", reason: "invalid-serialization" });
  }
}

function canonicalActiveBookIds(value: unknown): readonly string[] | null {
  return canonicalBookIds(value, 0, 256);
}

/**
 * Rebuild reader intent against the live progress and active catalogue.
 * A progress mismatch strips every book-bound and investigation field while
 * retaining only the reader's explicit topic interests.
 */
export function planHoidConversationRecovery(
  checkpointInput: unknown,
  contextInput: unknown,
): HoidConversationRecoveryRestorePlan | null {
  const checkpoint = canonicalCheckpoint(checkpointInput);
  const context = exactRecord(contextInput, ["currentProgressScope", "activeBookIds"]);
  if (!checkpoint || !context) return null;
  const currentProgressScope = canonicalProgressScope(context.currentProgressScope);
  const activeBookIds = canonicalActiveBookIds(context.activeBookIds);
  if (!currentProgressScope || !activeBookIds) return null;

  if (!sameHoidConversationProgressScope(checkpoint.progressScope, currentProgressScope)) {
    return Object.freeze({
      status: "progress-changed",
      progressScope: currentProgressScope,
      answerScope: Object.freeze({ mode: "automatic", bookIds: Object.freeze([]) }),
      selectedTopicIds: checkpoint.selectedTopicIds,
      explanationDepth: checkpoint.explanationDepth ?? "detailed",
      requiresExplicitResume: true,
    });
  }

  const active = new Set(activeBookIds);
  const requestedBooks = checkpoint.answerScope.bookIds;
  const survivingBooks = requestedBooks.filter(bookId => active.has(bookId));
  const bookScopeChanged = survivingBooks.length !== requestedBooks.length;
  let answerScope: HoidConversationRecoveryAnswerScope;
  if (checkpoint.answerScope.mode === "automatic") {
    answerScope = Object.freeze({ mode: "automatic", bookIds: Object.freeze([]) });
  } else if (checkpoint.answerScope.mode === "single-work" && survivingBooks.length === 1) {
    answerScope = Object.freeze({ mode: "single-work", bookIds: Object.freeze(survivingBooks) });
  } else if (checkpoint.answerScope.mode === "cross-work" && survivingBooks.length >= 2) {
    answerScope = Object.freeze({ mode: "cross-work", bookIds: Object.freeze(survivingBooks) });
  } else {
    answerScope = Object.freeze({ mode: "automatic", bookIds: Object.freeze([]) });
  }

  const focusIsCompatibleWithScope =
    checkpoint.readingFocusBookId !== undefined &&
    active.has(checkpoint.readingFocusBookId) &&
    (checkpoint.answerScope.mode === "automatic" ||
      (checkpoint.answerScope.mode === "single-work" &&
        checkpoint.answerScope.bookIds[0] === checkpoint.readingFocusBookId));
  const focusIsActive = focusIsCompatibleWithScope;
  const focusChanged = checkpoint.readingFocusBookId !== undefined && !focusIsActive;
  const pruned = bookScopeChanged || focusChanged;
  return Object.freeze({
    status: pruned ? "scope-pruned" : "ready",
    progressScope: currentProgressScope,
    ...(focusIsActive ? { readingFocusBookId: checkpoint.readingFocusBookId } : {}),
    answerScope,
    selectedTopicIds: checkpoint.selectedTopicIds,
    ...(!pruned && checkpoint.investigationIntent
      ? { investigationIntent: checkpoint.investigationIntent }
      : {}),
    explanationDepth: checkpoint.explanationDepth ?? "detailed",
    requiresExplicitResume: true,
  });
}

type CanonicalStoreRecord = Readonly<{ generation: number; payload: string }>;
type StoreRead =
  | Readonly<{ status: "empty"; generation: number | null }>
  | Readonly<{ status: "invalid" }>
  | Readonly<{ status: "ready"; record: CanonicalStoreRecord }>;

function canonicalStoreRead(value: unknown): StoreRead {
  if (value === null) return Object.freeze({ status: "empty", generation: null });
  const raw = exactRecord(value, ["generation", "payload"]);
  if (!raw || typeof raw.generation !== "number" ||
      !Number.isSafeInteger(raw.generation) || raw.generation < 0 ||
      typeof raw.payload !== "string" ||
      raw.payload.length > MAX_SERIALIZED_LENGTH ||
      (raw.payload.length > 0 && raw.payload.length < 2)) {
    return Object.freeze({ status: "invalid" });
  }
  if (raw.payload === "") {
    // SQLite keeps an empty-payload tombstone after clear. Preserve its
    // generation for the next CAS while exposing it as logically empty.
    return Object.freeze({ status: "empty", generation: raw.generation });
  }
  return Object.freeze({
    status: "ready",
    record: Object.freeze({ generation: raw.generation, payload: raw.payload }),
  });
}

/** Provider-neutral coordinator; the host supplies a local atomic store adapter. */
export function createHoidConversationRecoveryCoordinator(
  store: HoidConversationRecoveryStorePort,
): HoidConversationRecoveryCoordinator {
  return Object.freeze({
    async save(input: unknown) {
      const checkpoint = createHoidConversationRecoveryCheckpoint(input);
      const payload = checkpoint
        ? serializeHoidConversationRecoveryCheckpoint(checkpoint)
        : null;
      if (!payload) return "invalid-checkpoint" as const;
      try {
        const current = canonicalStoreRead(await store.read());
        if (current.status === "invalid") return "invalid-store-record" as const;
        const expectedGeneration = current.status === "ready"
          ? current.record.generation
          : current.generation;
        const result = await store.compareAndSwap(expectedGeneration, payload);
        return result === "saved" || result === "conflict" || result === "unavailable"
          ? result
          : "unavailable" as const;
      } catch {
        return "unavailable" as const;
      }
    },

    async restore(context: unknown) {
      try {
        const current = canonicalStoreRead(await store.read());
        if (current.status === "empty") return Object.freeze({ status: "empty" as const });
        if (current.status === "invalid") {
          return Object.freeze({ status: "invalid-store-record" as const });
        }
        const decoded = deserializeHoidConversationRecoveryCheckpoint(current.record.payload);
        if (decoded.status !== "valid") {
          return Object.freeze({ status: "invalid-checkpoint" as const });
        }
        const plan = planHoidConversationRecovery(decoded.checkpoint, context);
        return plan ?? Object.freeze({ status: "invalid-checkpoint" as const });
      } catch {
        return Object.freeze({ status: "unavailable" as const });
      }
    },

    async clear() {
      try {
        const current = canonicalStoreRead(await store.read());
        if (current.status === "empty") return "empty" as const;
        if (current.status === "invalid") return "invalid-store-record" as const;
        const result = await store.clear(current.record.generation);
        return result === "cleared" || result === "conflict" || result === "unavailable"
          ? result
          : "unavailable" as const;
      } catch {
        return "unavailable" as const;
      }
    },
  });
}
