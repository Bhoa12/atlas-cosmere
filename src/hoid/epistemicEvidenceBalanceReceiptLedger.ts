import {
  buildHoidEvidenceBalanceReviewSigningMessage,
  verifyHoidEvidenceBalanceReviewSignatures,
  isHoidAuthenticatedEvidenceBalanceReview,
  type HoidEvidenceBalanceReviewSignatureContext,
  type HoidEvidenceBalanceReviewSignatureEnvelope,
  type HoidAuthenticatedEvidenceBalanceReviewVerification,
} from "./epistemicEvidenceBalanceReviewSignatures";
import {
  getHoidEvidenceBalanceReviewSigningMetadata,
  type HoidEvidenceBalanceReviewResult,
} from "./epistemicEvidenceBalanceReview";
import {
  verifyHoidReviewerBoundPayloadSignatures,
  type HoidEd25519VerificationPort,
  type HoidReviewerTrustRegistry,
  type HoidReviewerTrustRootKey,
} from "./editorialReviewSignatures";
import { sha256Hex } from "./sha256";

export type HoidEvidenceBalanceReceiptReviewer = Readonly<{
  reviewerId: string;
  keyId: string;
  reviewedAt: string;
  message: string;
  signatureHex: string;
}>;

export type HoidEvidenceBalanceReceiptRecord = Readonly<{
  schemaVersion: 1;
  sequence: number;
  previousDigest: string;
  recordDigest: string;
  context: HoidEvidenceBalanceReviewSignatureContext;
  assessmentDigest: string;
  contextFingerprint: string;
  claimSha256: string;
  evidenceSha256: string;
  registryRevision: number;
  verifiedAt: string;
  trustRegistry: HoidReviewerTrustRegistry;
  reviewers: readonly HoidEvidenceBalanceReceiptReviewer[];
}>;

export type HoidEvidenceBalanceReceiptHead = Readonly<{
  sequence: number;
  digest: string;
}>;

export type HoidEvidenceBalanceReceiptLedgerSnapshot = Readonly<{
  schemaVersion: 1;
  generation: number;
  headSequence: number;
  headDigest: string;
  records: readonly HoidEvidenceBalanceReceiptRecord[];
}>;

export type HoidEvidenceBalanceReceiptLedgerExpectedHead = Readonly<{
  generation: number;
  sequence: number;
  digest: string;
}>;

/**
 * Append-only storage contract. Implementations must atomically insert one
 * immutable record and advance the local head using the expected generation
 * and digest. There is intentionally no update or delete operation.
 */
export type HoidEvidenceBalanceReceiptLedgerStorePort = Readonly<{
  read(): Promise<unknown>;
  append(
    expected: HoidEvidenceBalanceReceiptLedgerExpectedHead,
    serializedRecord: string,
  ): Promise<"appended" | "conflict" | "unavailable">;
}>;

/**
 * A separately persisted monotonic anchor, ideally backed by platform secure
 * storage or a trusted remote checkpoint. It must not share the ledger's
 * rollback domain.
 */
export type HoidEvidenceBalanceReceiptLedgerAnchorPort = Readonly<{
  read(): Promise<unknown>;
  compareAndSwap(
    expected: HoidEvidenceBalanceReceiptHead | null,
    next: HoidEvidenceBalanceReceiptHead,
  ): Promise<"saved" | "conflict" | "unavailable">;
}>;

export type HoidEvidenceBalanceReceiptLedgerDependencies = Readonly<{
  store: HoidEvidenceBalanceReceiptLedgerStorePort;
  anchor: HoidEvidenceBalanceReceiptLedgerAnchorPort;
  rootKey: HoidReviewerTrustRootKey;
  verifier: HoidEd25519VerificationPort;
  signal?: AbortSignal;
}>;

