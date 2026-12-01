import { canonicalizeHoidAnswerBookScope } from "./answerScope";
import { HOID_SOURCE_BIBLIOGRAPHY } from "./bibliography";
import { resolveHoidChapterIdentityInManifest } from "./chapterIdentity";
import type { HoidDisplayCitation } from "./answerDisplayProjection";
import { getHoidReadingManifest } from "./readingManifest";
import type { HoidCharacterEvolutionDimension } from "./entityEvolutionExplanationIntent";
import {
  isHoidInvestigationDomain,
  isHoidInvestigationTopic,
  type HoidInvestigationDomain,
  type HoidInvestigationTopic,
} from "./investigationDomainTopics";
import {
  fingerprintHoidInvestigationScope,
  fingerprintHoidInvestigationSubject,
} from "./investigationIdentity";
import { sha256Hex } from "./sha256";

export type { HoidInvestigationDomain, HoidInvestigationTopic } from "./investigationDomainTopics";



export type HoidInvestigationTurnTicket = Readonly<{
  epoch: number;
  /** Session-local cancellation; never persisted or sent to a provider. */
  signal: AbortSignal;
}>;

export type HoidInvestigationHistoryEntry = Readonly<{
  /** A one-way lookup key for the canonical subject label; the label itself is never retained. */
  subjectFingerprint: string;
  domain: HoidInvestigationDomain;
  topic: HoidInvestigationTopic;
  progressRevision: number;
  progressFingerprint: string;
  scopeFingerprint: string;
  /** Digest of canonical, edition-bound citations shown by the completed answer. */
  citationFingerprint: string;
  /** Number of distinct canonical citations represented by citationFingerprint. */
  citationCount: number;
  sequence: number;
}>;

export type HoidInvestigationSuggestionLike =
  | Readonly<{
      dimension: HoidCharacterEvolutionDimension;
      question: string;
      citations: readonly unknown[];
    }>
  | Readonly<{
      topic: HoidInvestigationTopic;
      question: string;
      citations: readonly unknown[];
    }>;

export type HoidInvestigationSession = Readonly<{
  /** Starts a new request owner while retaining completed entries for this screen session. */
  begin(): HoidInvestigationTurnTicket;
  /** Checks the exact in-memory ticket identity and its non-aborted lifetime. */
  isCurrent(ticket: unknown): ticket is HoidInvestigationTurnTicket;
  /** Aborts and invalidates the active investigation without clearing completed history. */
  cancelCurrent(): boolean;
  /** Records only a completed, progress-validated investigation with canonical answer citations. */
  recordCompleted(ticket: unknown, input: unknown): boolean;
  /** Checks whether one domain/topic pair has already been investigated in the exact same scope. */
  hasCompleted(input: unknown): boolean;
  /** Removes completed topics for this subject and exact reading scope. */
  filterSuggestions<T extends HoidInvestigationSuggestionLike>(
    ticket: unknown,
    input: unknown,
  ): readonly T[];
  /** Returns metadata only; subject labels and question text are never retained. */
  getHistory(): readonly HoidInvestigationHistoryEntry[];
  /** Clears the session and invalidates every outstanding ticket. */
  reset(): void;
}>;

const SHA256_PATTERN = /^[a-f0-9]{64}$/u;
const MAX_QUESTION_LENGTH = 4_000;
const MAX_SUGGESTIONS = 8;
const MAX_CITATIONS = 64;
export const HOID_INVESTIGATION_SESSION_LIMIT = 64;

const INVESTIGATION_HISTORY_ENTRIES = new WeakSet<object>();

/** Only entries emitted by the local investigation session are accepted as memory. */
export function isHoidInvestigationHistoryEntry(
  value: unknown,
): value is HoidInvestigationHistoryEntry {
  return value !== null && typeof value === "object" &&
    INVESTIGATION_HISTORY_ENTRIES.has(value as object);
}

