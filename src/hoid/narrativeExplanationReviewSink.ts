import {
  buildHoidNarrativeExplanationReviewDocument,
  type HoidNarrativeExplanationDocumentResult,
  type HoidNarrativeExplanationDocument,
} from "./narrativeExplanationDocument";
import type { HoidNarrativeGraphReviewSink } from "./trustedNarrativeGraphAnswerBridge";
import type { HoidExactEvidenceAnswer } from "./exactUnitEvidenceRuntime";
import type {
  HoidTrustedAnswerBlockReason,
  HoidTrustedPresentationPermit,
} from "./trustedExactUnitAnswerHost";

/**
 * A presentation-only port. The application owns the actual reviewer UI;
 * this adapter supplies a validated, identifier-minimized document.
 */
export interface HoidNarrativeExplanationReviewPort {
  present(
    document: HoidNarrativeExplanationDocument,
    permit: HoidTrustedPresentationPermit,
  ): void;
  clear(reason: HoidTrustedAnswerBlockReason): void;
}

export type HoidNarrativeExplanationReviewSinkCreation =
  | Readonly<{
      status: "ready";
      sink: HoidNarrativeGraphReviewSink;
    }>
  | Readonly<{
      status: "unavailable";
      reason: "invalid-port";
    }>;

type DataRecord = Record<string, unknown>;
type BoundPort = Readonly<{
  present: (document: HoidNarrativeExplanationDocument, permit: HoidTrustedPresentationPermit) => unknown;
  clear: (reason: HoidTrustedAnswerBlockReason) => unknown;
}>;

const SINK_STATE = new WeakMap<object, BoundPort>();
const SINK_BRAND = new WeakSet<object>();
const PERMIT_KEYS = [
  "registryRevision",
  "registryFingerprint",
  "progressRevision",
  "progressFingerprint",
] as const;
const SHA256_PATTERN = /^[a-f0-9]{64}$/u;
const BLOCK_REASONS = new Set<HoidTrustedAnswerBlockReason>([
  "invalid-host",
  "context-reset",
  "invalid-prepared-answer",
  "trust-source-unavailable",
  "trust-checkpoint-unavailable",
  "trust-checkpoint-invalid",
  "registry-invalid",
  "registry-stale",
  "registry-rollback",
  "registry-equivocation",
  "trust-checkpoint-conflict",
  "signature-invalid",
  "claim-bundle-changed",
  "progress-unavailable",
  "progress-changed",
  "evidence-locked",
  "answer-unavailable",
  "presentation-sink-failed",
  "invalid-follow-up-capability",
  "follow-up-context-stale",
  "follow-up-in-progress",
]);

function exactRecord(
  value: unknown,
  allowed: readonly string[],
): DataRecord | null {
  try {
    if (value === null || typeof value !== "object" || Array.isArray(value)) return null;
    const prototype = Object.getPrototypeOf(value);
    if (prototype !== Object.prototype && prototype !== null) return null;
    const keys = Reflect.ownKeys(value);
    if (keys.length !== allowed.length ||
      keys.some(key => typeof key !== "string" || !allowed.includes(key))) return null;
    const output = Object.create(null) as DataRecord;
    for (const key of keys) {
      if (typeof key !== "string") return null;
      const descriptor = Object.getOwnPropertyDescriptor(value, key);
      if (!descriptor ||
        !Object.prototype.hasOwnProperty.call(descriptor, "value") ||
        descriptor.enumerable !== true) return null;
      output[key] = descriptor.value;
    }
    if (allowed.some(key => !Object.prototype.hasOwnProperty.call(output, key))) return null;
    return output;
  } catch {
    return null;
  }
}

