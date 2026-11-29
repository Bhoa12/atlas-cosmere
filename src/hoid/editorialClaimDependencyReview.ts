import {
  buildHoidEditorialClaimReviewPackets,
  type HoidEditorialClaimReviewPacket,
  type HoidEditorialClaimReviewChecklist,
} from "./editorialClaimReviewPackets";
import {
  validateHoidEditorialClaimDraftBatch,
  type HoidEditorialClaimDraft,
} from "./editorialClaimDrafts";
import {
  validateHoidEditorialClaimDependencyGraph,
  type HoidEditorialClaimDependencyManifest,
} from "./editorialClaimDependencyGraph";
import { sha256Hex } from "./sha256";

const MAX_PACKETS = 512;
const MAX_DEPENDENCIES = 32;
const PACKET_KEYS = Object.freeze([
  "schemaVersion", "packetId", "graphFingerprint", "claimReviewFingerprint",
  "claimId", "claimSha256", "claimReviewPacketId", "dependsOnClaimIds",
  "checklist", "status",
] as const);
const MANIFEST_KEYS = Object.freeze([
  "schemaVersion", "status", "graphFingerprint", "claimReviewFingerprint",
  "packets", "fingerprint",
] as const);
const MANIFEST_REFERENCE_KEYS = Object.freeze(["claimId", "packetId", "claimSha256"] as const);
const CHECKLIST_KEYS = Object.freeze(["dependencyCompleteness", "spoilerCeiling"] as const);
const RECEIPT_KEYS = Object.freeze([
  "schemaVersion", "packetId", "graphFingerprint", "claimId", "claimSha256",
  "decision", "reviewerId", "reviewedAt", "checklist", "noteCodes",
] as const);
const RECEIPT_BATCH_KEYS = Object.freeze(["schemaVersion", "manifestFingerprint", "receipts"] as const);
const ID_PATTERN = /^[a-z0-9]+(?:[.-][a-z0-9]+)*$/u;
const SHA_PATTERN = /^[a-f0-9]{64}$/u;
const REVIEWER_PATTERN = /^[a-z0-9](?:[a-z0-9._-]{0,126}[a-z0-9])?$/iu;
const NOTE_CODES = new Set(["no-issues", "missing-prerequisite", "spoiler-ceiling-issue"]);

export type HoidEditorialClaimDependencyReviewChecklist = Readonly<{
  dependencyCompleteness: boolean;
  spoilerCeiling: boolean;
}>;

export type HoidEditorialClaimDependencyReviewPacket = Readonly<{
  schemaVersion: 1;
  packetId: string;
  graphFingerprint: string;
  claimReviewFingerprint: string;
  claimId: string;
  claimSha256: string;
  /** Exact packet ID from the existing atomic-claim review workflow. */
  claimReviewPacketId: string;
  dependsOnClaimIds: readonly string[];
  checklist: HoidEditorialClaimDependencyReviewChecklist;
  status: "pending-review";
}>;

export type HoidEditorialClaimDependencyReviewPacketReference = Readonly<{
  claimId: string;
  packetId: string;
  claimSha256: string;
}>;

export type HoidEditorialClaimDependencyReviewManifest = Readonly<{
  schemaVersion: 1;
  status: "pending-review";
  graphFingerprint: string;
  claimReviewFingerprint: string;
  packets: readonly HoidEditorialClaimDependencyReviewPacketReference[];
  fingerprint: string;
}>;

export type HoidEditorialClaimDependencyReviewBuildResult =
  | Readonly<{
      status: "ready-for-review";
      manifest: HoidEditorialClaimDependencyReviewManifest;
      packets: readonly HoidEditorialClaimDependencyReviewPacket[];
      promotionAllowed: false;
      productionWritePerformed: false;
    }>
  | Readonly<{
      status: "invalid";
      reason: "invalid-claims" | "invalid-dependency-graph" | "invalid-claim-review-packets";
      promotionAllowed: false;
      productionWritePerformed: false;
    }>;

