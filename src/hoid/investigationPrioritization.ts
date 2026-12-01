import { fingerprintHoidInvestigationSubject } from "./investigationIdentity";
import { isHoidInvestigationCoverageProjection } from "./investigationCoverage";
import {
  getHoidInvestigationTopics,
  HOID_INVESTIGATION_DOMAINS,
  isHoidInvestigationDomain,
  isHoidInvestigationTopic,
  type HoidInvestigationDomain,
  type HoidInvestigationTopic,
} from "./investigationDomainTopics";

/** Explicit, request-local interest; this module never infers taste from prose. */
export type HoidInvestigationInterest = Readonly<{
  domain: HoidInvestigationDomain;
  topic: HoidInvestigationTopic;
  weight: number;
}>;

export type HoidInvestigationGapPriority = Readonly<{
  domain: HoidInvestigationDomain;
  topic: HoidInvestigationTopic;
  interestWeight: number;
  score: number;
  domainStatus: "unexplored" | "partial";
  reasonCodes: readonly ("explicit-interest" | "domain-unexplored" | "domain-partial")[];
}>;

/**
 * Priority-only output. It contains no narrative or evidence. A consumer must
 * obtain a fresh, progress-authorized evidence result before showing a
 * recommendation or opening a narrative explanation.
 */
export type HoidInvestigationPriorityPlanResult =
  | Readonly<{
      status: "ready";
      subjectFingerprint: string;
      stage: "priority-only";
      requiresEvidenceAuthorization: true;
      progressRevision: number;
      scopeFingerprint: string;
      items: readonly HoidInvestigationGapPriority[];
    }>
  | Readonly<{
      status: "unavailable";
      reason: "invalid-request" | "invalid-subject" | "subject-mismatch" | "invalid-coverage" | "invalid-interests" | "invalid-limit";
    }>;

type CanonicalDomainCoverage = Readonly<{
  domain: HoidInvestigationDomain;
  recordedTopics: readonly HoidInvestigationTopic[];
  remainingTopics: readonly HoidInvestigationTopic[];
  status: "unexplored" | "partial" | "explored";
}>;

type CanonicalCoverage = Readonly<{
  subjectFingerprint: string;
  progressRevision: number;
  scopeFingerprint: string;
  domains: readonly CanonicalDomainCoverage[];
}>;

const TRUSTED_PRIORITY_PLANS = new WeakSet<object>();
const SHA256 = /^[a-f0-9]{64}$/u;
const MAX_INTERESTS = 64;
const DEFAULT_LIMIT = 3;
const MAX_LIMIT = 5;

export function isHoidInvestigationPriorityPlan(
  value: unknown,
): value is Extract<HoidInvestigationPriorityPlanResult, { status: "ready" }> {
  return value !== null && typeof value === "object" && TRUSTED_PRIORITY_PLANS.has(value as object);
}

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
    if (
      keys.length < requiredKeys.length ||
      keys.length > allowed.size ||
      keys.some(key => typeof key !== "string" || !allowed.has(key))
    ) return null;

    const result = Object.create(null) as Record<string, unknown>;
    for (const key of keys) {
      if (typeof key !== "string") return null;
      const descriptor = Object.getOwnPropertyDescriptor(value, key);
      if (
        !descriptor ||
        !Object.prototype.hasOwnProperty.call(descriptor, "value") ||
        descriptor.enumerable !== true
      ) return null;
      result[key] = descriptor.value;
    }
    if (requiredKeys.some(key => !Object.prototype.hasOwnProperty.call(result, key))) return null;
    return result;
  } catch {
    return null;
  }
}

function denseArray(value: unknown, minimum: number, maximum: number): readonly unknown[] | null {
  try {
    if (
      !Array.isArray(value) ||
      value.length < minimum ||
      value.length > maximum ||
      Object.getPrototypeOf(value) !== Array.prototype
    ) return null;
    const keys = Reflect.ownKeys(value);
    if (keys.length !== value.length + 1 || !keys.includes("length")) return null;

    const result: unknown[] = [];
    for (let index = 0; index < value.length; index += 1) {
      const descriptor = Object.getOwnPropertyDescriptor(value, String(index));
      if (
        !descriptor ||
        !Object.prototype.hasOwnProperty.call(descriptor, "value") ||
        descriptor.enumerable !== true
      ) return null;
      result.push(descriptor.value);
    }
    for (const key of keys) {
      if (key === "length") continue;
      if (
        typeof key !== "string" ||
        !/^(0|[1-9][0-9]*)$/u.test(key) ||
        Number(key) >= value.length
      ) return null;
    }
    return Object.freeze(result);
  } catch {
    return null;
  }
}

