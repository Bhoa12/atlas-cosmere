import {
  isHoidClaimSelectionRequestSnapshot,
  type HoidClaimSelectionRequest,
} from "./selectionProtocol";

/**
 * Minimal transport context passed to provider-specific HTTP/SDK code.
 * It deliberately contains no reading progress, permissions or narrative state.
 */
export type HoidClaimSelectionTransportContext = Readonly<{
  signal: AbortSignal;
}>;

export type HoidClaimSelectionTransport = (
  request: HoidClaimSelectionRequest,
  context: HoidClaimSelectionTransportContext,
) => Promise<unknown>;

export interface HoidClaimSelectorAdapter {
  selectClaims(
    request: HoidClaimSelectionRequest,
    context: HoidClaimSelectionTransportContext,
  ): Promise<unknown>;
}

const REQUEST_KEYS = [
  "schemaVersion",
  "requestFingerprint",
  "question",
  "intent",
  "candidates",
  "selectionBudget",
] as const;

const BUDGET_KEYS = [
  "maxClaims",
  "maxEvidence",
  "maxWorks",
  "maxCharacters",
  "minimumWorks",
  "requireSegmentProvenance",
  "requireCrossWorkSegment",
] as const;

const CANDIDATE_KEYS = ["id", "text", "evidenceIds"] as const;
const FINGERPRINT_PATTERN = /^[a-f0-9]{64}$/;
const APPROVED_INTENTS = new Set(["explain", "recommend", "context"]);
const CLAIM_ID_PATTERN = /^[a-z0-9]+(?:[.-][a-z0-9]+)*$/;
const MAX_QUESTION_LENGTH = 4_000;
const MAX_CANDIDATES = 32;
const MAX_CLAIM_TEXT_LENGTH = 4_000;
const MAX_CANDIDATE_EVIDENCE_IDS = 32;

/**
 * Provider-bound prose must already be NFC and contain no control or format
 * characters. Reject instead of silently rewriting signed/editorial text so
 * the request fingerprint continues to identify the exact reviewed bytes.
 */
function isCanonicalProviderText(value: unknown, maximum: number): value is string {
  return typeof value === "string" &&
    value.length >= 1 &&
    value.length <= maximum &&
    value === value.trim() &&
    value === value.normalize("NFC") &&
    !/[\u0000-\u001F\u007F\p{Cf}]/u.test(value);
}

function hasExactFrozenDataProperties(
  value: unknown,
  expectedKeys: readonly string[],
): value is Record<string, unknown> {
  try {
    if (
      value === null ||
      typeof value !== "object" ||
      Array.isArray(value) ||
      !Object.isFrozen(value)
    ) return false;

    const prototype = Object.getPrototypeOf(value);
    // Accept plain records from another JS realm while rejecting class instances.
    if (prototype !== null && Object.getPrototypeOf(prototype) !== null) return false;

    const keys = Reflect.ownKeys(value);
    if (keys.length !== expectedKeys.length) return false;

    for (const key of keys) {
      if (typeof key !== "string" || !expectedKeys.includes(key)) return false;
      const descriptor = Object.getOwnPropertyDescriptor(value, key);
      if (
        !descriptor ||
        !Object.prototype.hasOwnProperty.call(descriptor, "value") ||
        descriptor.enumerable !== true
      ) return false;
    }

    for (const key of expectedKeys) {
      if (!Object.prototype.hasOwnProperty.call(value, key)) return false;
    }
    return true;
  } catch {
    return false;
  }
}

function isStandardArray(value: unknown): value is unknown[] {
  try {
    if (!Array.isArray(value)) return false;
    const arrayPrototype = Object.getPrototypeOf(value);
    if (arrayPrototype === null) return false;
    const objectPrototype = Object.getPrototypeOf(arrayPrototype);
    return objectPrototype !== null && Object.getPrototypeOf(objectPrototype) === null;
  } catch {
    return false;
  }
}

function isFrozenDenseStringArray(value: unknown): value is readonly string[] {
  try {
    if (!isStandardArray(value) || !Object.isFrozen(value)) return false;

    const keys = Reflect.ownKeys(value);
    if (keys.length !== value.length + 1 || !keys.includes("length")) return false;

    for (let index = 0; index < value.length; index += 1) {
      const descriptor = Object.getOwnPropertyDescriptor(value, String(index));
      if (
        !descriptor ||
        !Object.prototype.hasOwnProperty.call(descriptor, "value") ||
        descriptor.enumerable !== true ||
        typeof descriptor.value !== "string"
      ) return false;
    }

    for (const key of keys) {
      if (key === "length") continue;
      if (
        typeof key !== "string" ||
        !/^(0|[1-9][0-9]*)$/.test(key) ||
        Number(key) >= value.length
      ) return false;
    }
    return true;
  } catch {
    return false;
  }
}

