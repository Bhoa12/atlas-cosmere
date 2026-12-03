/**
 * Host-side publication lease for Hoid IA.
 *
 * This module does not retrieve sources or decide whether claims are true.
 * It prevents a previously authorized answer from being published against a
 * stale reading-progress/policy snapshot. The store must implement
 * compareAndPublish atomically (e.g. a DB transaction / CAS).
 */

export type Revision = string;

export interface ReleaseLease {
  readonly readerId: string;
  readonly progressRevision: Revision;
  readonly policyRevision: Revision;
  readonly evidenceSetDigest: string;
}

export interface PreparedAnswer {
  readonly answerId: string;
  readonly text: string;
  readonly lease: ReleaseLease;
}

export type PublishResult =
  | { readonly status: "published"; readonly answerId: string }
  | { readonly status: "stale" }
  | { readonly status: "rejected" };

export interface AtomicReleaseStore {
  /**
   * In one atomic operation, verify that current progress and policy revisions
   * equal the lease, verify the evidence digest is still approved, and publish.
   * Must not expose answer text on failure.
   */
  compareAndPublish(answer: PreparedAnswer): Promise<PublishResult>;
}

/** Fail closed on malformed or incomplete leases before touching the store. */
export function isValidReleaseLease(value: unknown): value is ReleaseLease {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return false;
  }

  const record = value as Record<string, unknown>;
  const keys = Object.keys(record).sort();
  const expected = [
    "evidenceSetDigest",
    "policyRevision",
    "progressRevision",
    "readerId",
  ];

  return (
    keys.length === expected.length &&
    keys.every((key, index) => key === expected[index]) &&
    expected.every((key) => typeof record[key] === "string" && record[key].length > 0)
  );
}

/**
 * Publish only through the store's atomic compare-and-publish boundary.
 * Exceptions are intentionally not converted to success; callers should
 * suppress delivery and surface a generic retryable failure.
 */
export async function publishWithLease(
  answer: PreparedAnswer,
  store: AtomicReleaseStore,
): Promise<PublishResult> {
  if (
    typeof answer !== "object" ||
    answer === null ||
    typeof answer.answerId !== "string" ||
    answer.answerId.length === 0 ||
    typeof answer.text !== "string" ||
    answer.text.length === 0 ||
    !isValidReleaseLease(answer.lease)
  ) {
    return { status: "rejected" };
  }

  return store.compareAndPublish(answer);
}
