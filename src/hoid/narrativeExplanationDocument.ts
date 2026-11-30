import {
  validateHoidChapterReference,
  type HoidChapterReference,
} from "./chapterReference";
import type { HoidEditorialClaimAssertionKind } from "./editorialClaimDrafts";
import type { HoidExactEvidenceAnswer } from "./exactUnitEvidenceRuntime";

export type HoidNarrativeEpistemicClass =
  | "editorial-claim"
  | "interpretation"
  | "theory"
  | "unclassified";

export type HoidNarrativeExplanationCitation = Readonly<{
  bookId: string;
  chapterNumber: number;
  ordinal: number;
  labelAmbiguous: boolean;
}>;

export type HoidNarrativeExplanationSegment = Readonly<{
  text: string;
  assertionKind: HoidEditorialClaimAssertionKind | null;
  epistemicClass: HoidNarrativeEpistemicClass;
  citationIndexes: readonly number[];
}>;

export type HoidNarrativeExplanationSection = Readonly<{
  epistemicClass: HoidNarrativeEpistemicClass;
  segmentIndexes: readonly number[];
}>;

export type HoidNarrativeExplanationDocument = Readonly<{
  schemaVersion: 1;
  kind: "hoid-narrative-explanation-review-document";
  mode: "review-only";
  productionActivation: "not-activated";
  productionWritePerformed: false;
  text: string;
  segments: readonly HoidNarrativeExplanationSegment[];
  sections: readonly HoidNarrativeExplanationSection[];
  citations: readonly HoidNarrativeExplanationCitation[];
  counts: Readonly<{
    editorialClaims: number;
    interpretations: number;
    theories: number;
    unclassified: number;
    citations: number;
  }>;
}>;

export type HoidNarrativeExplanationDocumentResult =
  | Readonly<{ status: "ready"; document: HoidNarrativeExplanationDocument }>
  | Readonly<{
      status: "unavailable";
      reason:
        | "invalid-answer"
        | "invalid-segment"
        | "invalid-citation"
        | "incomplete-citation-coverage"
        | "inconsistent-citation"
        | "text-mismatch";
    }>;

type DataRecord = Record<string, unknown>;
type CanonicalCitation = Readonly<{
  evidenceId: string;
  source: HoidChapterReference;
  firstSafeAppearance: HoidChapterReference;
  unlock: HoidChapterReference;
}>;

type CanonicalSegment = Readonly<{
  claimId: string;
  text: string;
  assertionKind: HoidEditorialClaimAssertionKind | null;
  epistemicClass: HoidNarrativeEpistemicClass;
  evidenceIds: readonly string[];
  citations: readonly CanonicalCitation[];
}>;

const ANSWER_KEYS = [
  "text", "claimIds", "evidenceIds", "entityIds", "sources", "segments", "layout",
] as const;
const SEGMENT_KEYS = [
  "claimId", "text", "evidenceIds", "sources", "intent", "assertionKind",
] as const;
const CITATION_KEYS = ["evidenceId", "source", "firstSafeAppearance", "unlock"] as const;
const ID_PATTERN = /^[a-z0-9]+(?:[.-][a-z0-9]+)*$/u;
const ASSERTION_KINDS = new Set<HoidEditorialClaimAssertionKind>([
  "identity", "appearance", "ability", "limitation", "relationship",
  "event", "location", "interpretation", "theory",
]);
const SECTION_ORDER: readonly HoidNarrativeEpistemicClass[] = Object.freeze([
  "editorial-claim", "interpretation", "theory", "unclassified",
]);

function exactRecord(
  value: unknown,
  allowed: readonly string[],
  required: readonly string[] = allowed,
): DataRecord | null {
  try {
    if (value === null || typeof value !== "object" || Array.isArray(value)) return null;
    const prototype = Object.getPrototypeOf(value);
    if (prototype !== Object.prototype && prototype !== null) return null;
    const keys = Reflect.ownKeys(value);
    if (keys.some(key => typeof key !== "string" || !allowed.includes(key))) return null;
    const output = Object.create(null) as DataRecord;
    for (const key of keys) {
      if (typeof key !== "string") return null;
      const descriptor = Object.getOwnPropertyDescriptor(value, key);
      if (!descriptor || !Object.prototype.hasOwnProperty.call(descriptor, "value") ||
        descriptor.enumerable !== true) return null;
      output[key] = descriptor.value;
    }
    if (required.some(key => !Object.prototype.hasOwnProperty.call(output, key))) return null;
    return output;
  } catch {
    return null;
  }
}

