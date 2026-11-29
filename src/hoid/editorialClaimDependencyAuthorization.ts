import {
  validateHoidEditorialReviewKit,
  type HoidEditorialReviewKit,
} from "./editorialReviewKit";
import {
  validateHoidEditorialClaimDependencyReviewManifest,
  validateHoidEditorialClaimDependencyReviewReceipt,
  validateHoidEditorialClaimDependencyReviewReceipts,
  type HoidEditorialClaimDependencyReviewManifest,
  type HoidEditorialClaimDependencyReviewPacket,
  type HoidEditorialClaimDependencyReviewReceipt,
} from "./editorialClaimDependencyReview";
import {
  verifyHoidReviewerBoundPayloadSignatures,
  type HoidEd25519VerificationPort,
  type HoidReviewerTrustRegistry,
  type HoidReviewerTrustRootKey,
  type HoidReviewerBoundPayloadSignatureRequest,
} from "./editorialReviewSignatures";
import { sha256Hex } from "./sha256";

const INPUT_KEYS = Object.freeze([
  "reviewKit",
  "dependencyManifest",
  "dependencyReviewManifest",
  "receiptBatch",
  "signatures",
  "registry",
  "rootKey",
  "verifier",
  "now",
  "minimumRegistryRevision",
] as const);
const RECEIPT_BATCH_KEYS = Object.freeze(["schemaVersion", "manifestFingerprint", "receipts"] as const);
const SIGNATURE_KEYS = Object.freeze([
  "schemaVersion", "algorithm", "packetId", "keyId", "signatureHex",
] as const);
const RECEIPT_KEYS = Object.freeze([
  "schemaVersion", "packetId", "graphFingerprint", "claimId", "claimSha256",
  "decision", "reviewerId", "reviewedAt", "checklist", "noteCodes",
] as const);
const ID_PATTERN = /^[a-z0-9][a-z0-9._-]{0,126}$/iu;
const SHA_PATTERN = /^[a-f0-9]{64}$/u;
const SIGNATURE_PATTERN = /^[a-f0-9]{128}$/u;
const MAX_PACKETS = 512;

export type HoidEditorialClaimDependencyReviewSignature = Readonly<{
  schemaVersion: 1;
  algorithm: "Ed25519";
  packetId: string;
  keyId: string;
  signatureHex: string;
}>;

export type HoidEditorialClaimDependencyReviewSigningResult =
  | Readonly<{ status: "ready"; message: string; messageSha256: string }>
  | Readonly<{ status: "invalid"; reason: "invalid-review-kit" | "invalid-dependency-review" | "invalid-packet" | "invalid-receipt" | "invalid-key-id" }>;

/**
 * Build the canonical, domain-separated payload for an offline or
 * hardware-backed reviewer signer. It binds the exact review kit, catalogue,
 * PR head, promotion plan, dependency graph, dependency-review manifest,
 * packet, receipt and reviewer key ID. No claim statement or source passage
 * is copied into the signing payload.
 */
export function buildHoidEditorialClaimDependencyReviewSigningMessage(
  reviewKitInput: unknown,
  dependencyManifestInput: unknown,
  dependencyReviewManifestInput: unknown,
  packetIdInput: unknown,
  receiptInput: unknown,
  keyIdInput: unknown,
): HoidEditorialClaimDependencyReviewSigningResult {
  const kitValidation = validateHoidEditorialReviewKit(reviewKitInput);
  if (kitValidation.status !== "valid") {
    return Object.freeze({ status: "invalid", reason: "invalid-review-kit" });
  }
  if (typeof keyIdInput !== "string" || !ID_PATTERN.test(keyIdInput)) {
    return Object.freeze({ status: "invalid", reason: "invalid-key-id" });
  }

  const kit = kitValidation.kit;
  const dependencyReview = validateHoidEditorialClaimDependencyReviewManifest(
    dependencyReviewManifestInput,
    kit.sourceInput.claims,
    dependencyManifestInput,
  );
  if (dependencyReview.status !== "valid") {
    return Object.freeze({ status: "invalid", reason: "invalid-dependency-review" });
  }
  if (typeof packetIdInput !== "string" || !SHA_PATTERN.test(packetIdInput)) {
    return Object.freeze({ status: "invalid", reason: "invalid-packet" });
  }
  const packet = dependencyReview.packets.find(item => item.packetId === packetIdInput);
  if (!packet) return Object.freeze({ status: "invalid", reason: "invalid-packet" });

  const receiptValidation = validateHoidEditorialClaimDependencyReviewReceipt(
    dependencyReview.manifest,
    packet,
    receiptInput,
    kit.sourceInput.claims,
    dependencyManifestInput,
  );
  if (receiptValidation.status !== "valid") {
    return Object.freeze({ status: "invalid", reason: "invalid-receipt" });
  }

  const message = canonicalSigningPayload(
    kit,
    dependencyReview.manifest,
    packet,
    receiptValidation.receipt,
    keyIdInput,
  );
  return Object.freeze({
    status: "ready",
    message,
    messageSha256: sha256Hex(message),
  });
}