function canonicalTopicSubset(
  value: unknown,
  domain: HoidInvestigationDomain,
): readonly HoidInvestigationTopic[] | null {
  const canonical = getHoidInvestigationTopics(domain);
  const values = denseArray(value, 0, canonical.length);
  if (!values) return null;

  const result: HoidInvestigationTopic[] = [];
  let previousIndex = -1;
  for (const item of values) {
    if (!isHoidInvestigationTopic(domain, item)) return null;
    const index = canonical.indexOf(item);
    if (index <= previousIndex) return null;
    previousIndex = index;
    result.push(item);
  }
  return Object.freeze(result);
}

function canonicalCoverage(value: unknown): CanonicalCoverage | null {
  const raw = exactRecord(value, ["status", "subjectFingerprint", "progressRevision", "scopeFingerprint", "coverage"]);
  if (
    !raw ||
    raw.status !== "ready" ||
    typeof raw.subjectFingerprint !== "string" ||
    !SHA256.test(raw.subjectFingerprint) ||
    typeof raw.progressRevision !== "number" ||
    !Number.isSafeInteger(raw.progressRevision) ||
    raw.progressRevision < 0 ||
    typeof raw.scopeFingerprint !== "string" ||
    !SHA256.test(raw.scopeFingerprint)
  ) return null;

  const rawDomains = denseArray(
    raw.coverage,
    HOID_INVESTIGATION_DOMAINS.length,
    HOID_INVESTIGATION_DOMAINS.length,
  );
  if (!rawDomains) return null;
  const domains: CanonicalDomainCoverage[] = [];

  for (let index = 0; index < HOID_INVESTIGATION_DOMAINS.length; index += 1) {
    const expectedDomain = HOID_INVESTIGATION_DOMAINS[index];
    const domain = exactRecord(
      rawDomains[index],
      ["domain", "recordedTopics", "remainingTopics", "status", "recordedCount", "topicCount"],
    );
    if (!domain || domain.domain !== expectedDomain) return null;

    const recordedTopics = canonicalTopicSubset(domain.recordedTopics, expectedDomain);
    const remainingTopics = canonicalTopicSubset(domain.remainingTopics, expectedDomain);
    const allTopics = getHoidInvestigationTopics(expectedDomain);
    if (!recordedTopics || !remainingTopics) return null;

    const recorded = new Set(recordedTopics);
    const remaining = new Set(remainingTopics);
    if (
      recorded.size !== recordedTopics.length ||
      remaining.size !== remainingTopics.length ||
      recordedTopics.some(topic => remaining.has(topic)) ||
      allTopics.some(topic => !recorded.has(topic) && !remaining.has(topic))
    ) return null;

    const expectedStatus = recordedTopics.length === 0
      ? "unexplored"
      : remainingTopics.length === 0
        ? "explored"
        : "partial";
    if (
      domain.status !== expectedStatus ||
      domain.recordedCount !== recordedTopics.length ||
      domain.topicCount !== allTopics.length
    ) return null;

    domains.push(Object.freeze({
      domain: expectedDomain,
      recordedTopics,
      remainingTopics,
      status: expectedStatus,
    }));
  }

  return Object.freeze({
    subjectFingerprint: raw.subjectFingerprint,
    progressRevision: raw.progressRevision,
    scopeFingerprint: raw.scopeFingerprint,
    domains: Object.freeze(domains),
  });
}

function canonicalInterests(value: unknown): readonly HoidInvestigationInterest[] | null {
  const values = denseArray(value, 0, MAX_INTERESTS);
  if (!values) return null;
  const result: HoidInvestigationInterest[] = [];
  const seen = new Set<string>();

  for (const item of values) {
    const raw = exactRecord(item, ["domain", "topic", "weight"]);
    if (
      !raw ||
      !isHoidInvestigationDomain(raw.domain) ||
      !isHoidInvestigationTopic(raw.domain, raw.topic) ||
      typeof raw.weight !== "number" ||
      !Number.isSafeInteger(raw.weight) ||
      raw.weight < 1 ||
      raw.weight > 5
    ) return null;
    const key = raw.domain + ":" + raw.topic;
    if (seen.has(key)) return null;
    seen.add(key);
    result.push(Object.freeze({
      domain: raw.domain,
      topic: raw.topic,
      weight: raw.weight,
    }));
  }
  return Object.freeze(result);
}

