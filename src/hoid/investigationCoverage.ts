import { fingerprintHoidInvestigationScope, fingerprintHoidInvestigationSubject } from "./investigationIdentity";
import {
  HOID_INVESTIGATION_DOMAINS,
  getHoidInvestigationTopics,
  isHoidInvestigationDomain,
  isHoidInvestigationTopic,
  type HoidInvestigationDomain,
  type HoidInvestigationTopic,
} from "./investigationDomainTopics";
import {
  isHoidInvestigationHistoryEntry,
} from "./investigationSession";

export type HoidInvestigationDomainCoverage = Readonly<{
  domain: HoidInvestigationDomain;
  recordedTopics: readonly HoidInvestigationTopic[];
  remainingTopics: readonly HoidInvestigationTopic[];
  status: "unexplored" | "partial" | "explored";
  recordedCount: number;
  topicCount: number;
}>;

export type HoidInvestigationCoverageResult =
  | Readonly<{
      status: "ready";
      subjectFingerprint: string;
      progressRevision: number;
      scopeFingerprint: string;
      coverage: readonly HoidInvestigationDomainCoverage[];
    }>
  | Readonly<{
      status: "unavailable";
      reason: "invalid-request" | "invalid-subject" | "invalid-progress" | "invalid-scope" | "invalid-history";
    }>;

const TRUSTED_COVERAGE_PROJECTIONS = new WeakSet<object>();
const SHA256 = /^[a-f0-9]{64}$/u;
const MAX_HISTORY = 64;
const MAX_CITATIONS = 64;
export function isHoidInvestigationCoverageProjection(
  value: unknown,
): value is Extract<HoidInvestigationCoverageResult, { status: "ready" }> {
  return value !== null && typeof value === "object" && TRUSTED_COVERAGE_PROJECTIONS.has(value as object);
}

const HISTORY_KEYS = Object.freeze([
  "subjectFingerprint",
  "domain",
  "topic",
  "progressRevision",
  "progressFingerprint",
  "scopeFingerprint",
  "citationFingerprint",
  "citationCount",
  "sequence",
] as const);

function exactRecord(value: unknown, keys: readonly string[]): Record<string, unknown> | null {
  try {
    if (value === null || typeof value !== "object" || Array.isArray(value)) return null;
    const prototype = Object.getPrototypeOf(value);
    if (prototype !== Object.prototype && prototype !== null) return null;
    const ownKeys = Reflect.ownKeys(value);
    if (ownKeys.length !== keys.length) return null;

    const result = Object.create(null) as Record<string, unknown>;
    for (const key of ownKeys) {
      if (typeof key !== "string" || !keys.includes(key)) return null;
      const descriptor = Object.getOwnPropertyDescriptor(value, key);
      if (!descriptor || !Object.prototype.hasOwnProperty.call(descriptor, "value") || descriptor.enumerable !== true) {
        return null;
      }
      result[key] = descriptor.value;
    }
    return keys.every(key => Object.prototype.hasOwnProperty.call(result, key)) ? result : null;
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

    const result: unknown[] = [];
    for (let index = 0; index < value.length; index += 1) {
      const descriptor = Object.getOwnPropertyDescriptor(value, String(index));
      if (!descriptor || !Object.prototype.hasOwnProperty.call(descriptor, "value") || descriptor.enumerable !== true) {
        return null;
      }
      result.push(descriptor.value);
    }
    for (const key of keys) {
      if (key === "length") continue;
      if (typeof key !== "string" || !/^(0|[1-9][0-9]*)$/u.test(key) || Number(key) >= value.length) {
        return null;
      }
    }
    return Object.freeze(result);
  } catch {
    return null;
  }
}