export type HoidEvidenceBalanceReceiptAppendResult =
  | Readonly<{
      status: "appended";
      sequence: number;
      recordDigest: string;
      registryRevision: number;
      providerEgress: "none";
      authorizationEffect: "none";
      spoilerUnlockEffect: "none";
      productionAuthority: "none";
    }>
  | Readonly<{
      status: "already-present";
      sequence: number;
      recordDigest: string;
      providerEgress: "none";
      authorizationEffect: "none";
      spoilerUnlockEffect: "none";
      productionAuthority: "none";
    }>
  | Readonly<{
      status: "anchor-pending";
      sequence: number;
      recordDigest: string;
      reason: "anchor-conflict" | "anchor-unavailable";
      providerEgress: "none";
      authorizationEffect: "none";
      spoilerUnlockEffect: "none";
      productionAuthority: "none";
    }>
  | Readonly<{
      status: "invalid";
      reason:
        | "invalid-input"
        | "review-not-authentic"
        | "invalid-ledger"
        | "invalid-anchor"
        | "anchor-mismatch"
        | "anchor-ahead"
        | "anchor-gap"
        | "signature-verification-failed";
      providerEgress: "none";
      authorizationEffect: "none";
      spoilerUnlockEffect: "none";
      productionAuthority: "none";
    }>
  | Readonly<{
      status: "conflict" | "unavailable" | "aborted";
      providerEgress: "none";
      authorizationEffect: "none";
      spoilerUnlockEffect: "none";
      productionAuthority: "none";
    }>;

export type HoidEvidenceBalanceReceiptAnchorReconciliationResult =
  | Readonly<{ status: "synchronized"; head: HoidEvidenceBalanceReceiptHead }>
  | Readonly<{
      status: "reconciled";
      head: HoidEvidenceBalanceReceiptHead;
      recordDigest: string;
    }>
  | Readonly<{
      status: "invalid";
      reason:
        | "invalid-ledger"
        | "invalid-anchor"
        | "rollback-detected"
        | "anchor-mismatch"
        | "anchor-gap"
        | "invalid-tail-record"
        | "tail-signature-invalid"
        | "anchor-conflict";
    }>
  | Readonly<{ status: "unavailable" | "aborted" }>;

export const HOID_EVIDENCE_BALANCE_RECEIPT_GENESIS_DIGEST = sha256Hex(
  "hoid-epistemic-evidence-balance-receipt-ledger-genesis-v1",
);

const MAX_RECORDS = 2_048;
const MAX_RECORD_LENGTH = 65_536;
const SHA_PATTERN = /^[a-f0-9]{64}$/u;
const COMMIT_PATTERN = /^[a-f0-9]{40}(?:[a-f0-9]{24})?$/u;
const ID_PATTERN = /^[a-z0-9][a-z0-9._-]{0,126}$/u;
const REPOSITORY_PATTERN = /^[A-Za-z0-9_.-]+\\/[A-Za-z0-9_.-]+$/u;
const REF_PATTERN = /^(?!.*\\.\\.)(?!.*\\/\\/)(?!.*\\/$)(?!.*\\.$)[A-Za-z0-9_./-]{1,255}$/u;

const RECORD_KEYS = new Set([
  "schemaVersion", "sequence", "previousDigest", "recordDigest", "context",
  "assessmentDigest", "contextFingerprint", "claimSha256", "evidenceSha256",
  "registryRevision", "verifiedAt", "trustRegistry", "reviewers",
]);
const CONTEXT_KEYS = new Set([
  "schemaVersion", "repositoryFullName", "pullRequestNumber", "baseRef",
  "baseSha", "headRef", "headSha",
]);
const REVIEWER_KEYS = new Set([
  "reviewerId", "keyId", "reviewedAt", "message", "signatureHex",
]);
const SNAPSHOT_KEYS = new Set([
  "schemaVersion", "generation", "headSequence", "headDigest", "records",
]);
const ANCHOR_KEYS = new Set(["sequence", "digest"]);

type RecordPayload = Omit<HoidEvidenceBalanceReceiptRecord, "recordDigest">;

function exactRecord(value: unknown, allowed: ReadonlySet<string>): Record<string, unknown> | null {
  try {
    if (value === null || typeof value !== "object" || Array.isArray(value)) return null;
    const prototype = Object.getPrototypeOf(value);
    if (prototype !== Object.prototype && prototype !== null) return null;
    const keys = Reflect.ownKeys(value);
    if (keys.length !== allowed.size || keys.some(key => typeof key !== "string" || !allowed.has(key))) {
      return null;
    }
    const result = Object.create(null) as Record<string, unknown>;
    for (const key of allowed) {
      const descriptor = Object.getOwnPropertyDescriptor(value, key);
      if (!descriptor || !Object.prototype.hasOwnProperty.call(descriptor, "value") ||
          descriptor.enumerable !== true) return null;
      result[key] = descriptor.value;
    }
    return result;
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
    const output: unknown[] = [];
    for (let index = 0; index < value.length; index += 1) {
      const descriptor = Object.getOwnPropertyDescriptor(value, String(index));
      if (!descriptor || !Object.prototype.hasOwnProperty.call(descriptor, "value") ||
          descriptor.enumerable !== true) return null;
      output.push(descriptor.value);
    }
    for (const key of keys) {
      if (key === "length") continue;
      if (typeof key !== "string" || !/^(0|[1-9][0-9]*)$/u.test(key) ||
          Number(key) >= value.length) return null;
    }
    return Object.freeze(output);
  } catch {
    return null;
  }
}

