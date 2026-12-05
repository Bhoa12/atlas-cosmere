/**
 * Provider-neutral orchestration for a short-lived evidence decision.
 *
 * The host owns snapshot capture, authorization, freshness, and rendering.
 * Model/provider output is never itself an authorization decision.
 */
export type EvidenceDecisionSnapshot = Readonly<{
  requestId: string;
  generation: number;
  invalidationToken: string;
  expiresAt: number;
  approvedEvidence: readonly ApprovedEvidence[];
}>;

export type ApprovedEvidence = Readonly<{
  evidenceId: string;
  opaquePayload: unknown;
}>;

export type ProposedClaim = Readonly<{
  claimId: string;
  text: string;
  evidenceIds: readonly string[];
}>;

export type ProviderOutput = Readonly<{ claims: readonly ProposedClaim[] }>;
export type DecisionOutcome =
  | Readonly<{ status: "approved"; claims: readonly ProposedClaim[]; generation: number }>
  | Readonly<{ status: "partial"; claims: readonly ProposedClaim[]; generation: number }>
  | Readonly<{ status: "abstained"; reason: "no-supported-claims"; generation: number }>
  | Readonly<{ status: "retry-required" }>
  | Readonly<{ status: "blocked"; reason: "snapshot-invalid" | "empty-evidence" | "provider-failure" | "invalid-output" }>;

export interface EvidenceDecisionPorts {
  capture(requestId: string): Promise<EvidenceDecisionSnapshot | null>;
  /** Must verify provenance and spoiler policy against this exact snapshot. */
  authorize(snapshot: EvidenceDecisionSnapshot): Promise<readonly ApprovedEvidence[] | null>;
  generate(evidence: readonly ApprovedEvidence[], request: string): Promise<ProviderOutput>;
  /** Returns only claims whose complete evidence dependency set is valid. */
  verify(output: ProviderOutput, approvedEvidenceIds: ReadonlySet<string>): readonly ProposedClaim[] | null;
  isCurrent(snapshot: EvidenceDecisionSnapshot): Promise<boolean>;
  now(): number;
}

function isValidSnapshot(value: EvidenceDecisionSnapshot | null): value is EvidenceDecisionSnapshot {
  return !!value && typeof value.requestId === "string" && value.requestId.length > 0 &&
    Number.isSafeInteger(value.generation) && value.generation >= 0 &&
    typeof value.invalidationToken === "string" && value.invalidationToken.length > 0 &&
    Number.isFinite(value.expiresAt) && Array.isArray(value.approvedEvidence);
}

/**
 * Execute one decision attempt. The caller may retry only by starting a new
 * attempt, which captures and authorizes a fresh snapshot from the host.
 */
export async function executeEvidenceDecision(
  requestId: string,
  request: string,
  ports: EvidenceDecisionPorts,
): Promise<DecisionOutcome> {
  let snapshot: EvidenceDecisionSnapshot | null;
  try {
    snapshot = await ports.capture(requestId);
  } catch {
    return Object.freeze({ status: "blocked", reason: "snapshot-invalid" });
  }
  if (!isValidSnapshot(snapshot) || snapshot.requestId !== requestId || snapshot.expiresAt <= ports.now()) {
    return Object.freeze({ status: "blocked", reason: "snapshot-invalid" });
  }

  let approved: readonly ApprovedEvidence[] | null;
  try {
    approved = await ports.authorize(snapshot);
  } catch {
    return Object.freeze({ status: "blocked", reason: "snapshot-invalid" });
  }
  if (!approved || !Array.isArray(approved)) return Object.freeze({ status: "blocked", reason: "snapshot-invalid" });
  // An empty proof set must never be treated as permission to answer.
  if (approved.length === 0) return Object.freeze({ status: "blocked", reason: "empty-evidence" });

  const ids = new Set<string>();
  for (const item of approved) {
    if (!item || typeof item.evidenceId !== "string" || !item.evidenceId || ids.has(item.evidenceId)) {
      return Object.freeze({ status: "blocked", reason: "snapshot-invalid" });
    }
    ids.add(item.evidenceId);
  }

  let output: ProviderOutput;
  try {
    output = await ports.generate(approved, request);
  } catch {
    return Object.freeze({ status: "blocked", reason: "provider-failure" });
  }
  if (!output || !Array.isArray(output.claims)) {
    return Object.freeze({ status: "blocked", reason: "invalid-output" });
  }

  let verified: readonly ProposedClaim[] | null;
  try {
    verified = ports.verify(output, ids);
  } catch {
    return Object.freeze({ status: "blocked", reason: "invalid-output" });
  }
  if (!verified || !Array.isArray(verified)) return Object.freeze({ status: "blocked", reason: "invalid-output" });

  try {
    if (snapshot.expiresAt <= ports.now() || !(await ports.isCurrent(snapshot))) {
      return Object.freeze({ status: "retry-required" });
    }
  } catch {
    return Object.freeze({ status: "retry-required" });
  }

  const claims = Object.freeze([...verified]);
  if (claims.length === 0) {
    return Object.freeze({ status: "abstained", reason: "no-supported-claims", generation: snapshot.generation });
  }
  return Object.freeze({
    status: claims.length === output.claims.length ? "approved" : "partial",
    claims,
    generation: snapshot.generation,
  });
}