function canonicalHistory(
  value: unknown,
  subjectFingerprint: string,
  progressRevision: number,
  progressFingerprint: string,
  scopeFingerprint: string,
): ReadonlySet<string> | null {
  const values = denseArray(value, MAX_HISTORY);
  if (!values) return null;

  const sequences = new Set<number>();
  const recordedTopics = new Set<string>();
  for (const raw of values) {
    if (!isHoidInvestigationHistoryEntry(raw)) return null;
    const entry = exactRecord(raw, HISTORY_KEYS);
    if (
      !entry ||
      typeof entry.subjectFingerprint !== "string" || !SHA256.test(entry.subjectFingerprint) ||
      !isHoidInvestigationDomain(entry.domain) ||
      !isHoidInvestigationTopic(entry.domain, entry.topic) ||
      typeof entry.progressRevision !== "number" || !Number.isSafeInteger(entry.progressRevision) || entry.progressRevision < 0 ||
      typeof entry.progressFingerprint !== "string" || !SHA256.test(entry.progressFingerprint) ||
      typeof entry.scopeFingerprint !== "string" || !SHA256.test(entry.scopeFingerprint) ||
      typeof entry.citationFingerprint !== "string" || !SHA256.test(entry.citationFingerprint) ||
      typeof entry.citationCount !== "number" || !Number.isSafeInteger(entry.citationCount) ||
      entry.citationCount < 1 || entry.citationCount > MAX_CITATIONS ||
      typeof entry.sequence !== "number" || !Number.isSafeInteger(entry.sequence) || entry.sequence < 1 ||
      sequences.has(entry.sequence)
    ) return null;
    sequences.add(entry.sequence);

    if (
      entry.subjectFingerprint !== subjectFingerprint ||
      entry.progressRevision !== progressRevision ||
      entry.progressFingerprint !== progressFingerprint ||
      entry.scopeFingerprint !== scopeFingerprint
    ) continue;

    const topicKey = entry.domain + ":" + entry.topic;
    if (recordedTopics.has(topicKey)) return null;
    recordedTopics.add(topicKey);
  }

  return recordedTopics;
}

/**
 * Projects metadata-only investigation history into topic coverage for one
 * subject and one exact progress/book scope. Recorded means that the local
 * session registered a completed investigation with canonical answer
 * citations; it does not assert that every fact in the topic is known or that
 * the citations semantically entail every sentence.
 *
 * The result contains no subject label, work IDs, chapter locators, evidence
 * IDs, citation digests, questions, answers or source text. It reports
 * coverage gaps only; ranking or recommending a gap remains the responsibility
 * of the progress- and evidence-authorized recommendation layer.
 */
export function planHoidInvestigationCoverage(input: unknown): HoidInvestigationCoverageResult {
  const request = exactRecord(input, [
    "subjectLabel",
    "history",
    "progressRevision",
    "progressFingerprint",
    "bookScope",
  ]);
  if (!request) return Object.freeze({ status: "unavailable", reason: "invalid-request" });

  const subjectFingerprint = fingerprintHoidInvestigationSubject(request.subjectLabel);
  if (!subjectFingerprint) return Object.freeze({ status: "unavailable", reason: "invalid-subject" });

  if (
    typeof request.progressRevision !== "number" ||
    !Number.isSafeInteger(request.progressRevision) ||
    request.progressRevision < 0 ||
    typeof request.progressFingerprint !== "string" ||
    !SHA256.test(request.progressFingerprint)
  ) return Object.freeze({ status: "unavailable", reason: "invalid-progress" });

  const scopeFingerprint = fingerprintHoidInvestigationScope(
    request.progressRevision,
    request.progressFingerprint,
    request.bookScope,
  );
  if (!scopeFingerprint) return Object.freeze({ status: "unavailable", reason: "invalid-scope" });

  const recordedTopics = canonicalHistory(
    request.history,
    subjectFingerprint,
    request.progressRevision,
    request.progressFingerprint,
    scopeFingerprint,
  );
  if (!recordedTopics) return Object.freeze({ status: "unavailable", reason: "invalid-history" });

  const coverage = HOID_INVESTIGATION_DOMAINS.map(domain => {
    const topics = getHoidInvestigationTopics(domain);
    const recorded = topics.filter(topic => recordedTopics.has(domain + ":" + topic));
    const remaining = topics.filter(topic => !recordedTopics.has(domain + ":" + topic));
    const status = recorded.length === 0
      ? "unexplored"
      : remaining.length === 0
        ? "explored"
        : "partial";
    return Object.freeze({
      domain,
      recordedTopics: Object.freeze([...recorded]),
      remainingTopics: Object.freeze([...remaining]),
      status,
      recordedCount: recorded.length,
      topicCount: topics.length,
    });
  });

  const projection = Object.freeze({
    status: "ready" as const,
    subjectFingerprint,
    progressRevision: request.progressRevision,
    scopeFingerprint,
    coverage: Object.freeze(coverage),
  });
  TRUSTED_COVERAGE_PROJECTIONS.add(projection);
  return projection;
}