/**
 * Rank only explicitly interesting gaps in a validated coverage projection.
 * The output is not a user-facing recommendation: it has no source evidence
 * and must pass a separate evidence/authorization boundary before rendering.
 */
export function planHoidInvestigationGapPriorities(
  input: unknown,
): HoidInvestigationPriorityPlanResult {
  const request = exactRecord(input, ["coverage", "subjectLabel", "interests"], ["limit"]);
  if (!request) return Object.freeze({ status: "unavailable", reason: "invalid-request" });

  const subjectFingerprint = fingerprintHoidInvestigationSubject(request.subjectLabel);
  if (!subjectFingerprint) return Object.freeze({ status: "unavailable", reason: "invalid-subject" });

  if (!isHoidInvestigationCoverageProjection(request.coverage)) {
    return Object.freeze({ status: "unavailable", reason: "invalid-coverage" });
  }
  const coverage = canonicalCoverage(request.coverage);
  if (!coverage) return Object.freeze({ status: "unavailable", reason: "invalid-coverage" });
  if (coverage.subjectFingerprint !== subjectFingerprint) {
    return Object.freeze({ status: "unavailable", reason: "subject-mismatch" });
  }

  const interests = canonicalInterests(request.interests);
  if (!interests) return Object.freeze({ status: "unavailable", reason: "invalid-interests" });

  const limit = request.limit === undefined ? DEFAULT_LIMIT : request.limit;
  if (typeof limit !== "number" || !Number.isSafeInteger(limit) || limit < 1 || limit > MAX_LIMIT) {
    return Object.freeze({ status: "unavailable", reason: "invalid-limit" });
  }

  const coverageByDomain = new Map<HoidInvestigationDomain, CanonicalDomainCoverage>(
    coverage.domains.map(item => [item.domain, item] as const),
  );
  const domainOrder = new Map<HoidInvestigationDomain, number>(
    HOID_INVESTIGATION_DOMAINS.map((domain, index) => [domain, index] as const),
  );
  const topicOrder = new Map<string, number>();
  for (const domain of HOID_INVESTIGATION_DOMAINS) {
    getHoidInvestigationTopics(domain).forEach((topic, index) => {
      topicOrder.set(domain + ":" + topic, index);
    });
  }

  const items: HoidInvestigationGapPriority[] = [];
  for (const interest of interests) {
    const domainCoverage = coverageByDomain.get(interest.domain);
    if (!domainCoverage || !domainCoverage.remainingTopics.includes(interest.topic)) continue;

    const reasonCodes: ("explicit-interest" | "domain-unexplored" | "domain-partial")[] = [
      "explicit-interest",
    ];
    const domainStatus = domainCoverage.status === "unexplored" ? "unexplored" : "partial";
    if (domainStatus === "unexplored") reasonCodes.push("domain-unexplored");
    else reasonCodes.push("domain-partial");

    items.push(Object.freeze({
      domain: interest.domain,
      topic: interest.topic,
      interestWeight: interest.weight,
      score: interest.weight * 100 + (domainStatus === "unexplored" ? 20 : 0),
      domainStatus,
      reasonCodes: Object.freeze(reasonCodes),
    }));
  }

  items.sort((left, right) =>
    right.score - left.score ||
    (domainOrder.get(left.domain) ?? 0) - (domainOrder.get(right.domain) ?? 0) ||
    (topicOrder.get(left.domain + ":" + left.topic) ?? 0) -
      (topicOrder.get(right.domain + ":" + right.topic) ?? 0)
  );

  const plan = Object.freeze({
    status: "ready" as const,
    subjectFingerprint,
    stage: "priority-only" as const,
    requiresEvidenceAuthorization: true as const,
    progressRevision: coverage.progressRevision,
    scopeFingerprint: coverage.scopeFingerprint,
    items: Object.freeze(items.slice(0, limit)),
  });
  TRUSTED_PRIORITY_PLANS.add(plan);
  return plan;
}