function denseArray(value: unknown, maximum: number, minimum = 0): readonly unknown[] | null {
  try {
    if (!Array.isArray(value) || value.length < minimum || value.length > maximum ||
      Object.getPrototypeOf(value) !== Array.prototype) return null;
    const keys = Reflect.ownKeys(value);
    if (keys.length !== value.length + 1 || !keys.includes("length")) return null;
    const output: unknown[] = [];
    for (let index = 0; index < value.length; index += 1) {
      const descriptor = Object.getOwnPropertyDescriptor(value, String(index));
      if (!descriptor || !Object.prototype.hasOwnProperty.call(descriptor, "value") ||
        descriptor.enumerable !== true) return null;
      output.push(descriptor.value);
    }
    for (const key of keys) {
      if (key === "length") continue;
      if (typeof key !== "string" || !/^(0|[1-9][0-9]*)$/u.test(key) || Number(key) >= value.length) return null;
    }
    return Object.freeze(output);
  } catch {
    return null;
  }
}

function canonicalIds(value: unknown, maximum: number, minimum = 0): readonly string[] | null {
  const values = denseArray(value, maximum, minimum);
  if (!values || values.some(item => typeof item !== "string" ||
    item.length > 128 || !ID_PATTERN.test(item))) return null;
  const ids = values as string[];
  if (new Set(ids).size !== ids.length) return null;
  return Object.freeze([...ids].sort());
}

function canonicalReference(value: unknown): HoidChapterReference | null {
  const result = validateHoidChapterReference(value);
  return result.status === "valid" ? result.reference : null;
}

function canonicalCitation(value: unknown): CanonicalCitation | null {
  const record = exactRecord(value, CITATION_KEYS);
  if (!record || typeof record.evidenceId !== "string" ||
    !ID_PATTERN.test(record.evidenceId) || record.evidenceId.length > 128) return null;
  const source = canonicalReference(record.source);
  const firstSafeAppearance = canonicalReference(record.firstSafeAppearance);
  const unlock = canonicalReference(record.unlock);
  if (!source || !firstSafeAppearance || !unlock) return null;
  return Object.freeze({ evidenceId: record.evidenceId, source, firstSafeAppearance, unlock });
}

function sameReference(left: HoidChapterReference, right: HoidChapterReference): boolean {
  return left.identityFingerprint === right.identityFingerprint &&
    left.bookId === right.bookId && left.chapterNumber === right.chapterNumber &&
    left.ordinal === right.ordinal;
}

function sameCitation(left: CanonicalCitation, right: CanonicalCitation): boolean {
  return left.evidenceId === right.evidenceId &&
    sameReference(left.source, right.source) &&
    sameReference(left.firstSafeAppearance, right.firstSafeAppearance) &&
    sameReference(left.unlock, right.unlock);
}

function classify(
  assertionKind: HoidEditorialClaimAssertionKind | null,
): HoidNarrativeEpistemicClass {
  if (assertionKind === "theory") return "theory";
  if (assertionKind === "interpretation") return "interpretation";
  if (assertionKind === null) return "unclassified";
  return "editorial-claim";
}