function isoTimestamp(value: unknown): value is string {
  if (typeof value !== "string") return false;
  const parsed = Date.parse(value);
  try {
    return Number.isFinite(parsed) && new Date(parsed).toISOString() === value;
  } catch {
    return false;
  }
}

function canonicalContext(value: unknown): HoidEvidenceBalanceReviewSignatureContext | null {
  const raw = exactRecord(value, CONTEXT_KEYS);
  if (!raw || raw.schemaVersion !== 1 ||
      typeof raw.repositoryFullName !== "string" || !REPOSITORY_PATTERN.test(raw.repositoryFullName) ||
      !Number.isSafeInteger(raw.pullRequestNumber) || (raw.pullRequestNumber as number) < 1 ||
      typeof raw.baseRef !== "string" || !REF_PATTERN.test(raw.baseRef) ||
      typeof raw.headRef !== "string" || !REF_PATTERN.test(raw.headRef) ||
      raw.baseRef === raw.headRef ||
      typeof raw.baseSha !== "string" || !COMMIT_PATTERN.test(raw.baseSha) ||
      typeof raw.headSha !== "string" || !COMMIT_PATTERN.test(raw.headSha) ||
      raw.baseSha === raw.headSha) return null;
  return Object.freeze({
    schemaVersion: 1,
    repositoryFullName: raw.repositoryFullName,
    pullRequestNumber: raw.pullRequestNumber as number,
    baseRef: raw.baseRef,
    baseSha: raw.baseSha,
    headRef: raw.headRef,
    headSha: raw.headSha,
  });
}

function canonicalReviewer(value: unknown): HoidEvidenceBalanceReceiptReviewer | null {
  const raw = exactRecord(value, REVIEWER_KEYS);
  if (!raw ||
      typeof raw.reviewerId !== "string" || !ID_PATTERN.test(raw.reviewerId) ||
      typeof raw.keyId !== "string" || !ID_PATTERN.test(raw.keyId) ||
      !isoTimestamp(raw.reviewedAt) ||
      typeof raw.message !== "string" || raw.message.length < 1 || raw.message.length > 32_768 ||
      typeof raw.signatureHex !== "string" || !/^[a-f0-9]{128}$/u.test(raw.signatureHex)) return null;
  return Object.freeze({
    reviewerId: raw.reviewerId,
    keyId: raw.keyId,
    reviewedAt: raw.reviewedAt,
    message: raw.message,
    signatureHex: raw.signatureHex,
  });
}