export type HoidEditorialClaimDependencyReviewManifestValidation =
  | Readonly<{
      status: "valid";
      manifest: HoidEditorialClaimDependencyReviewManifest;
      packets: readonly HoidEditorialClaimDependencyReviewPacket[];
    }>
  | Readonly<{
      status: "invalid";
      reason: "invalid-manifest" | "manifest-content-mismatch" | "invalid-claims" | "invalid-dependency-graph";
    }>;

export type HoidEditorialClaimDependencyReviewReceipt = Readonly<{
  schemaVersion: 1;
  packetId: string;
  graphFingerprint: string;
  claimId: string;
  claimSha256: string;
  decision: "approved" | "revision-required" | "rejected";
  reviewerId: string;
  reviewedAt: string;
  checklist: HoidEditorialClaimDependencyReviewChecklist;
  noteCodes: readonly string[];
}>;

export type HoidEditorialClaimDependencyReviewReceiptValidation =
  | Readonly<{
      status: "valid";
      outcome: "approved-awaiting-source-promotion" | "revision-required" | "rejected";
      promotionAllowed: false;
      receipt: HoidEditorialClaimDependencyReviewReceipt;
    }>
  | Readonly<{
      status: "invalid";
      reason:
        | "invalid-manifest"
        | "invalid-packet"
        | "invalid-receipt"
        | "packet-mismatch"
        | "invalid-reviewer"
        | "invalid-date"
        | "invalid-checklist"
        | "incomplete-approval";
    }>;

export type HoidEditorialClaimDependencyReviewReceiptBatch =
  Readonly<{
    schemaVersion: 1;
    manifestFingerprint: string;
    receipts: readonly unknown[];
  }>;

export type HoidEditorialClaimDependencyReviewReceiptBatchValidation =
  | Readonly<{
      status: "complete";
      approvedCount: number;
      revisionRequiredCount: 0;
      rejectedCount: 0;
      missingCount: 0;
      promotionAllowed: false;
      productionWritePerformed: false;
    }>
  | Readonly<{
      status: "needs-revision";
      approvedCount: number;
      revisionRequiredCount: number;
      rejectedCount: number;
      missingCount: 0;
      promotionAllowed: false;
      productionWritePerformed: false;
    }>
  | Readonly<{
      status: "incomplete";
      approvedCount: number;
      revisionRequiredCount: number;
      rejectedCount: number;
      missingCount: number;
      promotionAllowed: false;
      productionWritePerformed: false;
    }>
  | Readonly<{
      status: "invalid";
      reason: "invalid-manifest" | "invalid-receipt-batch" | "unknown-or-duplicate-packet" | "receipt-validation-failed";
      promotionAllowed: false;
      productionWritePerformed: false;
    }>;