export type HoidEditorialClaimDependencyReviewAuthorizationResult =
  | Readonly<{
      status: "verified";
      reviewKitFingerprint: string;
      dependencyGraphFingerprint: string;
      dependencyReviewManifestFingerprint: string;
      registryRevision: number;
      verifiedPacketCount: number;
      reviewerIds: readonly string[];
      messageFingerprints: readonly string[];
      dependencyReviewAuthorized: true;
      promotionAllowed: false;
      productionWritePerformed: false;
    }>
  | Readonly<{
      status: "blocked";
      reason: "dependency-receipts-incomplete" | "dependency-review-needs-revision" | "verification-aborted";
      promotionAllowed: false;
      productionWritePerformed: false;
    }>
  | Readonly<{
      status: "invalid";
      reason:
        | "invalid-input"
        | "invalid-review-kit"
        | "invalid-dependency-review"
        | "invalid-receipt-batch"
        | "invalid-signature-inventory"
        | "invalid-signing-payload"
        | "trust-verification-failed";
      trustReason?: string;
      promotionAllowed: false;
      productionWritePerformed: false;
    }>;

function exactRecord(
  value: unknown,
  keys: readonly string[],
): Record<string, unknown> | null {
  try {
    if (value === null || typeof value !== "object" || Array.isArray(value)) return null;
    const prototype = Object.getPrototypeOf(value);
    if (prototype !== Object.prototype && prototype !== null) return null;
    const ownKeys = Reflect.ownKeys(value);
    if (
      ownKeys.length !== keys.length ||
      ownKeys.some(key => typeof key !== "string" || !keys.includes(key))
    ) return null;
    const output = Object.create(null) as Record<string, unknown>;
    for (const key of keys) {
      const descriptor = Object.getOwnPropertyDescriptor(value, key);
      if (
        !descriptor ||
        !Object.prototype.hasOwnProperty.call(descriptor, "value") ||
        descriptor.enumerable !== true
      ) return null;
      output[key] = descriptor.value;
    }
    return output;
  } catch {
    return null;
  }
}

function denseArray(value: unknown, maximum: number): readonly unknown[] | null {
  try {
    if (!Array.isArray(value) || value.length > maximum || Object.getPrototypeOf(value) !== Array.prototype) {
      return null;
    }
    const keys = Reflect.ownKeys(value);
    if (keys.length !== value.length + 1 || !keys.includes("length")) return null;
    const output: unknown[] = [];
    for (let index = 0; index < value.length; index += 1) {
      const descriptor = Object.getOwnPropertyDescriptor(value, String(index));
      if (
        !descriptor ||
        !Object.prototype.hasOwnProperty.call(descriptor, "value") ||
        descriptor.enumerable !== true
      ) return null;
      output.push(descriptor.value);
    }
    for (const key of keys) {
      if (key === "length") continue;
      if (typeof key !== "string" || !/^(0|[1-9][0-9]*)$/u.test(key) || Number(key) >= value.length) {
        return null;
      }
    }
    return Object.freeze(output);
  } catch {
    return null;
  }
}

function ownDataString(value: unknown, key: string): string | null {
  try {
    if (value === null || typeof value !== "object" || Array.isArray(value)) return null;
    const prototype = Object.getPrototypeOf(value);
    if (prototype !== Object.prototype && prototype !== null) return null;
    const descriptor = Object.getOwnPropertyDescriptor(value, key);
    return descriptor &&
      Object.prototype.hasOwnProperty.call(descriptor, "value") &&
      descriptor.enumerable === true &&
      typeof descriptor.value === "string"
      ? descriptor.value
      : null;
  } catch {
    return null;
  }
}