function canonicalRegistry(value: unknown): HoidReviewerTrustRegistry | null {
  try {
    const serialized = JSON.stringify(value);
    if (typeof serialized !== "string" || serialized.length > 32_768) return null;
    const copied: unknown = JSON.parse(serialized);
    const raw = exactRecord(copied, new Set([
      "schemaVersion", "revision", "issuedAt", "expiresAt", "keys", "rootSignature",
    ]));
    if (!raw || raw.schemaVersion !== 1 || !Number.isSafeInteger(raw.revision) ||
        (raw.revision as number) < 1 || !isoTimestamp(raw.issuedAt) ||
        !isoTimestamp(raw.expiresAt)) return null;
    const rawKeys = denseArray(raw.keys, 64);
    if (!rawKeys || rawKeys.length === 0) return null;
    const keys: HoidReviewerTrustRegistry["keys"][number][] = [];
    const keyIds = new Set<string>();
    const publicKeys = new Set<string>();
    for (const item of rawKeys) {
      const key = exactRecord(item, new Set([
        "keyId", "reviewerId", "algorithm", "publicKeyHex", "status",
        "validFrom", "validUntil", "revokedAt", "allowedRepositoryFullNames",
      ]));
      if (!key || typeof key.keyId !== "string" || !ID_PATTERN.test(key.keyId) ||
          typeof key.reviewerId !== "string" || !ID_PATTERN.test(key.reviewerId) ||
          key.algorithm !== "Ed25519" ||
          typeof key.publicKeyHex !== "string" || !/^[a-f0-9]{64}$/u.test(key.publicKeyHex) ||
          (key.status !== "active" && key.status !== "revoked") ||
          !isoTimestamp(key.validFrom) || !isoTimestamp(key.validUntil) ||
          !(key.revokedAt === null || isoTimestamp(key.revokedAt))) return null;
      const repositories = denseArray(key.allowedRepositoryFullNames, 32);
      if (!repositories || repositories.length === 0 ||
          repositories.some(item => typeof item !== "string" || !REPOSITORY_PATTERN.test(item))) return null;
      if (keyIds.has(key.keyId) || publicKeys.has(key.publicKeyHex)) return null;
      keyIds.add(key.keyId);
      publicKeys.add(key.publicKeyHex);
      keys.push(Object.freeze({
        keyId: key.keyId,
        reviewerId: key.reviewerId,
        algorithm: "Ed25519",
        publicKeyHex: key.publicKeyHex,
        status: key.status,
        validFrom: key.validFrom,
        validUntil: key.validUntil,
        revokedAt: key.revokedAt as string | null,
        allowedRepositoryFullNames: Object.freeze(repositories as string[]),
      }));
    }
    const root = exactRecord(raw.rootSignature, new Set(["algorithm", "keyId", "signatureHex"]));
    if (!root || root.algorithm !== "Ed25519" ||
        typeof root.keyId !== "string" || !ID_PATTERN.test(root.keyId) ||
        typeof root.signatureHex !== "string" || !/^[a-f0-9]{128}$/u.test(root.signatureHex)) return null;
    return Object.freeze({
      schemaVersion: 1,
      revision: raw.revision as number,
      issuedAt: raw.issuedAt,
      expiresAt: raw.expiresAt,
      keys: Object.freeze(keys),
      rootSignature: Object.freeze({
        algorithm: "Ed25519",
        keyId: root.keyId,
        signatureHex: root.signatureHex,
      }),
    });
  } catch {
    return null;
  }
}

function recordPayloadDigest(payload: RecordPayload): string {
  return sha256Hex(JSON.stringify([
    "hoid-epistemic-evidence-balance-ledger-record-v1",
    payload.schemaVersion,
    payload.sequence,
    payload.previousDigest,
    payload.context,
    payload.assessmentDigest,
    payload.contextFingerprint,
    payload.claimSha256,
    payload.evidenceSha256,
    payload.registryRevision,
    payload.verifiedAt,
    payload.trustRegistry,
    payload.reviewers.map(item => [
      item.reviewerId, item.keyId, item.reviewedAt, item.message, item.signatureHex,
    ]),
  ]));
}

function canonicalRecord(value: unknown): HoidEvidenceBalanceReceiptRecord | null {
  const raw = exactRecord(value, RECORD_KEYS);
  if (!raw || raw.schemaVersion !== 1 ||
      !Number.isSafeInteger(raw.sequence) || (raw.sequence as number) < 1 ||
      typeof raw.previousDigest !== "string" || !SHA_PATTERN.test(raw.previousDigest) ||
      typeof raw.recordDigest !== "string" || !SHA_PATTERN.test(raw.recordDigest) ||
      typeof raw.assessmentDigest !== "string" || !SHA_PATTERN.test(raw.assessmentDigest) ||
      typeof raw.contextFingerprint !== "string" || !SHA_PATTERN.test(raw.contextFingerprint) ||
      typeof raw.claimSha256 !== "string" || !SHA_PATTERN.test(raw.claimSha256) ||
      typeof raw.evidenceSha256 !== "string" || !SHA_PATTERN.test(raw.evidenceSha256) ||
      !Number.isSafeInteger(raw.registryRevision) || (raw.registryRevision as number) < 1 ||
      !isoTimestamp(raw.verifiedAt)) return null;
  const context = canonicalContext(raw.context);
  const registry = canonicalRegistry(raw.trustRegistry);
  const rawReviewers = denseArray(raw.reviewers, 2);
  if (!context || !registry || registry.revision !== raw.registryRevision ||
      !rawReviewers || rawReviewers.length !== 2) return null;
  const reviewers: HoidEvidenceBalanceReceiptReviewer[] = [];
  for (const item of rawReviewers) {
    const reviewer = canonicalReviewer(item);
    if (!reviewer) return null;
    reviewers.push(reviewer);
  }
  reviewers.sort((left, right) => left.reviewerId.localeCompare(right.reviewerId));
  if (new Set(reviewers.map(item => item.reviewerId)).size !== 2 ||
      new Set(reviewers.map(item => item.keyId)).size !== 2) return null;
  const payload: RecordPayload = Object.freeze({
    schemaVersion: 1,
    sequence: raw.sequence as number,
    previousDigest: raw.previousDigest,
    context,
    assessmentDigest: raw.assessmentDigest,
    contextFingerprint: raw.contextFingerprint,
    claimSha256: raw.claimSha256,
    evidenceSha256: raw.evidenceSha256,
    registryRevision: raw.registryRevision as number,
    verifiedAt: raw.verifiedAt,
    trustRegistry: registry,
    reviewers: Object.freeze(reviewers),
  });
  const expectedDigest = recordPayloadDigest(payload);
  if (expectedDigest !== raw.recordDigest) return null;
  return Object.freeze({ ...payload, recordDigest: expectedDigest });
}