function canonicalSegment(value: unknown): CanonicalSegment | null {
  const record = exactRecord(value, SEGMENT_KEYS, [
    "claimId", "text", "evidenceIds", "sources", "intent",
  ]);
  if (!record || typeof record.claimId !== "string" || !ID_PATTERN.test(record.claimId) ||
    typeof record.text !== "string" || record.text.length < 1 || record.text.length > 1_200 ||
    record.text !== record.text.trim() || record.intent !== "explain") return null;

  let assertionKind: HoidEditorialClaimAssertionKind | null = null;
  if (record.assertionKind !== undefined) {
    if (typeof record.assertionKind !== "string" ||
      !ASSERTION_KINDS.has(record.assertionKind as HoidEditorialClaimAssertionKind)) return null;
    assertionKind = record.assertionKind as HoidEditorialClaimAssertionKind;
  }

  const evidenceIds = canonicalIds(record.evidenceIds, 16, 1);
  const rawSources = denseArray(record.sources, 16, 1);
  if (!evidenceIds || !rawSources) return null;
  const citations = rawSources.map(canonicalCitation);
  if (citations.some(item => item === null)) return null;
  const canonicalCitations = citations as CanonicalCitation[];
  const citedIds = canonicalCitations.map(item => item.evidenceId).sort();
  if (citedIds.length !== evidenceIds.length ||
    citedIds.some((id, index) => id !== evidenceIds[index])) return null;

  return Object.freeze({
    claimId: record.claimId,
    text: record.text,
    assertionKind,
    epistemicClass: classify(assertionKind),
    evidenceIds,
    citations: Object.freeze(canonicalCitations),
  });
}

function citationKey(reference: HoidChapterReference): string {
  return [
    reference.bookId,
    String(reference.ordinal).padStart(8, "0"),
    String(reference.chapterNumber).padStart(8, "0"),
    reference.identityFingerprint,
  ].join("\u0000");
}

/**
 * Format an already-authorized exact-unit explanation for a reviewer UI.
 * This is a formatter, not an authorization boundary: callers must invoke it
 * only after the trusted answer host has accepted the answer and its permit.
 * It never creates prose or turns an interpretation/theory into a fact.
 */