function callableMethod(
  value: unknown,
  name: string,
): ((...args: never[]) => unknown) | null {
  try {
    if (value === null || typeof value !== "object" || Array.isArray(value)) return null;
    let current: object | null = value;
    for (let depth = 0; current && current !== Object.prototype && depth < 8; depth += 1) {
      const descriptor = Object.getOwnPropertyDescriptor(current, name);
      if (descriptor) {
        if (!Object.prototype.hasOwnProperty.call(descriptor, "value") ||
          typeof descriptor.value !== "function") return null;
        return (descriptor.value as (...args: never[]) => unknown).bind(value);
      }
      current = Object.getPrototypeOf(current) as object | null;
    }
    return null;
  } catch {
    return null;
  }
}

function canonicalPermit(value: unknown): HoidTrustedPresentationPermit | null {
  const record = exactRecord(value, PERMIT_KEYS);
  if (!record ||
    typeof record.registryRevision !== "number" ||
    !Number.isSafeInteger(record.registryRevision) ||
    record.registryRevision < 1 ||
    typeof record.progressRevision !== "number" ||
    !Number.isSafeInteger(record.progressRevision) ||
    record.progressRevision < 0 ||
    typeof record.registryFingerprint !== "string" ||
    !SHA256_PATTERN.test(record.registryFingerprint) ||
    typeof record.progressFingerprint !== "string" ||
    !SHA256_PATTERN.test(record.progressFingerprint)) return null;
  return Object.freeze({
    registryRevision: record.registryRevision,
    registryFingerprint: record.registryFingerprint,
    progressRevision: record.progressRevision,
    progressFingerprint: record.progressFingerprint,
  });
}

function clearPort(port: BoundPort, reason: HoidTrustedAnswerBlockReason): void {
  try {
    port.clear(reason);
  } catch {
    // A failed clear is contained; the trusted host still treats presentation as failed.
  }
}

/**
 * Adapt the bridge's reviewer-only sink to a structured document UI.
 *
 * The bridge/host must call presentReviewOnly only after exact-unit answer
 * preparation and presentation verification. This adapter validates shape
 * and formats; it is not an authorization boundary and cannot mint permits.
 */
export function createHoidNarrativeExplanationReviewSink(
  portInput: unknown,
): HoidNarrativeExplanationReviewSinkCreation {
  const present = callableMethod(portInput, "present");
  const clear = callableMethod(portInput, "clear");
  if (!present || !clear) {
    return Object.freeze({ status: "unavailable", reason: "invalid-port" });
  }

  const bound: BoundPort = Object.freeze({
    present: present as BoundPort["present"],
    clear: clear as BoundPort["clear"],
  });
  let sink: HoidNarrativeGraphReviewSink;
  sink = Object.freeze({
    presentReviewOnly(answer: HoidExactEvidenceAnswer, permit: HoidTrustedPresentationPermit): void {
      const state = SINK_STATE.get(sink as object);
      if (!state) return;
      const verifiedPermit = canonicalPermit(permit);
      if (!verifiedPermit) {
        clearPort(state, "invalid-prepared-answer");
        throw new Error("Trusted presentation permit is malformed");
      }

      const formatted: HoidNarrativeExplanationDocumentResult =
        buildHoidNarrativeExplanationReviewDocument(answer);
      if (formatted.status !== "ready") {
        clearPort(state, "answer-unavailable");
        throw new Error("Exact-unit answer cannot be formatted as a verified explanation");
      }

      try {
        state.present(formatted.document, verifiedPermit);
      } catch (error) {
        clearPort(state, "presentation-sink-failed");
        throw error;
      }
    },
    clear(reason: HoidTrustedAnswerBlockReason): void {
      const state = SINK_STATE.get(sink as object);
      if (!state) return;
      clearPort(state, BLOCK_REASONS.has(reason) ? reason : "invalid-prepared-answer");
    },
  });
  SINK_STATE.set(sink as object, bound);
  SINK_BRAND.add(sink as object);
  return Object.freeze({ status: "ready", sink });
}

/** True only for sinks created by this module in the current JS runtime. */
export function isHoidNarrativeExplanationReviewSink(
  value: unknown,
): value is HoidNarrativeGraphReviewSink {
  try {
    return value !== null && typeof value === "object" && SINK_BRAND.has(value as object);
  } catch {
    return false;
  }
}