function exactDataRecord(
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

function denseValues(value: unknown, minimum: number, maximum: number): readonly unknown[] | null {
  try {
    if (!Array.isArray(value) || value.length < minimum || value.length > maximum) return null;
    if (Object.getPrototypeOf(value) !== Array.prototype) return null;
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

/** Reject getters, custom prototypes, sparse arrays and cyclic packet data without executing accessors. */
function isPlainJsonData(value: unknown, depth = 0, ancestors: Set<object> = new Set()): boolean {
  if (depth > 32) return false;
  if (value === null || typeof value === "string" || typeof value === "boolean") return true;
  if (typeof value === "number") return Number.isFinite(value);
  if (typeof value !== "object" || ancestors.has(value)) return false;

  ancestors.add(value);
  try {
    if (Array.isArray(value)) {
      if (Object.getPrototypeOf(value) !== Array.prototype) return false;
      const keys = Reflect.ownKeys(value);
      if (keys.length !== value.length + 1 || !keys.includes("length")) return false;
      for (let index = 0; index < value.length; index += 1) {
        const descriptor = Object.getOwnPropertyDescriptor(value, String(index));
        if (
          !descriptor ||
          !Object.prototype.hasOwnProperty.call(descriptor, "value") ||
          descriptor.enumerable !== true ||
          !isPlainJsonData(descriptor.value, depth + 1, ancestors)
        ) return false;
      }
      return true;
    }

    const prototype = Object.getPrototypeOf(value);
    if (prototype !== Object.prototype && prototype !== null) return false;
    for (const key of Reflect.ownKeys(value)) {
      if (typeof key !== "string") return false;
      const descriptor = Object.getOwnPropertyDescriptor(value, key);
      if (
        !descriptor ||
        !Object.prototype.hasOwnProperty.call(descriptor, "value") ||
        descriptor.enumerable !== true ||
        !isPlainJsonData(descriptor.value, depth + 1, ancestors)
      ) return false;
    }
    return true;
  } catch {
    return false;
  } finally {
    ancestors.delete(value);
  }
}

function checklist(values: readonly boolean[]): HoidEditorialClaimDependencyReviewChecklist {
  return Object.freeze({
    dependencyCompleteness: values[0],
    spoilerCeiling: values[1],
  });
}

function checklistValues(value: HoidEditorialClaimDependencyReviewChecklist): readonly boolean[] {
  return Object.freeze([value.dependencyCompleteness, value.spoilerCeiling]);
}

function claimReviewFingerprint(packets: readonly HoidEditorialClaimReviewPacket[]): string {
  return sha256Hex(JSON.stringify([
    "hoid-editorial-claim-review-set-v1",
    packets.map(packet => [packet.draftId, packet.packetId, packet.claimSha256]),
  ]));
}

function dependencyPacketId(
  graphFingerprint: string,
  reviewFingerprint: string,
  claimId: string,
  claimSha256: string,
  claimReviewPacketId: string,
  dependsOnClaimIds: readonly string[],
): string {
  return sha256Hex(JSON.stringify([
    "hoid-editorial-claim-dependency-review-packet-v1",
    graphFingerprint,
    reviewFingerprint,
    claimId,
    claimSha256,
    claimReviewPacketId,
    dependsOnClaimIds,
  ]));
}

function manifestFingerprint(
  graphFingerprint: string,
  reviewFingerprint: string,
  packets: readonly HoidEditorialClaimDependencyReviewPacketReference[],
): string {
  return sha256Hex(JSON.stringify([
    "hoid-editorial-claim-dependency-review-manifest-v1",
    graphFingerprint,
    reviewFingerprint,
    packets,
  ]));
}

function buildCanonical(
  claimsInput: unknown,
  dependencyManifestInput: unknown,
): HoidEditorialClaimDependencyReviewBuildResult {
  const batch = validateHoidEditorialClaimDraftBatch(claimsInput);
  if (batch.status !== "valid" || batch.drafts.length < 1 || batch.drafts.length > MAX_PACKETS) {
    return Object.freeze({
      status: "invalid",
      reason: "invalid-claims",
      promotionAllowed: false,
      productionWritePerformed: false,
    });
  }

  const graphResult = validateHoidEditorialClaimDependencyGraph(batch.drafts, dependencyManifestInput);
  if (graphResult.status !== "valid") {
    return Object.freeze({
      status: "invalid",
      reason: "invalid-dependency-graph",
      promotionAllowed: false,
      productionWritePerformed: false,
    });
  }

  const reviewResult = buildHoidEditorialClaimReviewPackets(batch.drafts);
  if (reviewResult.status !== "ready") {
    return Object.freeze({
      status: "invalid",
      reason: "invalid-claim-review-packets",
      promotionAllowed: false,
      productionWritePerformed: false,
    });
  }

  const reviewFingerprint = claimReviewFingerprint(reviewResult.packets);
  const reviewByDraftId = new Map(reviewResult.packets.map(packet => [packet.draftId, packet] as const));
  const packets: HoidEditorialClaimDependencyReviewPacket[] = [];
  const references: HoidEditorialClaimDependencyReviewPacketReference[] = [];

  for (const node of graphResult.graph.nodes) {
    const claimPacket = reviewByDraftId.get(node.claimId);
    if (!claimPacket || claimPacket.claimSha256 !== node.claimSha256) {
      return Object.freeze({
        status: "invalid",
        reason: "invalid-claim-review-packets",
        promotionAllowed: false,
        productionWritePerformed: false,
      });
    }
    const packet: HoidEditorialClaimDependencyReviewPacket = Object.freeze({
      schemaVersion: 1,
      packetId: dependencyPacketId(
        graphResult.graph.fingerprint,
        reviewFingerprint,
        node.claimId,
        node.claimSha256,
        claimPacket.packetId,
        node.dependsOnClaimIds,
      ),
      graphFingerprint: graphResult.graph.fingerprint,
      claimReviewFingerprint: reviewFingerprint,
      claimId: node.claimId,
      claimSha256: node.claimSha256,
      claimReviewPacketId: claimPacket.packetId,
      dependsOnClaimIds: Object.freeze([...node.dependsOnClaimIds]),
      checklist: checklist([false, false]),
      status: "pending-review",
    });
    packets.push(packet);
    references.push(Object.freeze({
      claimId: packet.claimId,
      packetId: packet.packetId,
      claimSha256: packet.claimSha256,
    }));
  }

  const frozenPackets = Object.freeze(packets);
  const frozenReferences = Object.freeze(references);
  const manifest: HoidEditorialClaimDependencyReviewManifest = Object.freeze({
    schemaVersion: 1,
    status: "pending-review",
    graphFingerprint: graphResult.graph.fingerprint,
    claimReviewFingerprint: reviewFingerprint,
    packets: frozenReferences,
    fingerprint: manifestFingerprint(
      graphResult.graph.fingerprint,
      reviewFingerprint,
      frozenReferences,
    ),
  });

  return Object.freeze({
    status: "ready-for-review",
    manifest,
    packets: frozenPackets,
    promotionAllowed: false,
    productionWritePerformed: false,
  });
}

/** Build one dependency-review packet per atomic claim, bound to the exact graph and base claim packet set. */
export function buildHoidEditorialClaimDependencyReviewPackets(
  claimsInput: unknown,
  dependencyManifestInput: unknown,
): HoidEditorialClaimDependencyReviewBuildResult {
  return buildCanonical(claimsInput, dependencyManifestInput);
}

/** Rebuild the graph and base claim packets before accepting a dependency-review manifest. */
export function validateHoidEditorialClaimDependencyReviewManifest(
  manifestInput: unknown,
  claimsInput: unknown,
  dependencyManifestInput: unknown,
): HoidEditorialClaimDependencyReviewManifestValidation {
  if (!isPlainJsonData(manifestInput)) {
    return Object.freeze({ status: "invalid", reason: "invalid-manifest" });
  }
  const supplied = exactDataRecord(manifestInput, MANIFEST_KEYS);
  if (!supplied) return Object.freeze({ status: "invalid", reason: "invalid-manifest" });

  const rebuilt = buildCanonical(claimsInput, dependencyManifestInput);
  if (rebuilt.status !== "ready-for-review") {
    return Object.freeze({
      status: "invalid",
      reason: rebuilt.reason === "invalid-claims"
        ? "invalid-claims"
        : "invalid-dependency-graph",
    });
  }
  if (JSON.stringify(manifestInput) !== JSON.stringify(rebuilt.manifest)) {
    return Object.freeze({ status: "invalid", reason: "manifest-content-mismatch" });
  }
  return Object.freeze({
    status: "valid",
    manifest: rebuilt.manifest,
    packets: rebuilt.packets,
  });
}

function canonicalChecklist(value: unknown): HoidEditorialClaimDependencyReviewChecklist | null {
  const raw = exactDataRecord(value, CHECKLIST_KEYS);
  if (!raw || typeof raw.dependencyCompleteness !== "boolean" || typeof raw.spoilerCeiling !== "boolean") {
    return null;
  }
  return Object.freeze({
    dependencyCompleteness: raw.dependencyCompleteness,
    spoilerCeiling: raw.spoilerCeiling,
  });
}

function canonicalReceipt(
  packet: HoidEditorialClaimDependencyReviewPacket,
  value: unknown,
): HoidEditorialClaimDependencyReviewReceiptValidation {
  const raw = exactDataRecord(value, RECEIPT_KEYS);
  if (!raw || raw.schemaVersion !== 1) {
    return Object.freeze({ status: "invalid", reason: "invalid-receipt" });
  }
  if (
    raw.packetId !== packet.packetId ||
    raw.graphFingerprint !== packet.graphFingerprint ||
    raw.claimId !== packet.claimId ||
    raw.claimSha256 !== packet.claimSha256
  ) return Object.freeze({ status: "invalid", reason: "packet-mismatch" });

  if (typeof raw.reviewerId !== "string" || !REVIEWER_PATTERN.test(raw.reviewerId)) {
    return Object.freeze({ status: "invalid", reason: "invalid-reviewer" });
  }
  if (typeof raw.reviewedAt !== "string") {
    return Object.freeze({ status: "invalid", reason: "invalid-date" });
  }
  const timestamp = Date.parse(raw.reviewedAt);
  try {
    if (!Number.isFinite(timestamp) || new Date(timestamp).toISOString() !== raw.reviewedAt) {
      return Object.freeze({ status: "invalid", reason: "invalid-date" });
    }
  } catch {
    return Object.freeze({ status: "invalid", reason: "invalid-date" });
  }

  const checked = canonicalChecklist(raw.checklist);
  const noteValues = denseValues(raw.noteCodes, 1, 2);
  if (
    !checked ||
    !noteValues ||
    noteValues.some(item => typeof item !== "string" || !NOTE_CODES.has(item)) ||
    new Set(noteValues).size !== noteValues.length
  ) return Object.freeze({ status: "invalid", reason: "invalid-checklist" });

  const expectedNotes: string[] = [];
  if (!checked.dependencyCompleteness) expectedNotes.push("missing-prerequisite");
  if (!checked.spoilerCeiling) expectedNotes.push("spoiler-ceiling-issue");

  const decision = raw.decision;
  if (decision !== "approved" && decision !== "revision-required" && decision !== "rejected") {
    return Object.freeze({ status: "invalid", reason: "invalid-receipt" });
  }
  if (decision === "approved") {
    if (
      !checked.dependencyCompleteness ||
      !checked.spoilerCeiling ||
      noteValues.length !== 1 ||
      noteValues[0] !== "no-issues"
    ) return Object.freeze({ status: "invalid", reason: "incomplete-approval" });
  } else if (
    expectedNotes.length === 0 ||
    JSON.stringify(noteValues) !== JSON.stringify(expectedNotes)
  ) {
    return Object.freeze({ status: "invalid", reason: "incomplete-approval" });
  }

  const receipt: HoidEditorialClaimDependencyReviewReceipt = Object.freeze({
    schemaVersion: 1,
    packetId: packet.packetId,
    graphFingerprint: packet.graphFingerprint,
    claimId: packet.claimId,
    claimSha256: packet.claimSha256,
    decision,
    reviewerId: raw.reviewerId,
    reviewedAt: raw.reviewedAt,
    checklist: checked,
    noteCodes: Object.freeze(noteValues as string[]),
  });
  return Object.freeze({
    status: "valid",
    outcome: decision === "approved" ? "approved-awaiting-source-promotion" : decision,
    promotionAllowed: false,
    receipt,
  });
}

/** Validate a dependency receipt against the exact current graph and atomic-claim review packet. */
export function validateHoidEditorialClaimDependencyReviewReceipt(
  manifestInput: unknown,
  packetInput: unknown,
  receiptInput: unknown,
  claimsInput: unknown,
  dependencyManifestInput: unknown,
): HoidEditorialClaimDependencyReviewReceiptValidation {
  const manifest = validateHoidEditorialClaimDependencyReviewManifest(
    manifestInput,
    claimsInput,
    dependencyManifestInput,
  );
  if (manifest.status !== "valid") {
    return Object.freeze({ status: "invalid", reason: "invalid-manifest" });
  }
  if (!isPlainJsonData(packetInput)) {
    return Object.freeze({ status: "invalid", reason: "invalid-packet" });
  }
  const rawPacket = exactDataRecord(packetInput, PACKET_KEYS);
  if (!rawPacket) return Object.freeze({ status: "invalid", reason: "invalid-packet" });
  const packet = manifest.packets.find(item => item.packetId === rawPacket.packetId);
  if (!packet || JSON.stringify(packetInput) !== JSON.stringify(packet)) {
    return Object.freeze({ status: "invalid", reason: "invalid-packet" });
  }
  return canonicalReceipt(packet, receiptInput);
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

/** Aggregate one receipt per dependency packet; this is structural review only, never promotion authority. */
export function validateHoidEditorialClaimDependencyReviewReceipts(
  manifestInput: unknown,
  claimsInput: unknown,
  dependencyManifestInput: unknown,
  receiptBatchInput: unknown,
): HoidEditorialClaimDependencyReviewReceiptBatchValidation {
  const manifest = validateHoidEditorialClaimDependencyReviewManifest(
    manifestInput,
    claimsInput,
    dependencyManifestInput,
  );
  if (manifest.status !== "valid") {
    return Object.freeze({
      status: "invalid",
      reason: "invalid-manifest",
      promotionAllowed: false,
      productionWritePerformed: false,
    });
  }
  if (!isPlainJsonData(receiptBatchInput)) {
    return Object.freeze({
      status: "invalid",
      reason: "invalid-receipt-batch",
      promotionAllowed: false,
      productionWritePerformed: false,
    });
  }
  const raw = exactDataRecord(receiptBatchInput, RECEIPT_BATCH_KEYS);
  const receipts = raw ? denseValues(raw.receipts, 0, MAX_PACKETS) : null;
  if (
    !raw ||
    raw.schemaVersion !== 1 ||
    raw.manifestFingerprint !== manifest.manifest.fingerprint ||
    !receipts
  ) return Object.freeze({
    status: "invalid",
    reason: "invalid-receipt-batch",
    promotionAllowed: false,
    productionWritePerformed: false,
  });

  const packetsById = new Map(manifest.packets.map(packet => [packet.packetId, packet] as const));
  const seen = new Set<string>();
  let approvedCount = 0;
  let revisionRequiredCount = 0;
  let rejectedCount = 0;

  for (const receipt of receipts) {
    const packetId = ownDataString(receipt, "packetId");
    if (!packetId || seen.has(packetId)) return Object.freeze({
      status: "invalid",
      reason: "unknown-or-duplicate-packet",
      promotionAllowed: false,
      productionWritePerformed: false,
    });
    const packet = packetsById.get(packetId);
    if (!packet) return Object.freeze({
      status: "invalid",
      reason: "unknown-or-duplicate-packet",
      promotionAllowed: false,
      productionWritePerformed: false,
    });
    seen.add(packetId);
    const validation = canonicalReceipt(packet, receipt);
    if (validation.status !== "valid") return Object.freeze({
      status: "invalid",
      reason: "receipt-validation-failed",
      promotionAllowed: false,
      productionWritePerformed: false,
    });
    if (validation.outcome === "approved-awaiting-source-promotion") approvedCount += 1;
    else if (validation.outcome === "revision-required") revisionRequiredCount += 1;
    else if (validation.outcome === "rejected") rejectedCount += 1;
  }

  const missingCount = manifest.packets.length - seen.size;
  if (missingCount > 0) return Object.freeze({
    status: "incomplete",
    approvedCount,
    revisionRequiredCount,
    rejectedCount,
    missingCount,
    promotionAllowed: false,
    productionWritePerformed: false,
  });
  if (revisionRequiredCount > 0 || rejectedCount > 0) return Object.freeze({
    status: "needs-revision",
    approvedCount,
    revisionRequiredCount,
    rejectedCount,
    missingCount: 0,
    promotionAllowed: false,
    productionWritePerformed: false,
  });
  return Object.freeze({
    status: "complete",
    approvedCount,
    revisionRequiredCount: 0,
    rejectedCount: 0,
    missingCount: 0,
    promotionAllowed: false,
    productionWritePerformed: false,
  });
}
