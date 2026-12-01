import {
  isHoidInvestigationCoverageProjection,
  type HoidInvestigationCoverageResult,
} from "./investigationCoverage";
import {
  isHoidInvestigationPriorityPlan,
  type HoidInvestigationPriorityPlanResult,
} from "./investigationPrioritization";
import {
  isHoidInvestigationRecommendationResult,
  type HoidInvestigationRecommendationResult,
} from "./investigationRecommendationBridge";
import type {
  HoidInvestigationDomain,
  HoidInvestigationTopic,
} from "./investigationDomainTopics";
import type { HoidEvidenceCitation } from "./evidenceScope";

export type HoidInvestigationRecommendationRationaleItem = Readonly<{
  domain: HoidInvestigationDomain;
  topic: HoidInvestigationTopic;
  selection: Readonly<{
    interestWeight: number;
    score: number;
    reasonCodes: readonly ("explicit-interest" | "domain-unexplored" | "domain-partial")[];
  }>;
  priorExploration: Readonly<{
    status: "unexplored" | "partial";
    recordedTopics: readonly HoidInvestigationTopic[];
    remainingTopics: readonly HoidInvestigationTopic[];
    recordedCount: number;
    remainingCount: number;
    topicCount: number;
  }>;
  evidence: Readonly<{
    claimId: string;
    evidenceIds: readonly string[];
    sources: readonly HoidEvidenceCitation[];
  }>;
}>;

export type HoidInvestigationRecommendationRationaleResult =
  | Readonly<{
      status: "ready";
      stage: "rationale-only";
      progressRevision: number;
      scopeFingerprint: string;
      items: readonly HoidInvestigationRecommendationRationaleItem[];
    }>
  | Readonly<{
      status: "unavailable";
      reason:
        | "invalid-request"
        | "invalid-coverage"
        | "invalid-plan"
        | "invalid-recommendations"
        | "stale-context"
        | "recommendation-plan-mismatch";
    }>;

const TRUSTED_RATIONALES = new WeakSet<object>();

/** Only rationale projections produced from matching local, branded inputs are accepted. */
export function isHoidInvestigationRecommendationRationale(
  value: unknown,
): value is Extract<HoidInvestigationRecommendationRationaleResult, { status: "ready" }> {
  return value !== null && typeof value === "object" && TRUSTED_RATIONALES.has(value as object);
}

function exactRecord(value: unknown, requiredKeys: readonly string[]): Record<string, unknown> | null {
  try {
    if (value === null || typeof value !== "object" || Array.isArray(value)) return null;
    const prototype = Object.getPrototypeOf(value);
    if (prototype !== Object.prototype && prototype !== null) return null;
    const keys = Reflect.ownKeys(value);
    if (keys.length !== requiredKeys.length || keys.some(key =>
      typeof key !== "string" || !requiredKeys.includes(key)
    )) return null;

    const result = Object.create(null) as Record<string, unknown>;
    for (const key of keys) {
      if (typeof key !== "string") return null;
      const descriptor = Object.getOwnPropertyDescriptor(value, key);
      if (!descriptor ||
          !Object.prototype.hasOwnProperty.call(descriptor, "value") ||
          descriptor.enumerable !== true) return null;
      result[key] = descriptor.value;
    }
    return requiredKeys.every(key => Object.prototype.hasOwnProperty.call(result, key)) ? result : null;
  } catch {
    return null;
  }
}

function sameStrings(left: readonly string[], right: readonly string[]): boolean {
  return left.length === right.length && left.every((value, index) => value === right[index]);
}

function sameTopics(
  left: readonly HoidInvestigationTopic[],
  right: readonly HoidInvestigationTopic[],
): boolean {
  return left.length === right.length && left.every((value, index) => value === right[index]);
}

/**
 * Builds deterministic, structured explanations for already-authorized
 * recommendations. It never writes prose or infers facts: the explanation
 * reports the explicit interest signal, the exact topic coverage that
 * motivated the priority, and the evidence already authorized by the bridge.
 *
 * Inputs are process-local branded projections. Serialization intentionally
 * drops their WeakSet identity and therefore cannot be used to restore
 * recommendation authority in another process or conversation.
 */