/**
 * Only protocol-factory snapshots may cross this adapter boundary.
 * Exact keys prevent raw reading/progress fields from being forwarded.
 */
function isFrozenDenseUniqueEvidenceArray(value: unknown): value is readonly string[] {
  if (!isFrozenDenseStringArray(value) || value.length < 1 || value.length > MAX_CANDIDATE_EVIDENCE_IDS) {
    return false;
  }
  const seen = new Set<string>();
  for (const id of value) {
    if (!CLAIM_ID_PATTERN.test(id) || seen.has(id)) return false;
    seen.add(id);
  }
  return true;
}

export type HoidProviderSelectionSnapshotIssue =
  | "request-shape"
  | "request-origin"
  | "request-fields"
  | "budget-shape"
  | "budget-values"
  | "candidate-array"
  | "candidate-keys"
  | "candidate-descriptor"
  | "candidate-shape"
  | "candidate-values"
  | "candidate-extra-key";

/** Return a payload-free issue code so adapters can fail closed observably. */
export function inspectHoidProviderSelectionSnapshot(
  value: unknown,
): HoidProviderSelectionSnapshotIssue | null {
  if (!hasExactFrozenDataProperties(value, REQUEST_KEYS)) return "request-shape";

  const request = value;
  if (
    request.schemaVersion !== 1 ||
    typeof request.requestFingerprint !== "string" ||
    !FINGERPRINT_PATTERN.test(request.requestFingerprint) ||
    !isCanonicalProviderText(request.question, MAX_QUESTION_LENGTH) ||
    typeof request.intent !== "string" ||
    !APPROVED_INTENTS.has(request.intent)
  ) return "request-fields";

  if (!hasExactFrozenDataProperties(request.selectionBudget, BUDGET_KEYS)) {
    return "budget-shape";
  }

  const budget = request.selectionBudget;
  if (
    typeof budget.maxClaims !== "number" ||
    !Number.isSafeInteger(budget.maxClaims) ||
    budget.maxClaims < 1 ||
    budget.maxClaims > 12 ||
    typeof budget.maxEvidence !== "number" ||
    !Number.isSafeInteger(budget.maxEvidence) ||
    budget.maxEvidence < 1 ||
    budget.maxEvidence > 16 ||
    typeof budget.maxWorks !== "number" ||
    !Number.isSafeInteger(budget.maxWorks) ||
    budget.maxWorks < 1 ||
    budget.maxWorks > 4 ||
    typeof budget.maxCharacters !== "number" ||
    !Number.isSafeInteger(budget.maxCharacters) ||
    budget.maxCharacters < 1 ||
    budget.maxCharacters > 32_000 ||
    typeof budget.minimumWorks !== "number" ||
    !Number.isSafeInteger(budget.minimumWorks) ||
    budget.minimumWorks < 1 ||
    budget.minimumWorks > budget.maxWorks ||
    typeof budget.requireSegmentProvenance !== "boolean" ||
    typeof budget.requireCrossWorkSegment !== "boolean" ||
    (budget.requireCrossWorkSegment && (!budget.requireSegmentProvenance || budget.minimumWorks < 2))
  ) return "budget-values";

  const candidates = request.candidates;
  if (
    !isStandardArray(candidates) ||
    candidates.length < 1 ||
    candidates.length > MAX_CANDIDATES ||
    !Object.isFrozen(candidates)
  ) return "candidate-array";

  const candidateKeys = Reflect.ownKeys(candidates);
  if (candidateKeys.length !== candidates.length + 1 || !candidateKeys.includes("length")) {
    return "candidate-keys";
  }

  const seen = new Set<string>();
  for (let index = 0; index < candidates.length; index += 1) {
    const descriptor = Object.getOwnPropertyDescriptor(candidates, String(index));
    if (!descriptor || !Object.prototype.hasOwnProperty.call(descriptor, "value")) {
      return "candidate-descriptor";
    }
    const candidate = descriptor.value;
    if (!hasExactFrozenDataProperties(candidate, CANDIDATE_KEYS)) return "candidate-shape";

    if (
      typeof candidate.id !== "string" ||
      !CLAIM_ID_PATTERN.test(candidate.id) ||
      seen.has(candidate.id) ||
      !isCanonicalProviderText(candidate.text, MAX_CLAIM_TEXT_LENGTH) ||
      !isFrozenDenseUniqueEvidenceArray(candidate.evidenceIds)
    ) return "candidate-values";
    seen.add(candidate.id);
  }

  for (const key of candidateKeys) {
    if (key === "length") continue;
    if (
      typeof key !== "string" ||
      !/^(0|[1-9][0-9]*)$/.test(key) ||
      Number(key) >= candidates.length
    ) return "candidate-extra-key";
  }

  if (!isHoidClaimSelectionRequestSnapshot(value)) return "request-origin";
  return null;
}

