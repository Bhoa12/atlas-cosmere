/**
 * Runtime boundary for binding generated claims to host-approved evidence IDs.
 * This module contains no provider or source-retrieval dependencies.
 */
export type BoundClaim = Readonly<{
  claimId: string;
  text: string;
  evidenceIds: readonly string[];
}>;

export type ClaimBindingResult = Readonly<{
  accepted: readonly BoundClaim[];
  rejectedCount: number;
}>;

function ownDataValue(record: object, key: string): unknown {
  const descriptor = Object.getOwnPropertyDescriptor(record, key);
  return descriptor && "value" in descriptor ? descriptor.value : undefined;
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  if (value === null || typeof value !== "object" || Array.isArray(value)) return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

function readDenseStringArray(value: unknown): string[] | null {
  if (!Array.isArray(value)) return null;
  const length = value.length;
  if (!Number.isSafeInteger(length) || length < 1) return null;
  const result: string[] = [];
  for (let i = 0; i < length; i++) {
    const descriptor = Object.getOwnPropertyDescriptor(value, String(i));
    if (!descriptor || !("value" in descriptor) || typeof descriptor.value !== "string" || !descriptor.value) return null;
    result.push(descriptor.value);
  }
  if (Reflect.ownKeys(value).some(key => key !== "length" && (typeof key !== "string" || !/^(0|[1-9]\\d*)$/.test(key) || Number(key) >= length))) return null;
  return result;
}

/**
 * Keep only claims whose complete, non-empty evidence dependency set is a
 * subset of host-approved IDs. Malformed claims are rejected individually.
 * Call this after the provider response has been parsed into an untrusted value.
 */
function bindClaimsToApprovedEvidenceUnchecked(
  candidate: unknown,
  approvedEvidenceIds: ReadonlySet<string>,
): ClaimBindingResult {
  if (!Array.isArray(candidate)) return Object.freeze({ accepted: Object.freeze([]), rejectedCount: 1 });
  const accepted: BoundClaim[] = [];
  const seenClaimIds = new Set<string>();
  let rejectedCount = 0;

  for (let i = 0; i < candidate.length; i++) {
    const itemDescriptor = Object.getOwnPropertyDescriptor(candidate, String(i));
    if (!itemDescriptor || !("value" in itemDescriptor) || !isPlainRecord(itemDescriptor.value)) {
      rejectedCount++;
      continue;
    }
    const item = itemDescriptor.value;
    const claimId = ownDataValue(item, "claimId");
    const text = ownDataValue(item, "text");
    const evidenceIds = readDenseStringArray(ownDataValue(item, "evidenceIds"));
    const keys = Reflect.ownKeys(item);
    if (keys.some(key => typeof key !== "string" || !["claimId", "text", "evidenceIds"].includes(key)) ||
        typeof claimId !== "string" || !claimId || seenClaimIds.has(claimId) ||
        typeof text !== "string" || !text.trim() || !evidenceIds ||
        new Set(evidenceIds).size !== evidenceIds.length ||
        evidenceIds.some(id => !approvedEvidenceIds.has(id))) {
      rejectedCount++;
      continue;
    }
    seenClaimIds.add(claimId);
    accepted.push(Object.freeze({ claimId, text, evidenceIds: Object.freeze(evidenceIds) }));
  }

  return Object.freeze({ accepted: Object.freeze(accepted), rejectedCount });
}

/** Proxies/reflection traps are untrusted too: convert any inspection failure to fail-closed rejection. */
export function bindClaimsToApprovedEvidence(
  candidate: unknown,
  approvedEvidenceIds: ReadonlySet<string>,
): ClaimBindingResult {
  try {
    return bindClaimsToApprovedEvidenceUnchecked(candidate, approvedEvidenceIds);
  } catch {
    return Object.freeze({ accepted: Object.freeze([]), rejectedCount: 1 });
  }
}