function canonicalSnapshot(value: unknown): HoidEvidenceBalanceReceiptLedgerSnapshot | null {
  const raw = exactRecord(value, SNAPSHOT_KEYS);
  if (!raw || raw.schemaVersion !== 1 ||
      !Number.isSafeInteger(raw.generation) || (raw.generation as number) < 0 ||
      !Number.isSafeInteger(raw.headSequence) || (raw.headSequence as number) < 0 ||
      raw.generation !== raw.headSequence ||
      typeof raw.headDigest !== "string" || !SHA_PATTERN.test(raw.headDigest)) return null;
  const entries = denseArray(raw.records, MAX_RECORDS);
  if (!entries || entries.length !== raw.headSequence) return null;
  const records: HoidEvidenceBalanceReceiptRecord[] = [];
  let previousDigest = HOID_EVIDENCE_BALANCE_RECEIPT_GENESIS_DIGEST;
  for (let index = 0; index < entries.length; index += 1) {
    const record = canonicalRecord(entries[index]);
    if (!record || record.sequence !== index + 1 || record.previousDigest !== previousDigest) return null;
    records.push(record);
    previousDigest = record.recordDigest;
  }
  if (raw.headDigest !== previousDigest) return null;
  return Object.freeze({
    schemaVersion: 1,
    generation: raw.generation as number,
    headSequence: raw.headSequence as number,
    headDigest: raw.headDigest,
    records: Object.freeze(records),
  });
}

function canonicalAnchor(value: unknown): HoidEvidenceBalanceReceiptHead | null | "invalid" {
  if (value === null) return null;
  const raw = exactRecord(value, ANCHOR_KEYS);
  if (!raw || !Number.isSafeInteger(raw.sequence) || (raw.sequence as number) < 1 ||
      typeof raw.digest !== "string" || !SHA_PATTERN.test(raw.digest)) return "invalid";
  return Object.freeze({ sequence: raw.sequence as number, digest: raw.digest });
}

function headOf(snapshot: HoidEvidenceBalanceReceiptLedgerSnapshot): HoidEvidenceBalanceReceiptHead {
  return Object.freeze({ sequence: snapshot.headSequence, digest: snapshot.headDigest });
}

function anchorState(
  anchor: HoidEvidenceBalanceReceiptHead | null,
  snapshot: HoidEvidenceBalanceReceiptLedgerSnapshot,
): "synchronized" | "one-behind" | "ahead" | "mismatch" | "gap" {
  if (snapshot.headSequence === 0) return anchor === null ? "synchronized" : "ahead";
  if (anchor === null) return snapshot.headSequence === 1 ? "one-behind" : "gap";
  if (anchor.sequence > snapshot.headSequence) return "ahead";
  if (anchor.sequence === snapshot.headSequence) {
    return anchor.digest === snapshot.headDigest ? "synchronized" : "mismatch";
  }
  if (anchor.sequence < snapshot.headSequence - 1) return "gap";
  const expectedDigest = anchor.sequence === 0
    ? HOID_EVIDENCE_BALANCE_RECEIPT_GENESIS_DIGEST
    : snapshot.records[anchor.sequence - 1]?.recordDigest;
  return expectedDigest === anchor.digest ? "one-behind" : "mismatch";
}

function invalidAppend(
  reason: Extract<HoidEvidenceBalanceReceiptAppendResult, { status: "invalid" }>["reason"],
): HoidEvidenceBalanceReceiptAppendResult {
  return Object.freeze({
    status: "invalid",
    reason,
    providerEgress: "none",
    authorizationEffect: "none",
    spoilerUnlockEffect: "none",
    productionAuthority: "none",
  });
}