function canonicalSignature(value: unknown): HoidEditorialClaimDependencyReviewSignature | null {
  const raw = exactRecord(value, SIGNATURE_KEYS);
  if (
    !raw ||
    raw.schemaVersion !== 1 ||
    raw.algorithm !== "Ed25519" ||
    typeof raw.packetId !== "string" ||
    !SHA_PATTERN.test(raw.packetId) ||
    typeof raw.keyId !== "string" ||
    !ID_PATTERN.test(raw.keyId) ||
    typeof raw.signatureHex !== "string" ||
    !SIGNATURE_PATTERN.test(raw.signatureHex)
  ) return null;
  return Object.freeze({
    schemaVersion: 1,
    algorithm: "Ed25519",
    packetId: raw.packetId,
    keyId: raw.keyId,
    signatureHex: raw.signatureHex,
  });
}

function canonicalSigningPayload(
  kit: HoidEditorialReviewKit,
  manifest: HoidEditorialClaimDependencyReviewManifest,
  packet: HoidEditorialClaimDependencyReviewPacket,
  receipt: HoidEditorialClaimDependencyReviewReceipt,
  keyId: string,
): string {
  const context = kit.context;
  return JSON.stringify([
    "hoid-editorial-claim-dependency-review-ed25519-v1",
    kit.schemaVersion,
    kit.catalogueFingerprint,
    kit.fingerprint,
    context.repositoryFullName,
    context.pullRequestNumber,
    context.baseRef,
    context.baseSha,
    context.headRef,
    context.headSha,
    context.promotionManifestPath,
    context.promotionPlanFingerprint,
    context.reviewBundleFingerprint,
    kit.promotionPlan.fingerprint,
    manifest.graphFingerprint,
    manifest.claimReviewFingerprint,
    manifest.fingerprint,
    packet.packetId,
    packet.claimId,
    packet.claimSha256,
    packet.claimReviewPacketId,
    packet.dependsOnClaimIds,
    receipt.decision,
    receipt.reviewerId,
    receipt.reviewedAt,
    receipt.checklist.dependencyCompleteness,
    receipt.checklist.spoilerCeiling,
    receipt.noteCodes,
    keyId,
  ]);
}

function invalid(
  reason: Extract<HoidEditorialClaimDependencyReviewAuthorizationResult, { status: "invalid" }>["reason"],
): HoidEditorialClaimDependencyReviewAuthorizationResult {
  return Object.freeze({
    status: "invalid",
    reason,
    promotionAllowed: false,
    productionWritePerformed: false,
  });
}

/**
 * Verify every dependency-review approval against the existing root-signed
 * reviewer trust registry. The base review kit is revalidated first; every
 * signature is then bound to its exact PR HEAD, plan, graph, packet and receipt.
 *
 * This authorizes only the dependency-review overlay. It deliberately does
 * not authorize source promotion, production writes or reader-facing answers.
 */