export function buildHoidInvestigationRecommendationRationales(
  input: unknown,
): HoidInvestigationRecommendationRationaleResult {
  const request = exactRecord(input, ["coverage", "plan", "recommendations"]);
  if (!request) return Object.freeze({ status: "unavailable", reason: "invalid-request" });

  if (!isHoidInvestigationCoverageProjection(request.coverage)) {
    return Object.freeze({ status: "unavailable", reason: "invalid-coverage" });
  }
  if (!isHoidInvestigationPriorityPlan(request.plan)) {
    return Object.freeze({ status: "unavailable", reason: "invalid-plan" });
  }
  if (!isHoidInvestigationRecommendationResult(request.recommendations)) {
    return Object.freeze({ status: "unavailable", reason: "invalid-recommendations" });
  }

  const coverage = request.coverage as Extract<HoidInvestigationCoverageResult, { status: "ready" }>;
  const plan = request.plan as Extract<HoidInvestigationPriorityPlanResult, { status: "ready" }>;
  const recommendations = request.recommendations as Extract<
    HoidInvestigationRecommendationResult,
    { status: "ready" }
  >;

  if (
    coverage.subjectFingerprint !== plan.subjectFingerprint ||
    coverage.progressRevision !== plan.progressRevision ||
    coverage.scopeFingerprint !== plan.scopeFingerprint ||
    recommendations.progressRevision !== plan.progressRevision ||
    recommendations.scopeFingerprint !== plan.scopeFingerprint
  ) {
    return Object.freeze({ status: "unavailable", reason: "stale-context" });
  }

  const priorityByTopic = new Map<string, (typeof plan.items)[number]>();
  for (const priority of plan.items) {
    const key = priority.domain + "\n" + priority.topic;
    if (priorityByTopic.has(key)) {
      return Object.freeze({ status: "unavailable", reason: "recommendation-plan-mismatch" });
    }
    priorityByTopic.set(key, priority);
  }

  const items: HoidInvestigationRecommendationRationaleItem[] = [];
  const seenRecommendations = new Set<string>();

  for (const recommendation of recommendations.items) {
    const key = recommendation.domain + "\n" + recommendation.topic;
    if (seenRecommendations.has(key)) {
      return Object.freeze({ status: "unavailable", reason: "recommendation-plan-mismatch" });
    }
    seenRecommendations.add(key);

    const priority = priorityByTopic.get(key);
    const domainCoverage = coverage.coverage.find(item => item.domain === recommendation.domain);
    if (!priority || !domainCoverage) {
      return Object.freeze({ status: "unavailable", reason: "recommendation-plan-mismatch" });
    }

    const expectedStatus = domainCoverage.status === "unexplored" ? "unexplored" : "partial";
    const expectedReasonCodes = expectedStatus === "unexplored"
      ? ["explicit-interest", "domain-unexplored"] as const
      : ["explicit-interest", "domain-partial"] as const;
    const expectedScore = priority.interestWeight * 100 + (expectedStatus === "unexplored" ? 20 : 0);

    if (
      domainCoverage.status === "explored" ||
      !domainCoverage.remainingTopics.includes(recommendation.topic) ||
      domainCoverage.recordedTopics.includes(recommendation.topic) ||
      priority.domainStatus !== expectedStatus ||
      priority.score !== expectedScore ||
      !sameStrings(priority.reasonCodes, expectedReasonCodes) ||
      recommendation.score !== priority.score ||
      recommendation.reasonCodes.length !== priority.reasonCodes.length ||
      !sameStrings(recommendation.reasonCodes, priority.reasonCodes) ||
      recommendation.evidenceIds.length < 1 ||
      recommendation.evidenceIds.length !== recommendation.sources.length ||
      !sameStrings(
        recommendation.evidenceIds,
        recommendation.sources.map(source => source.evidenceId),
      )
    ) {
      return Object.freeze({ status: "unavailable", reason: "recommendation-plan-mismatch" });
    }

    items.push(Object.freeze({
      domain: recommendation.domain,
      topic: recommendation.topic,
      selection: Object.freeze({
        interestWeight: priority.interestWeight,
        score: priority.score,
        reasonCodes: Object.freeze([...priority.reasonCodes]),
      }),
      priorExploration: Object.freeze({
        status: expectedStatus,
        recordedTopics: Object.freeze([...domainCoverage.recordedTopics]),
        remainingTopics: Object.freeze([...domainCoverage.remainingTopics]),
        recordedCount: domainCoverage.recordedCount,
        remainingCount: domainCoverage.remainingTopics.length,
        topicCount: domainCoverage.topicCount,
      }),
      evidence: Object.freeze({
        claimId: recommendation.claimId,
        evidenceIds: Object.freeze([...recommendation.evidenceIds]),
        sources: Object.freeze([...recommendation.sources]),
      }),
    }));
  }

  const result = Object.freeze({
    status: "ready" as const,
    stage: "rationale-only" as const,
    progressRevision: plan.progressRevision,
    scopeFingerprint: plan.scopeFingerprint,
    items: Object.freeze(items),
  });
  TRUSTED_RATIONALES.add(result);
  return result;
}