function noEffect(status: "conflict" | "unavailable" | "aborted"): HoidEvidenceBalanceReceiptAppendResult {
  return Object.freeze({
    status,
    providerEgress: "none",
    authorizationEffect: "none",
    spoilerUnlockEffect: "none",
    productionAuthority: "none",
  });
}

type ReviewSignatureWithMessage = HoidEvidenceBalanceReviewSignatureEnvelope & Readonly<{
  message: string | null;
}>;

function buildRecord(
  sequence: number,
  previousDigest: string,
  context: HoidEvidenceBalanceReviewSignatureContext,
  verification: Extract<HoidAuthenticatedEvidenceBalanceReviewVerification, { status: "verified" }>,
  metadata: NonNullable<ReturnType<typeof getHoidEvidenceBalanceReviewSigningMetadata>>,
  signatures: readonly ReviewSignatureWithMessage[],
  trustRegistry: HoidReviewerTrustRegistry,
  verifiedAt: string,
): HoidEvidenceBalanceReceiptRecord | null {
  const reviewers = [...signatures]
    .sort((left, right) => left.reviewerId.localeCompare(right.reviewerId))
    .map(signature => {
      const reviewer = metadata.reviewers.find(item => item.reviewerId === signature.reviewerId);
      return reviewer && typeof signature.message === "string" ? Object.freeze({
        reviewerId: signature.reviewerId,
        keyId: signature.keyId,
        reviewedAt: reviewer.reviewedAt,
        message: signature.message,
        signatureHex: signature.signatureHex,
      }) : null;
    });
  if (reviewers.some(item => item === null)) return null;
  const payload: RecordPayload = Object.freeze({
    schemaVersion: 1,
    sequence,
    previousDigest,
    context,
    assessmentDigest: verification.assessmentDigest,
    contextFingerprint: verification.contextFingerprint,
    claimSha256: metadata.claimSha256,
    evidenceSha256: metadata.evidenceSha256,
    registryRevision: verification.registryRevision,
    verifiedAt,
    trustRegistry,
    reviewers: Object.freeze(reviewers as HoidEvidenceBalanceReceiptReviewer[]),
  });
  const digest = recordPayloadDigest(payload);
  return Object.freeze({ ...payload, recordDigest: digest });
}

function expectedSigningMessage(record: HoidEvidenceBalanceReceiptRecord, reviewer: HoidEvidenceBalanceReceiptReviewer): string {
  const context = record.context;
  return JSON.stringify([
    "hoid-epistemic-evidence-balance-review-ed25519-v1",
    context.schemaVersion,
    context.repositoryFullName,
    context.pullRequestNumber,
    context.baseRef,
    context.baseSha,
    context.headRef,
    context.headSha,
    record.assessmentDigest,
    record.claimSha256,
    record.evidenceSha256,
    reviewer.reviewerId,
    reviewer.reviewedAt,
    reviewer.keyId,
  ]);
}

async function verifyPersistedRecord(
  record: HoidEvidenceBalanceReceiptRecord,
  rootKey: HoidReviewerTrustRootKey,
  verifier: HoidEd25519VerificationPort,
  signal?: AbortSignal,
): Promise<boolean> {
  if (record.trustRegistry.revision !== record.registryRevision ||
      record.reviewers.some(item => item.message !== expectedSigningMessage(record, item))) return false;
  const fingerprint = sha256Hex(JSON.stringify([
    record.context.repositoryFullName,
    record.context.pullRequestNumber,
    record.context.baseRef,
    record.context.baseSha,
    record.context.headRef,
    record.context.headSha,
    record.assessmentDigest,
    record.reviewers.map(item => item.message),
  ]));
  if (fingerprint !== record.contextFingerprint) return false;
  const requests = record.reviewers.map(item => Object.freeze({
    repositoryFullName: record.context.repositoryFullName,
    reviewerId: item.reviewerId,
    reviewedAt: item.reviewedAt,
    keyId: item.keyId,
    message: item.message,
    signatureHex: item.signatureHex,
  }));
  const result = await verifyHoidReviewerBoundPayloadSignatures(
    Object.freeze(requests),
    record.trustRegistry,
    rootKey,
    verifier,
    record.verifiedAt,
    record.registryRevision,
    signal,
  );
  return result.status === "verified" && result.verifiedCount === 2;
}