export async function verifyHoidEditorialClaimDependencyReviewAuthorization(
  input: unknown,
  signal?: AbortSignal,
): Promise<HoidEditorialClaimDependencyReviewAuthorizationResult> {
  if (signal?.aborted) {
    return Object.freeze({
      status: "blocked",
      reason: "verification-aborted",
      promotionAllowed: false,
      productionWritePerformed: false,
    });
  }
  const raw = exactRecord(input, INPUT_KEYS);
  if (!raw) return invalid("invalid-input");

  const kitValidation = validateHoidEditorialReviewKit(raw.reviewKit);
  if (kitValidation.status !== "valid") return invalid("invalid-review-kit");
  const kit = kitValidation.kit;

  const review = validateHoidEditorialClaimDependencyReviewManifest(
    raw.dependencyReviewManifest,
    kit.sourceInput.claims,
    raw.dependencyManifest,
  );
  if (review.status !== "valid") return invalid("invalid-dependency-review");

  const receiptBatchRaw = exactRecord(raw.receiptBatch, RECEIPT_BATCH_KEYS);
  const rawReceipts = receiptBatchRaw ? denseArray(receiptBatchRaw.receipts, MAX_PACKETS) : null;
  if (
    !receiptBatchRaw ||
    receiptBatchRaw.schemaVersion !== 1 ||
    receiptBatchRaw.manifestFingerprint !== review.manifest.fingerprint ||
    !rawReceipts
  ) return invalid("invalid-receipt-batch");

  const receiptValidation = validateHoidEditorialClaimDependencyReviewReceipts(
    review.manifest,
    kit.sourceInput.claims,
    raw.dependencyManifest,
    raw.receiptBatch,
  );
  if (receiptValidation.status === "incomplete") {
    return Object.freeze({
      status: "blocked",
      reason: "dependency-receipts-incomplete",
      promotionAllowed: false,
      productionWritePerformed: false,
    });
  }
  if (receiptValidation.status === "needs-revision") {
    return Object.freeze({
      status: "blocked",
      reason: "dependency-review-needs-revision",
      promotionAllowed: false,
      productionWritePerformed: false,
    });
  }
  if (receiptValidation.status !== "complete") return invalid("invalid-receipt-batch");

  const signaturesRaw = denseArray(raw.signatures, MAX_PACKETS);
  if (!signaturesRaw || signaturesRaw.length !== review.packets.length) {
    return invalid("invalid-signature-inventory");
  }

  const signaturesByPacketId = new Map<string, HoidEditorialClaimDependencyReviewSignature>();
  for (const item of signaturesRaw) {
    const signature = canonicalSignature(item);
    if (!signature || signaturesByPacketId.has(signature.packetId)) {
      return invalid("invalid-signature-inventory");
    }
    signaturesByPacketId.set(signature.packetId, signature);
  }

  const receiptsByPacketId = new Map<string, unknown>();
  for (const receipt of rawReceipts) {
    const packetId = ownDataString(receipt, "packetId");
    if (!packetId || receiptsByPacketId.has(packetId)) return invalid("invalid-receipt-batch");
    receiptsByPacketId.set(packetId, receipt);
  }

  const packetsById = new Map(review.packets.map(packet => [packet.packetId, packet] as const));
  if (
    signaturesByPacketId.size !== review.packets.length ||
    [...packetsById.keys()].some(packetId =>
      !signaturesByPacketId.has(packetId) || !receiptsByPacketId.has(packetId),
    )
  ) return invalid("invalid-signature-inventory");

  const requests: HoidReviewerBoundPayloadSignatureRequest[] = [];
  const reviewerIds = new Set<string>();
  const context = kit.context;
  for (const packet of review.packets) {
    const signature = signaturesByPacketId.get(packet.packetId);
    const rawReceipt = receiptsByPacketId.get(packet.packetId);
    if (!signature || rawReceipt === undefined) return invalid("invalid-signature-inventory");

    const receipt = validateHoidEditorialClaimDependencyReviewReceipt(
      review.manifest,
      packet,
      rawReceipt,
      kit.sourceInput.claims,
      raw.dependencyManifest,
    );
    if (receipt.status !== "valid" || receipt.receipt.decision !== "approved") {
      return invalid("invalid-receipt-batch");
    }

    const message = canonicalSigningPayload(
      kit,
      review.manifest,
      packet,
      receipt.receipt,
      signature.keyId,
    );
    if (message.length > 32_768) return invalid("invalid-signing-payload");

    reviewerIds.add(receipt.receipt.reviewerId);
    requests.push(Object.freeze({
      repositoryFullName: context.repositoryFullName,
      reviewerId: receipt.receipt.reviewerId,
      reviewedAt: receipt.receipt.reviewedAt,
      keyId: signature.keyId,
      message,
      signatureHex: signature.signatureHex,
    }));
  }

  const trust = await verifyHoidReviewerBoundPayloadSignatures(
    Object.freeze(requests),
    raw.registry as HoidReviewerTrustRegistry,
    raw.rootKey as HoidReviewerTrustRootKey,
    raw.verifier as HoidEd25519VerificationPort,
    raw.now,
    raw.minimumRegistryRevision,
    signal,
  );
  if (trust.status === "aborted") {
    return Object.freeze({
      status: "blocked",
      reason: "verification-aborted",
      promotionAllowed: false,
      productionWritePerformed: false,
    });
  }
  if (signal?.aborted) {
    return Object.freeze({
      status: "blocked",
      reason: "verification-aborted",
      promotionAllowed: false,
      productionWritePerformed: false,
    });
  }
  if (trust.status !== "verified") {
    return Object.freeze({
      status: "invalid",
      reason: "trust-verification-failed",
      trustReason: trust.reason,
      promotionAllowed: false,
      productionWritePerformed: false,
    });
  }

  return Object.freeze({
    status: "verified",
    reviewKitFingerprint: kit.fingerprint,
    dependencyGraphFingerprint: review.manifest.graphFingerprint,
    dependencyReviewManifestFingerprint: review.manifest.fingerprint,
    registryRevision: trust.registryRevision,
    verifiedPacketCount: trust.verifiedCount,
    reviewerIds: Object.freeze([...reviewerIds].sort()),
    messageFingerprints: trust.messageFingerprints,
    dependencyReviewAuthorized: true,
    promotionAllowed: false,
    productionWritePerformed: false,
  });
}