function exactRecord(
  value: unknown,
  expectedKeys: readonly string[],
  requiredKeys: readonly string[] = expectedKeys,
): Record<string, unknown> | null {
  try {
    if (value === null || typeof value !== "object" || Array.isArray(value)) return null;
    const prototype = Object.getPrototypeOf(value);
    if (prototype !== Object.prototype && prototype !== null) return null;
    const keys = Reflect.ownKeys(value);
    if (keys.length < requiredKeys.length || keys.length > expectedKeys.length) return null;

    const result = Object.create(null) as Record<string, unknown>;
    for (const key of keys) {
      if (typeof key !== "string" || !expectedKeys.includes(key)) return null;
      const descriptor = Object.getOwnPropertyDescriptor(value, key);
      if (
        !descriptor ||
        !Object.prototype.hasOwnProperty.call(descriptor, "value") ||
        descriptor.enumerable !== true
      ) return null;
      result[key] = descriptor.value;
    }
    for (const key of requiredKeys) {
      if (!Object.prototype.hasOwnProperty.call(result, key)) return null;
    }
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

function validText(value: unknown, maximum: number): value is string {
  return typeof value === "string" &&
    value === value.trim() &&
    value.length >= 1 &&
    value.length <= maximum &&
    !/[\u0000-\u001F\u007F\p{Cf}]/u.test(value);
}

function canonicalTopic(
  value: unknown,
  domain: HoidInvestigationDomain,
): value is HoidInvestigationTopic {
  return isHoidInvestigationTopic(domain, value);
}

function canonicalSubjectFingerprint(value: unknown): string | null {
  return fingerprintHoidInvestigationSubject(value);
}

type CanonicalInvestigationContext = Readonly<{
  subjectFingerprint: string;
  domain: HoidInvestigationDomain;
  progressRevision: number;
  progressFingerprint: string;
  scopeFingerprint: string;
  bookScope: NonNullable<ReturnType<typeof canonicalizeHoidAnswerBookScope>>;
}>;

function canonicalContext(value: unknown): CanonicalInvestigationContext | null {
  const raw = exactRecord(
    value,
    ["subjectLabel", "progressRevision", "progressFingerprint", "bookScope", "domain"],
    ["subjectLabel", "progressRevision", "progressFingerprint", "bookScope"],
  );
  if (
    !raw ||
    typeof raw.progressRevision !== "number" ||
    !Number.isSafeInteger(raw.progressRevision) ||
    raw.progressRevision < 0 ||
    typeof raw.progressFingerprint !== "string" ||
    !SHA256_PATTERN.test(raw.progressFingerprint)
  ) return null;

  const domain = raw.domain === undefined ? "character-evolution" : raw.domain;
  if (!isHoidInvestigationDomain(domain)) return null;
  const subjectFingerprint = canonicalSubjectFingerprint(raw.subjectLabel);
  const bookScope = canonicalizeHoidAnswerBookScope(raw.bookScope);
  if (!subjectFingerprint || !bookScope) return null;

  const scopeFingerprint = fingerprintHoidInvestigationScope(
    raw.progressRevision,
    raw.progressFingerprint,
    bookScope,
  );
  if (!scopeFingerprint) return null;

  return Object.freeze({
    subjectFingerprint,
    domain,
    progressRevision: raw.progressRevision,
    progressFingerprint: raw.progressFingerprint,
    scopeFingerprint,
    bookScope,
  });
}

function citationKey(citation: HoidDisplayCitation): string {
  return JSON.stringify([citation.sourceBookId, citation.chapterOrdinal, citation.chapter]);
}

function canonicalDisplayCitation(
  value: unknown,
  bookScope: NonNullable<ReturnType<typeof canonicalizeHoidAnswerBookScope>>,
): HoidDisplayCitation | null {
  const raw = exactRecord(value, [
    "sourceBookId", "title", "chapter", "chapterOrdinal", "chapterLabelAmbiguous",
  ]);
  if (!raw ||
      typeof raw.sourceBookId !== "string" ||
      typeof raw.title !== "string" ||
      typeof raw.chapter !== "number" || !Number.isSafeInteger(raw.chapter) || raw.chapter < 1 ||
      typeof raw.chapterOrdinal !== "number" || !Number.isSafeInteger(raw.chapterOrdinal) || raw.chapterOrdinal < 1 ||
      typeof raw.chapterLabelAmbiguous !== "boolean" ||
      !bookScope.bookIds.includes(raw.sourceBookId)) return null;

  const work = HOID_SOURCE_BIBLIOGRAPHY.find(item => item.id === raw.sourceBookId);
  if (!work || work.title !== raw.title) return null;
  const manifestResult = getHoidReadingManifest(raw.sourceBookId);
  if (manifestResult.status !== "ready") return null;
  const unit = manifestResult.manifest.units.find(item =>
    item.ordinal === raw.chapterOrdinal && item.chapterNumber === raw.chapter &&
    typeof item.locatorId === "string" && item.locatorId.length > 0
  );
  if (!unit?.locatorId) return null;
  const identity = resolveHoidChapterIdentityInManifest(manifestResult.manifest, {
    chapterNumber: raw.chapter,
    unitId: unit.id,
    locatorId: unit.locatorId,
  });
  if (identity.status !== "resolved" ||
      identity.identity.ordinal !== raw.chapterOrdinal ||
      raw.chapterLabelAmbiguous !== manifestResult.manifest.ambiguousChapterNumbers.includes(raw.chapter)) {
    return null;
  }

  return Object.freeze({
    sourceBookId: raw.sourceBookId,
    title: raw.title,
    chapter: raw.chapter,
    chapterOrdinal: raw.chapterOrdinal,
    chapterLabelAmbiguous: raw.chapterLabelAmbiguous,
  });
}

function canonicalDisplayCitations(
  value: unknown,
  bookScope: NonNullable<ReturnType<typeof canonicalizeHoidAnswerBookScope>>,
  minimum: number,
  maximum: number,
): readonly HoidDisplayCitation[] | null {
  const values = denseArray(value, minimum, maximum);
  if (!values) return null;
  const result: HoidDisplayCitation[] = [];
  const seen = new Set<string>();
  for (const value of values) {
    const citation = canonicalDisplayCitation(value, bookScope);
    if (!citation) return null;
    const key = citationKey(citation);
    if (!seen.has(key)) {
      seen.add(key);
      result.push(citation);
    }
  }
  return Object.freeze(result);
}

function sameEntryContext(
  entry: HoidInvestigationHistoryEntry,
  context: CanonicalInvestigationContext,
): boolean {
  return entry.subjectFingerprint === context.subjectFingerprint &&
    entry.domain === context.domain &&
    entry.progressRevision === context.progressRevision &&
    entry.progressFingerprint === context.progressFingerprint &&
    entry.scopeFingerprint === context.scopeFingerprint;
}

function sameTopicEntry(
  entry: HoidInvestigationHistoryEntry,
  context: CanonicalInvestigationContext,
  topic: HoidInvestigationTopic,
): boolean {
  return sameEntryContext(entry, context) && entry.topic === topic;
}

/**
 * Ephemeral, provider-neutral history of successfully completed narrative
 * investigations across characters, magic systems, entity dossiers,
 * relationships and timelines. It stores hashes and scope metadata only:
 * no user question, answer prose, EPUB locator, evidence ID or source text.
 *
 * The host must call recordCompleted only after the normal answer path has
 * revalidated progress and is about to commit the corresponding safe result.
 * The domain/topic pair is validated independently so unrelated investigation
 * types for the same subject can never suppress one another.
 */
export function createHoidInvestigationSession(): HoidInvestigationSession {
  let epoch = 0;
  let sequence = 0;
  let activeTicket: HoidInvestigationTurnTicket | null = null;
  let activeController: AbortController | null = null;
  const entries: HoidInvestigationHistoryEntry[] = [];

  const abortActive = (): void => {
    const controller = activeController;
    activeController = null;
    activeTicket = null;
    controller?.abort();
  };

  const isCurrent = (ticket: unknown): ticket is HoidInvestigationTurnTicket =>
    ticket !== null &&
    typeof ticket === "object" &&
    activeTicket === ticket &&
    activeTicket.signal.aborted === false;

  const hasCompletedContext = (
    context: CanonicalInvestigationContext,
    topic: HoidInvestigationTopic,
  ): boolean => entries.some(entry => sameTopicEntry(entry, context, topic));

  return Object.freeze({
    begin(): HoidInvestigationTurnTicket {
      abortActive();
      epoch = epoch >= Number.MAX_SAFE_INTEGER ? 0 : epoch + 1;
      const controller = new AbortController();
      activeController = controller;
      activeTicket = Object.freeze({ epoch, signal: controller.signal });
      return activeTicket;
    },

    isCurrent,

    cancelCurrent(): boolean {
      if (activeTicket === null) return false;
      abortActive();
      return true;
    },

    recordCompleted(ticket: unknown, input: unknown): boolean {
      if (!isCurrent(ticket)) return false;
      const raw = exactRecord(
        input,
        ["subjectLabel", "topic", "progressRevision", "progressFingerprint", "bookScope", "domain", "answerCitations"],
        ["subjectLabel", "topic", "progressRevision", "progressFingerprint", "bookScope", "answerCitations"],
      );
      if (!raw) return false;
      const context = canonicalContext({
        subjectLabel: raw.subjectLabel,
        progressRevision: raw.progressRevision,
        progressFingerprint: raw.progressFingerprint,
        bookScope: raw.bookScope,
        ...(raw.domain === undefined ? {} : { domain: raw.domain }),
      });
      if (!context || !canonicalTopic(raw.topic, context.domain)) return false;
      const answerCitations = canonicalDisplayCitations(
        raw.answerCitations,
        context.bookScope,
        1,
        MAX_CITATIONS,
      );
      if (!answerCitations) return false;
      const citationFingerprint = sha256Hex(JSON.stringify(
        answerCitations.map(citationKey).sort(),
      ));
      if (hasCompletedContext(context, raw.topic)) return true;

      sequence = sequence >= Number.MAX_SAFE_INTEGER ? 1 : sequence + 1;
      // Keep the persisted entry aligned with HoidInvestigationHistoryEntry.
      // CanonicalInvestigationContext also carries bookScope for request-time
      // validation, but raw work IDs must not leak into the metadata-only history.
      const entry: HoidInvestigationHistoryEntry = Object.freeze({
        subjectFingerprint: context.subjectFingerprint,
        domain: context.domain,
        topic: raw.topic,
        progressRevision: context.progressRevision,
        progressFingerprint: context.progressFingerprint,
        scopeFingerprint: context.scopeFingerprint,
        citationFingerprint,
        citationCount: answerCitations.length,
        sequence,
      });
      INVESTIGATION_HISTORY_ENTRIES.add(entry);
      if (entries.length >= HOID_INVESTIGATION_SESSION_LIMIT) entries.shift();
      entries.push(entry);
      return true;
    },

    hasCompleted(input: unknown): boolean {
      const raw = exactRecord(
        input,
        ["subjectLabel", "topic", "progressRevision", "progressFingerprint", "bookScope", "domain"],
        ["subjectLabel", "topic", "progressRevision", "progressFingerprint", "bookScope"],
      );
      if (!raw) return false;
      const context = canonicalContext({
        subjectLabel: raw.subjectLabel,
        progressRevision: raw.progressRevision,
        progressFingerprint: raw.progressFingerprint,
        bookScope: raw.bookScope,
        ...(raw.domain === undefined ? {} : { domain: raw.domain }),
      });
      return context && canonicalTopic(raw.topic, context.domain)
        ? hasCompletedContext(context, raw.topic)
        : false;
    },

    filterSuggestions<T extends HoidInvestigationSuggestionLike>(
      ticket: unknown,
      input: unknown,
    ): readonly T[] {
      if (!isCurrent(ticket)) return Object.freeze([]);
      const raw = exactRecord(
        input,
        ["subjectLabel", "progressRevision", "progressFingerprint", "bookScope", "suggestions", "answerCitations", "domain"],
        ["subjectLabel", "progressRevision", "progressFingerprint", "bookScope", "suggestions"],
      );
      if (!raw) return Object.freeze([]);
      const context = canonicalContext({
        subjectLabel: raw.subjectLabel,
        progressRevision: raw.progressRevision,
        progressFingerprint: raw.progressFingerprint,
        bookScope: raw.bookScope,
        ...(raw.domain === undefined ? {} : { domain: raw.domain }),
      });
      const suggestions = denseArray(raw.suggestions, 0, MAX_SUGGESTIONS);
      if (!context || !suggestions) return Object.freeze([]);
      const answerCitations = canonicalDisplayCitations(
        raw.answerCitations,
        context.bookScope,
        1,
        MAX_CITATIONS,
      );
      if (!answerCitations) return Object.freeze([]);
      const answerCitationKeys = new Set(answerCitations.map(citationKey));

      const visible: T[] = [];
      for (const suggestion of suggestions) {
        const item = context.domain === "character-evolution"
          ? exactRecord(suggestion, ["dimension", "question", "citations"])
          : exactRecord(suggestion, ["topic", "question", "citations"]);
        if (
          !item ||
          !validText(item.question, MAX_QUESTION_LENGTH)
        ) continue;
        const suggestionCitations = canonicalDisplayCitations(
          item.citations,
          context.bookScope,
          1,
          MAX_CITATIONS,
        );
        if (!suggestionCitations || suggestionCitations.some(citation =>
          !answerCitationKeys.has(citationKey(citation))
        )) continue;
        const topic = context.domain === "character-evolution" ? item.dimension : item.topic;
        if (!canonicalTopic(topic, context.domain)) continue;
        if (!hasCompletedContext(context, topic)) {
          visible.push(suggestion as T);
        }
      }
      return Object.freeze(visible);
    },

    getHistory(): readonly HoidInvestigationHistoryEntry[] {
      return Object.freeze(entries.map(entry => {
        const copy = Object.freeze({ ...entry });
        INVESTIGATION_HISTORY_ENTRIES.add(copy);
        return copy;
      }));
    },

    reset(): void {
      abortActive();
      epoch = epoch >= Number.MAX_SAFE_INTEGER ? 0 : epoch + 1;
      sequence = 0;
      entries.length = 0;
    },
  });
}