export async function appendHoidEvidenceBalanceReceipt(
  reviewResult: HoidEvidenceBalanceReviewResult,
  contextInput: unknown,
  signaturesInput: unknown,
  trustRegistryInput: HoidReviewerTrustRegistry,
  nowInput: unknown,
  minimumRegistryRevision: number,
  dependencies: HoidEvidenceBalanceReceiptLedgerDependencies,
): Promise<HoidEvidenceBalanceReceiptAppendResult> {
  if (dependencies.signal?.aborted) return noEffect("aborted");
  const metadata = getHoidEvidenceBalanceReviewSigningMetadata(reviewResult);
  const context = canonicalContext(contextInput);
  const verifiedAt = isoTimestamp(nowInput) ? nowInput : null;
  const trustRegistry = canonicalRegistry(trustRegistryInput);
  const rawSignatures = denseArray(signaturesInput, 2);
  if (!metadata || !context || !verifiedAt || !trustRegistry || !rawSignatures || rawSignatures.length !== 2 ||
      !Number.isSafeInteger(minimumRegistryRevision) || minimumRegistryRevision < 1) {
    return invalidAppend("invalid-input");
  }
  const signatures: HoidEvidenceBalanceReviewSignatureEnvelope[] = [];
  for (const item of rawSignatures) {
    if (item === null || typeof item !== "object" || Array.isArray(item)) return invalidAppend("invalid-input");
    const raw = item as Record<string, unknown>;
    if (raw.schemaVersion !== 1 || raw.algorithm !== "Ed25519" ||
        typeof raw.reviewerId !== "string" || !ID_PATTERN.test(raw.reviewerId) ||
        typeof raw.keyId !== "string" || !ID_PATTERN.test(raw.keyId) ||
        typeof raw.signatureHex !== "string" || !/^[a-f0-9]{128}$/u.test(raw.signatureHex)) {
      return invalidAppend("invalid-input");
    }
    signatures.push(Object.freeze({
      schemaVersion: 1,
      algorithm: "Ed25519",
      reviewerId: raw.reviewerId,
      keyId: raw.keyId,
      signatureHex: raw.signatureHex,
    }));
  }
  const verification = await verifyHoidEvidenceBalanceReviewSignatures(
    reviewResult,
    context,
    Object.freeze(signatures),
    trustRegistry,
    dependencies.rootKey,
    dependencies.verifier,
    verifiedAt,
    minimumRegistryRevision,
    dependencies.signal,
  );
  if (verification.status === "aborted") return noEffect("aborted");
  if (verification.status !== "verified" || !isHoidAuthenticatedEvidenceBalanceReview(verification)) {
    return invalidAppend("signature-verification-failed");
  }

  let snapshotRaw: unknown;
  let anchorRaw: unknown;
  try {
    [snapshotRaw, anchorRaw] = await Promise.all([
      dependencies.store.read(),
      dependencies.anchor.read(),
    ]);
  } catch {
    return noEffect("unavailable");
  }
  const snapshot = canonicalSnapshot(snapshotRaw);
  const anchor = canonicalAnchor(anchorRaw);
  if (!snapshot) return invalidAppend("invalid-ledger");
  if (anchor === "invalid") return invalidAppend("invalid-anchor");
  const state = anchorState(anchor, snapshot);
  if (state === "ahead") return invalidAppend("anchor-ahead");
  if (state === "mismatch") return invalidAppend("anchor-mismatch");
  if (state === "gap" || state === "one-behind") return invalidAppend("anchor-gap");

  if (snapshot.records.some(record =>
    record.assessmentDigest === verification.assessmentDigest &&
    record.contextFingerprint === verification.contextFingerprint
  )) {
    const existing = snapshot.records.find(record =>
      record.assessmentDigest === verification.assessmentDigest &&
      record.contextFingerprint === verification.contextFingerprint
    )!;
    return Object.freeze({
      status: "already-present",
      sequence: existing.sequence,
      recordDigest: existing.recordDigest,
      providerEgress: "none",
      authorizationEffect: "none",
      spoilerUnlockEffect: "none",
      productionAuthority: "none",
    });
  }
  if (snapshot.headSequence >= MAX_RECORDS) return noEffect("unavailable");

  const reviewerMessages = signatures.map(signature => ({
    ...signature,
    message: buildHoidEvidenceBalanceReviewSigningMessage(
      reviewResult,
      context,
      signature.reviewerId,
      signature.keyId,
    ),
  }));
  if (reviewerMessages.some(item => item.message === null)) return invalidAppend("invalid-input");
  const record = buildRecord(
    snapshot.headSequence + 1,
    snapshot.headDigest,
    context,
    verification,
    metadata,
    reviewerMessages,
    trustRegistry,
    verifiedAt,
  );
  if (!record) return invalidAppend("invalid-input");
  const serialized = JSON.stringify(record);
  if (serialized.length > MAX_RECORD_LENGTH) return noEffect("unavailable");

  let appendResult: "appended" | "conflict" | "unavailable";
  try {
    appendResult = await dependencies.store.append(
      Object.freeze({
        generation: snapshot.generation,
        sequence: snapshot.headSequence,
        digest: snapshot.headDigest,
      }),
      serialized,
    );
  } catch {
    return noEffect("unavailable");
  }
  if (appendResult === "conflict") return noEffect("conflict");
  if (appendResult !== "appended") return noEffect("unavailable");

  const nextHead = Object.freeze({ sequence: record.sequence, digest: record.recordDigest });
  let anchorResult: "saved" | "conflict" | "unavailable";
  try {
    anchorResult = await dependencies.anchor.compareAndSwap(anchor, nextHead);
  } catch {
    anchorResult = "unavailable";
  }
  if (anchorResult !== "saved") {
    return Object.freeze({
      status: "anchor-pending",
      sequence: record.sequence,
      recordDigest: record.recordDigest,
      reason: anchorResult === "conflict" ? "anchor-conflict" : "anchor-unavailable",
      providerEgress: "none",
      authorizationEffect: "none",
      spoilerUnlockEffect: "none",
      productionAuthority: "none",
    });
  }
  return Object.freeze({
    status: "appended",
    sequence: record.sequence,
    recordDigest: record.recordDigest,
    registryRevision: record.registryRevision,
    providerEgress: "none",
    authorizationEffect: "none",
    spoilerUnlockEffect: "none",
    productionAuthority: "none",
  });
}