export function isHoidProviderSelectionSnapshot(
  value: unknown,
): value is HoidClaimSelectionRequest {
  return inspectHoidProviderSelectionSnapshot(value) === null;
}

export type HoidProviderInvocationContextIssue =
  | "context-shape"
  | "signal-invalid";

export type HoidProviderInvocationContextInspection =
  | Readonly<{ status: "valid"; signal: AbortSignal; aborted: boolean }>
  | Readonly<{ status: "invalid"; issue: HoidProviderInvocationContextIssue }>;

/**
 * Accept only a frozen, closed invocation record containing a genuine
 * same-realm AbortSignal. Read the own data descriptor instead of evaluating
 * the signal property, so accessor-backed contexts are rejected without
 * running caller code.
 */
export function inspectHoidProviderInvocationContext(
  value: unknown,
): HoidProviderInvocationContextInspection {
  try {
    if (
      value === null ||
      typeof value !== "object" ||
      Array.isArray(value) ||
      !Object.isFrozen(value)
    ) return Object.freeze({ status: "invalid", issue: "context-shape" });

    const prototype = Object.getPrototypeOf(value);
    if (prototype !== null && prototype !== Object.prototype) {
      return Object.freeze({ status: "invalid", issue: "context-shape" });
    }

    const keys = Reflect.ownKeys(value);
    if (keys.length !== 1 || keys[0] !== "signal") {
      return Object.freeze({ status: "invalid", issue: "context-shape" });
    }

    const descriptor = Object.getOwnPropertyDescriptor(value, "signal");
    if (
      !descriptor ||
      !Object.prototype.hasOwnProperty.call(descriptor, "value") ||
      descriptor.enumerable !== true
    ) return Object.freeze({ status: "invalid", issue: "context-shape" });

    if (typeof AbortSignal === "undefined") {
      return Object.freeze({ status: "invalid", issue: "signal-invalid" });
    }
    const abortedGetter = Object.getOwnPropertyDescriptor(AbortSignal.prototype, "aborted")?.get;
    if (typeof abortedGetter !== "function") {
      return Object.freeze({ status: "invalid", issue: "signal-invalid" });
    }

    // The native getter performs the AbortSignal brand check and rejects
    // forged objects and proxies without consulting user-defined properties.
    const aborted = abortedGetter.call(descriptor.value);
    if (typeof aborted !== "boolean") {
      return Object.freeze({ status: "invalid", issue: "signal-invalid" });
    }

    return Object.freeze({
      status: "valid",
      signal: descriptor.value as AbortSignal,
      aborted,
    });
  } catch {
    return Object.freeze({ status: "invalid", issue: "signal-invalid" });
  }
}

function createAbortError(): Error {
  const error = new Error("Hoid provider dispatch was cancelled.");
  error.name = "AbortError";
  return error;
}

/**
 * Provider-neutral adapter factory.
 *
 * It validates the immutable, closed selection snapshot and re-checks the
 * invocation signal in the dispatch microtask. Provider-specific transports
 * receive only that snapshot plus the per-call AbortSignal.
 */
export function createHoidClaimSelectorAdapter(
  transport: HoidClaimSelectionTransport,
): HoidClaimSelectorAdapter {
  if (typeof transport !== "function") {
    throw new TypeError("A Hoid claim-selection transport is required.");
  }

  return Object.freeze({
    selectClaims(
      request: HoidClaimSelectionRequest,
      context: HoidClaimSelectionTransportContext,
    ): Promise<unknown> {
      return Promise.resolve().then(() => {
        const invocationContext = inspectHoidProviderInvocationContext(context);
        if (invocationContext.status !== "valid") {
          throw new TypeError("A frozen invocation context with a genuine AbortSignal is required (" + invocationContext.issue + ").");
        }
        if (invocationContext.aborted) throw createAbortError();
        const snapshotIssue = inspectHoidProviderSelectionSnapshot(request);
        if (snapshotIssue !== null) {
          throw new TypeError(`Only immutable Hoid selection snapshots may cross the provider boundary (${snapshotIssue}).`);
        }

        const transportContext = Object.freeze({ signal: invocationContext.signal });
        return transport(request, transportContext);
      });
    },
  });
}