export function buildHoidNarrativeExplanationReviewDocument(
  answerInput: unknown,
): HoidNarrativeExplanationDocumentResult {
  const answer = exactRecord(answerInput, ANSWER_KEYS);
  if (!answer || typeof answer.text !== "string" || answer.text.length < 1 ||
    answer.text.length > 18_000 || answer.text !== answer.text.trim() ||
    (answer.layout !== "plain" && answer.layout !== "grouped")) {
    return Object.freeze({ status: "unavailable", reason: "invalid-answer" });
  }

  const claimIds = canonicalIds(answer.claimIds, 12, 1);
  const evidenceIds = canonicalIds(answer.evidenceIds, 16, 1);
  const entityIds = canonicalIds(answer.entityIds, 16, 0);
  const rawSegments = denseArray(answer.segments, 12, 1);
  const rawSources = denseArray(answer.sources, 16, 1);
  if (!claimIds || !evidenceIds || !entityIds || !rawSegments || !rawSources ||
    rawSegments.length !== claimIds.length ||
    answer.layout !== (rawSegments.length > 1 ? "grouped" : "plain")) {
    return Object.freeze({ status: "unavailable", reason: "invalid-answer" });
  }

  const parsedSegments = rawSegments.map(canonicalSegment);
  if (parsedSegments.some(segment => segment === null)) {
    return Object.freeze({ status: "unavailable", reason: "invalid-segment" });
  }
  const segments = parsedSegments as CanonicalSegment[];
  const sortedSegments = [...segments].sort((left, right) =>
    left.claimId < right.claimId ? -1 : left.claimId > right.claimId ? 1 : 0
  );
  if (sortedSegments.some((segment, index) => segment.claimId !== claimIds[index]) ||
    segments.some((segment, index) => segment.claimId !== sortedSegments[index].claimId) ||
    answer.text !== sortedSegments.map(segment => segment.text).join("\n\n")) {
    return Object.freeze({ status: "unavailable", reason: "text-mismatch" });
  }

  const unionEvidenceIds = [...new Set(segments.flatMap(segment => [...segment.evidenceIds]))].sort();
  if (unionEvidenceIds.length !== evidenceIds.length ||
    unionEvidenceIds.some((id, index) => id !== evidenceIds[index])) {
    return Object.freeze({ status: "unavailable", reason: "incomplete-citation-coverage" });
  }

  const citationByEvidenceId = new Map<string, CanonicalCitation>();
  for (const segment of segments) {
    for (const citation of segment.citations) {
      const existing = citationByEvidenceId.get(citation.evidenceId);
      if (existing && !sameCitation(existing, citation)) {
        return Object.freeze({ status: "unavailable", reason: "inconsistent-citation" });
      }
      citationByEvidenceId.set(citation.evidenceId, citation);
    }
  }

  const globalCitations = rawSources.map(canonicalCitation);
  if (globalCitations.some(item => item === null)) {
    return Object.freeze({ status: "unavailable", reason: "invalid-citation" });
  }
  const globalById = new Map<string, CanonicalCitation>();
  for (const citation of globalCitations as CanonicalCitation[]) {
    const existing = globalById.get(citation.evidenceId);
    if (existing && !sameCitation(existing, citation)) {
      return Object.freeze({ status: "unavailable", reason: "inconsistent-citation" });
    }
    globalById.set(citation.evidenceId, citation);
  }
  if (globalById.size !== evidenceIds.length ||
    evidenceIds.some(id => !citationByEvidenceId.has(id) || !globalById.has(id))) {
    return Object.freeze({ status: "unavailable", reason: "incomplete-citation-coverage" });
  }
  for (const id of evidenceIds) {
    const segmentCitation = citationByEvidenceId.get(id)!;
    const globalCitation = globalById.get(id)!;
    if (!sameCitation(segmentCitation, globalCitation)) {
      return Object.freeze({ status: "unavailable", reason: "inconsistent-citation" });
    }
  }

  const uniqueReferences = new Map<string, HoidChapterReference>();
  for (const citation of citationByEvidenceId.values()) {
    uniqueReferences.set(citationKey(citation.source), citation.source);
  }
  const orderedReferences = [...uniqueReferences.values()].sort((left, right) => {
    const leftKey = citationKey(left);
    const rightKey = citationKey(right);
    return leftKey < rightKey ? -1 : leftKey > rightKey ? 1 : 0;
  });
  const citationIndexByKey = new Map<string, number>();
  const citations: HoidNarrativeExplanationCitation[] = orderedReferences.map((reference, index) => {
    citationIndexByKey.set(citationKey(reference), index);
    return Object.freeze({
      bookId: reference.bookId,
      chapterNumber: reference.chapterNumber,
      ordinal: reference.ordinal,
      labelAmbiguous: reference.labelAmbiguous,
    });
  });

  const renderedSegments: HoidNarrativeExplanationSegment[] = segments.map(segment => {
    const indexes = [...new Set(segment.citations.map(citation =>
      citationIndexByKey.get(citationKey(citation.source))
    ))].filter((index): index is number => typeof index === "number").sort((a, b) => a - b);
    return Object.freeze({
      text: segment.text,
      assertionKind: segment.assertionKind,
      epistemicClass: segment.epistemicClass,
      citationIndexes: Object.freeze(indexes),
    });
  });

  const sections: HoidNarrativeExplanationSection[] = [];
  for (const epistemicClass of SECTION_ORDER) {
    const segmentIndexes = renderedSegments.flatMap((segment, index) =>
      segment.epistemicClass === epistemicClass ? [index] : []
    );
    if (segmentIndexes.length > 0) {
      sections.push(Object.freeze({
        epistemicClass,
        segmentIndexes: Object.freeze(segmentIndexes),
      }));
    }
  }

  const counts = Object.freeze({
    editorialClaims: renderedSegments.filter(segment => segment.epistemicClass === "editorial-claim").length,
    interpretations: renderedSegments.filter(segment => segment.epistemicClass === "interpretation").length,
    theories: renderedSegments.filter(segment => segment.epistemicClass === "theory").length,
    unclassified: renderedSegments.filter(segment => segment.epistemicClass === "unclassified").length,
    citations: citations.length,
  });

  return Object.freeze({
    status: "ready",
    document: Object.freeze({
      schemaVersion: 1,
      kind: "hoid-narrative-explanation-review-document",
      mode: "review-only",
      productionActivation: "not-activated",
      productionWritePerformed: false,
      text: answer.text,
      segments: Object.freeze(renderedSegments),
      sections: Object.freeze(sections),
      citations: Object.freeze(citations),
      counts,
    }),
  });
}