export async function reconcileHoidEvidenceBalanceReceiptLedgerAnchor(
  dependencies: HoidEvidenceBalanceReceiptLedgerDependencies,
): Promise<HoidEvidenceBalanceReceiptAnchorReconciliationResult> {
  if (dependencies.signal?.aborted) return Object.freeze({ status: "aborted" });
  let snapshotRaw: unknown;
  let anchorRaw: unknown;
  try {
    [snapshotRaw, anchorRaw] = await Promise.all([
      dependencies.store.read(),
      dependencies.anchor.read(),
    ]);
  } catch {
    return Object.freeze({ status: "unavailable" });
  }
  const snapshot = canonicalSnapshot(snapshotRaw);
  const anchor = canonicalAnchor(anchorRaw);
  if (!snapshot) return Object.freeze({ status: "invalid", reason: "invalid-ledger" });
  if (anchor === "invalid") return Object.freeze({ status: "invalid", reason: "invalid-anchor" });
  const state = anchorState(anchor, snapshot);
  if (state === "synchronized") return Object.freeze({ status: "synchronized", head: headOf(snapshot) });
  if (state === "ahead") return Object.freeze({ status: "invalid", reason: "rollback-detected" });
  if (state === "mismatch") return Object.freeze({ status: "invalid", reason: "anchor-mismatch" });
  if (state === "gap") return Object.freeze({ status: "invalid", reason: "anchor-gap" });

  const tail = snapshot.records[snapshot.records.length - 1];
  if (!tail || tail.sequence !== snapshot.headSequence) {
    return Object.freeze({ status: "invalid", reason: "invalid-tail-record" });
  }
  let valid = false;
  try {
    valid = await verifyPersistedRecord(tail, dependencies.rootKey, dependencies.verifier, dependencies.signal);
  } catch {
    return Object.freeze({ status: "unavailable" });
  }
  if (!valid) return Object.freeze({ status: "invalid", reason: "tail-signature-invalid" });

  const next = headOf(snapshot);
  let result: "saved" | "conflict" | "unavailable";
  try {
    result = await dependencies.anchor.compareAndSwap(anchor, next);
  } catch {
    result = "unavailable";
  }
  if (result === "conflict") return Object.freeze({ status: "invalid", reason: "anchor-conflict" });
  if (result !== "saved") return Object.freeze({ status: "unavailable" });
  return Object.freeze({ status: "reconciled", head: next, recordDigest: tail.recordDigest });
}

/** Read-only validation for diagnostics; never repairs or rewrites a ledger. */
export function validateHoidEvidenceBalanceReceiptLedgerSnapshot(
  value: unknown,
): HoidEvidenceBalanceReceiptLedgerSnapshot | null {
  return canonicalSnapshot(value);
}
