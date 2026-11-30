import { isKnownHoidSource } from "./bibliography";
import { sha256Hex } from "./sha256";
import { getVerifiedChapterDocumentSha256 } from "./verifiedChapterDocuments";

/**
 * Provider-neutral answer safety kernel.
 *
 * The model/provider cannot decide reading eligibility. Only source-bound,
 * editorially authenticated evidence whose complete unlock requirements are
 * satisfied by an authenticated progress snapshot is sent to generation.
 */

export type HoidAnswerIntent = "explanation" | "recommendation";

export type HoidProgressRequirement = Readonly<{
  workId: string;
  chapter: number;
}>;

export type HoidProgressSnapshot = Readonly<{
  revision: string;
  readThrough: Readonly<Record<string, number>>;
}>;

export type HoidProgressPort = Readonly<{
  readSnapshot(): Promise<unknown>;
}>;

export type HoidProgressTrustPort = Readonly<{
  verifySnapshot(snapshot: HoidProgressSnapshot): Promise<boolean>;
}>;

export type HoidEvidenceRecord = Readonly<{
  id: string;
  sourceWorkId: string;
  sourceChapter: number;
  editionId: string;
  navigationSha256: string;
  sourceFingerprint: string;
  summaryFingerprint: string;
  editorialBundleFingerprint: string;
  approvalReceiptFingerprint: string;
  contentKind: "original-summary" | "metadata";
  text: string;
  unlockRequirements: readonly HoidProgressRequirement[];
}>;

export type HoidEvidenceRetrievalPort = Readonly<{
  retrieve(query: string): Promise<unknown>;
}>;

export type HoidEvidenceTrustPort = Readonly<{
  /**
   * Must authenticate the approved editorial receipt and bind every
   * security-relevant field: evidence identity, source work/chapter, edition,
   * navigation and source fingerprints, summary fingerprint, content kind,
   * editorial bundle/receipt fingerprints, and the complete canonical
   * unlockRequirements list. A receipt that omits or weakens any prerequisite
   * must be rejected.
   */
  verifyApprovedEvidence(evidence: HoidEvidenceRecord): Promise<boolean>;
}>;

export type HoidAuthorizedEvidence = HoidEvidenceRecord;

/**
 * Minimal provider egress projection. Trust metadata, source locations, unlock
 * thresholds and progress state remain inside the application boundary.
 */
export type HoidProviderEvidence = Readonly<{
  /** Request-scoped alias (e0, e1, ...), never the internal evidence identity. */
  id: string;
  contentKind: HoidEvidenceRecord["contentKind"];
  text: string;
}>;

/** The independent verifier needs claim text and evidence text, not trust metadata. */
export type HoidVerificationEvidence = Readonly<{
  id: string;
  text: string;
}>;

export type HoidGeneratedClaim = Readonly<{
  id: string;
  intent: HoidAnswerIntent;
  text: string;
  evidenceIds: readonly string[];
}>;

export type HoidAnswerDraft = Readonly<{
  claims: readonly HoidGeneratedClaim[];
}>;

export type HoidGenerationPort = Readonly<{
  generate(input: Readonly<{
    query: string;
    intent: HoidAnswerIntent;
    evidence: readonly HoidProviderEvidence[];
  }>): Promise<unknown>;
}>;

export type HoidClaimVerificationPort = Readonly<{
  /**
   * Verify semantic support, not just citation existence. The verifier receives
   * only claim/evidence text and IDs; it must not retrieve more sources or widen
   * the supplied evidence set.
   */
  verifyClaims(input: Readonly<{
    intent: HoidAnswerIntent;
    claims: readonly Readonly<{
      id: string;
      text: string;
      evidenceIds: readonly string[];
    }>[];
    evidence: readonly HoidVerificationEvidence[];
  }>): Promise<unknown>;
}>;

export type HoidAnswerSafetyDependencies = Readonly<{
  progress: HoidProgressPort;
  progressTrust: HoidProgressTrustPort;
  evidence: HoidEvidenceRetrievalPort;
  evidenceTrust: HoidEvidenceTrustPort;
  generator: HoidGenerationPort;
  claimVerifier: HoidClaimVerificationPort;
}>;

export type HoidSafeAnswerClaim = Readonly<{
  id: string;
  intent: HoidAnswerIntent;
  text: string;
  sources: readonly Readonly<{
    evidenceId: string;
    workId: string;
    chapter: number;
  }>[];
}>;

export type HoidAnswerResult =
  | Readonly<{
      status: "answered";
      progressRevision: string;
      claims: readonly HoidSafeAnswerClaim[];
    }>
  | Readonly<{
      status:
        | "invalid-request"
        | "progress-unavailable"
        | "invalid-progress"
        | "evidence-unavailable"
        | "invalid-evidence"
        | "insufficient-evidence"
        | "blocked-by-progress"
        | "provider-failed"
        | "verification-unavailable"
        | "progress-changed"
        | "unsafe-output";
    }>;

const IDENTIFIER = /^[a-z0-9][a-z0-9._:-]{0,127}$/;
const SHA256 = /^[a-f0-9]{64}$/;
const MAX_PROGRESS_WORKS = 128;
const MAX_EVIDENCE_RECORDS = 200;
const MAX_UNLOCK_REQUIREMENTS = 32;
const MAX_EVIDENCE_TEXT_LENGTH = 8_000;
const MAX_CLAIMS = 20;
const MAX_CLAIM_TEXT_LENGTH = 3_000;
const MAX_EVIDENCE_PER_CLAIM = 10;

function plainDataRecord(value: unknown): Record<string, unknown> | null {
  try {
    if (value === null || typeof value !== "object" || Array.isArray(value)) return null;
    const prototype = Object.getPrototypeOf(value);
    if (prototype !== Object.prototype && prototype !== null) return null;
    const output = Object.create(null) as Record<string, unknown>;
    for (const key of Reflect.ownKeys(value)) {
      if (typeof key !== "string") return null;
      const descriptor = Object.getOwnPropertyDescriptor(value, key);
      if (
        !descriptor ||
        !Object.prototype.hasOwnProperty.call(descriptor, "value") ||
        descriptor.enumerable !== true
      ) return null;
      output[key] = descriptor.value;
    }
    return output;
  } catch {
    return null;
  }
}

function exactDataRecord(
  value: unknown,
  expectedKeys: readonly string[],
): Record<string, unknown> | null {
  const record = plainDataRecord(value);
  if (!record) return null;
  const keys = Object.keys(record);
  if (keys.length !== expectedKeys.length ||
    expectedKeys.some(key => !Object.prototype.hasOwnProperty.call(record, key))) return null;
  return record;
}

function denseArray(value: unknown, maximum: number, minimum = 0): readonly unknown[] | null {
  try {
    if (
      !Array.isArray(value) ||
      value.length < minimum ||
      value.length > maximum ||
      Object.getPrototypeOf(value) !== Array.prototype
    ) return null;

    const keys = Reflect.ownKeys(value);
    if (keys.length !== value.length + 1 || !keys.includes("length")) return null;

    const output: unknown[] = [];
    for (let index = 0; index < value.length; index += 1) {
      const descriptor = Object.getOwnPropertyDescriptor(value, String(index));
      if (
        !descriptor ||
        !Object.prototype.hasOwnProperty.call(descriptor, "value") ||
        descriptor.enumerable !== true
      ) return null;
      output.push(descriptor.value);
    }
    return Object.freeze(output);
  } catch {
    return null;
  }
}

function isIdentifier(value: unknown): value is string {
  return typeof value === "string" && IDENTIFIER.test(value);
}

function normalizeProgressSnapshot(value: unknown): HoidProgressSnapshot | null {
  const record = exactDataRecord(value, ["revision", "readThrough"]);
  if (!record) return null;
  if (
    typeof record.revision !== "string" ||
    record.revision.trim().length === 0 ||
    record.revision.length > 256
  ) return null;

  const rawPositions = plainDataRecord(record.readThrough);
  if (!rawPositions) return null;
  const entries = Object.entries(rawPositions);
  if (entries.length > MAX_PROGRESS_WORKS) return null;

  const readThrough: Record<string, number> = Object.create(null) as Record<string, number>;
  for (const [workId, chapter] of entries) {
    if (!isKnownHoidSource(workId) ||
      typeof chapter !== "number" ||
      !Number.isSafeInteger(chapter) ||
      chapter < 0) return null;
    readThrough[workId] = chapter;
  }

  return Object.freeze({
    revision: record.revision,
    readThrough: Object.freeze(readThrough),
  });
}

function progressSnapshotsMatch(
  left: HoidProgressSnapshot,
  right: HoidProgressSnapshot,
): boolean {
  if (left.revision !== right.revision) return false;
  const leftIds = Object.keys(left.readThrough).sort();
  const rightIds = Object.keys(right.readThrough).sort();
  if (leftIds.length !== rightIds.length) return false;
  return leftIds.every((workId, index) =>
    workId === rightIds[index] &&
    left.readThrough[workId] === right.readThrough[workId]
  );
}

function normalizeRequirement(value: unknown): HoidProgressRequirement | null {
  const record = exactDataRecord(value, ["workId", "chapter"]);
  if (!record ||
    !isIdentifier(record.workId) ||
    !isKnownHoidSource(record.workId) ||
    typeof record.chapter !== "number" ||
    !Number.isSafeInteger(record.chapter) ||
    record.chapter < 1) return null;

  return Object.freeze({ workId: record.workId, chapter: record.chapter });
}

function normalizeEvidenceRecord(value: unknown): HoidEvidenceRecord | null {
  const record = exactDataRecord(value, [
    "id",
    "sourceWorkId",
    "sourceChapter",
    "editionId",
    "navigationSha256",
    "sourceFingerprint",
    "summaryFingerprint",
    "editorialBundleFingerprint",
    "approvalReceiptFingerprint",
    "contentKind",
    "text",
    "unlockRequirements",
  ]);
  if (!record ||
    !isIdentifier(record.id) ||
    !isIdentifier(record.sourceWorkId) ||
    !isKnownHoidSource(record.sourceWorkId) ||
    typeof record.sourceChapter !== "number" ||
    !Number.isSafeInteger(record.sourceChapter) ||
    record.sourceChapter < 1 ||
    !isIdentifier(record.editionId) ||
    typeof record.navigationSha256 !== "string" ||
    !SHA256.test(record.navigationSha256) ||
    typeof record.sourceFingerprint !== "string" ||
    !SHA256.test(record.sourceFingerprint) ||
    typeof record.summaryFingerprint !== "string" ||
    !SHA256.test(record.summaryFingerprint) ||
    typeof record.editorialBundleFingerprint !== "string" ||
    !SHA256.test(record.editorialBundleFingerprint) ||
    typeof record.approvalReceiptFingerprint !== "string" ||
    !SHA256.test(record.approvalReceiptFingerprint) ||
    (record.contentKind !== "original-summary" && record.contentKind !== "metadata") ||
    typeof record.text !== "string" ||
    record.text.trim().length === 0 ||
    record.text.length > MAX_EVIDENCE_TEXT_LENGTH) return null;

  const verifiedSourceFingerprint = getVerifiedChapterDocumentSha256(
    record.sourceWorkId,
    record.editionId,
    record.navigationSha256,
    record.sourceChapter,
  );
  if (verifiedSourceFingerprint === null ||
    verifiedSourceFingerprint !== record.sourceFingerprint ||
    sha256Hex(record.text.trim()) !== record.summaryFingerprint) return null;

  const rawRequirements = denseArray(record.unlockRequirements, MAX_UNLOCK_REQUIREMENTS);
  if (rawRequirements === null) return null;
  const requirements: HoidProgressRequirement[] = [];
  const seen = new Set<string>();
  for (const rawRequirement of rawRequirements) {
    const requirement = normalizeRequirement(rawRequirement);
    if (requirement === null) return null;
    const key = requirement.workId + ":" + String(requirement.chapter);
    if (seen.has(key)) return null;
    seen.add(key);
    requirements.push(requirement);
  }

  return Object.freeze({
    id: record.id,
    sourceWorkId: record.sourceWorkId,
    sourceChapter: record.sourceChapter,
    editionId: record.editionId,
    navigationSha256: record.navigationSha256,
    sourceFingerprint: record.sourceFingerprint,
    summaryFingerprint: record.summaryFingerprint,
    editorialBundleFingerprint: record.editorialBundleFingerprint,
    approvalReceiptFingerprint: record.approvalReceiptFingerprint,
    contentKind: record.contentKind,
    text: record.text.trim(),
    unlockRequirements: Object.freeze(requirements),
  });
}

function normalizeEvidenceSet(value: unknown): readonly HoidEvidenceRecord[] | null {
  const candidates = denseArray(value, MAX_EVIDENCE_RECORDS);
  if (candidates === null) return null;
  const normalized: HoidEvidenceRecord[] = [];
  const ids = new Set<string>();

  for (const candidate of candidates) {
    const evidence = normalizeEvidenceRecord(candidate);
    if (evidence === null || ids.has(evidence.id)) return null;
    ids.add(evidence.id);
    normalized.push(evidence);
  }

  return Object.freeze(normalized);
}

function isEvidenceUnlocked(
  evidence: HoidEvidenceRecord,
  progress: HoidProgressSnapshot,
): boolean {
  if ((progress.readThrough[evidence.sourceWorkId] ?? -1) < evidence.sourceChapter) {
    return false;
  }

  return evidence.unlockRequirements.every(requirement =>
    (progress.readThrough[requirement.workId] ?? -1) >= requirement.chapter
  );
}

function normalizeDraft(
  value: unknown,
  intent: HoidAnswerIntent,
  providerEvidenceById: ReadonlyMap<string, HoidEvidenceRecord>,
): readonly HoidSafeAnswerClaim[] | null {
  const draft = exactDataRecord(value, ["claims"]);
  if (!draft) return null;
  const rawClaims = denseArray(draft.claims, MAX_CLAIMS, 1);
  if (rawClaims === null) return null;

  const claimIds = new Set<string>();
  const claims: HoidSafeAnswerClaim[] = [];

  for (const rawClaim of rawClaims) {
    const claim = exactDataRecord(rawClaim, ["id", "intent", "text", "evidenceIds"]);
    if (!claim ||
      !isIdentifier(claim.id) ||
      claimIds.has(claim.id) ||
      claim.intent !== intent ||
      typeof claim.text !== "string" ||
      claim.text.trim().length === 0 ||
      claim.text.length > MAX_CLAIM_TEXT_LENGTH) return null;

    const rawEvidenceIds = denseArray(claim.evidenceIds, MAX_EVIDENCE_PER_CLAIM, 1);
    if (rawEvidenceIds === null) return null;
    const seenEvidenceIds = new Set<string>();
    const sources: Array<Readonly<{ evidenceId: string; workId: string; chapter: number }>> = [];
    for (const evidenceId of rawEvidenceIds) {
      if (!isIdentifier(evidenceId) || seenEvidenceIds.has(evidenceId)) return null;
      const evidence = providerEvidenceById.get(evidenceId);
      if (!evidence) return null;
      seenEvidenceIds.add(evidenceId);
      sources.push(Object.freeze({
        evidenceId: evidence.id,
        workId: evidence.sourceWorkId,
        chapter: evidence.sourceChapter,
      }));
    }

    claimIds.add(claim.id);
    claims.push(Object.freeze({
      id: claim.id,
      intent,
      text: claim.text.trim(),
      sources: Object.freeze(sources),
    }));
  }

  return Object.freeze(claims);
}

function normalizeVerificationVerdicts(
  value: unknown,
  claims: readonly HoidSafeAnswerClaim[],
  evidenceByClaim: ReadonlyMap<string, readonly string[]>,
): boolean {
  const verdicts = denseArray(value, MAX_CLAIMS, 1);
  if (verdicts === null || verdicts.length !== claims.length) return false;
  const seen = new Set<string>();

  for (const rawVerdict of verdicts) {
    const verdict = exactDataRecord(rawVerdict, ["claimId", "decision", "evidenceIds"]);
    if (!verdict ||
      !isIdentifier(verdict.claimId) ||
      seen.has(verdict.claimId) ||
      verdict.decision !== "supported") return false;
    const expectedEvidence = evidenceByClaim.get(verdict.claimId);
    const rawEvidenceIds = denseArray(verdict.evidenceIds, MAX_EVIDENCE_PER_CLAIM, 1);
    if (!expectedEvidence || rawEvidenceIds === null) return false;

    const actual = rawEvidenceIds.slice().sort();
    const expected = expectedEvidence.slice().sort();
    if (actual.length !== expected.length ||
      actual.some((id, index) => id !== expected[index])) return false;
    seen.add(verdict.claimId);
  }

  return seen.size === claims.length;
}

/**
 * Execute one answer request through the trust boundary.
 *
 * Progress is authenticated before retrieval and again before release.
 * Evidence is checked against the exact chapter-document allowlist, its summary
 * fingerprint and an editorial approval port before reaching the generator.
 * Every claim then passes a separate semantic-support verifier.
 */
export async function runHoidAnswerSafetyKernel(
  request: Readonly<{ query: string; intent: HoidAnswerIntent }>,
  dependencies: HoidAnswerSafetyDependencies,
): Promise<HoidAnswerResult> {
  const canonicalRequest = exactDataRecord(request, ["query", "intent"]);
  if (!canonicalRequest ||
    typeof canonicalRequest.query !== "string" ||
    canonicalRequest.query.trim().length === 0 ||
    canonicalRequest.query.length > 4_000 ||
    (canonicalRequest.intent !== "explanation" &&
      canonicalRequest.intent !== "recommendation")) {
    return Object.freeze({ status: "invalid-request" });
  }

  let initialRaw: unknown;
  try {
    initialRaw = await dependencies.progress.readSnapshot();
  } catch {
    return Object.freeze({ status: "progress-unavailable" });
  }

  const initialProgress = normalizeProgressSnapshot(initialRaw);
  if (initialProgress === null) return Object.freeze({ status: "invalid-progress" });

  try {
    if (await dependencies.progressTrust.verifySnapshot(initialProgress) !== true) {
      return Object.freeze({ status: "invalid-progress" });
    }
  } catch {
    return Object.freeze({ status: "progress-unavailable" });
  }

  let retrieved: unknown;
  try {
    retrieved = await dependencies.evidence.retrieve(canonicalRequest.query.trim());
  } catch {
    return Object.freeze({ status: "evidence-unavailable" });
  }

  const candidates = normalizeEvidenceSet(retrieved);
  if (candidates === null) return Object.freeze({ status: "invalid-evidence" });
  if (candidates.length === 0) return Object.freeze({ status: "insufficient-evidence" });

  const allowedEvidence = Object.freeze(
    candidates.filter(candidate => isEvidenceUnlocked(candidate, initialProgress)),
  );
  if (allowedEvidence.length === 0) return Object.freeze({ status: "blocked-by-progress" });

  try {
    for (const candidate of allowedEvidence) {
      if (await dependencies.evidenceTrust.verifyApprovedEvidence(candidate) !== true) {
        return Object.freeze({ status: "invalid-evidence" });
      }
    }
  } catch {
    return Object.freeze({ status: "evidence-unavailable" });
  }

  let generated: unknown;
  try {
    const providerEvidenceById = new Map<string, HoidEvidenceRecord>();
    const providerAliasByEvidenceId = new Map<string, string>();
    const providerEvidence = Object.freeze(allowedEvidence.map((item, index) => {
      const alias = "e" + String(index);
      providerEvidenceById.set(alias, item);
      providerAliasByEvidenceId.set(item.id, alias);
      return Object.freeze({
        id: alias,
        contentKind: item.contentKind,
        text: item.text,
      });
    }));
    generated = await dependencies.generator.generate(Object.freeze({
      query: canonicalRequest.query.trim(),
      intent: canonicalRequest.intent,
      evidence: providerEvidence,
    }));
  } catch {
    return Object.freeze({ status: "provider-failed" });
  }

  const claims = normalizeDraft(generated, canonicalRequest.intent, providerEvidenceById);
  if (claims === null) return Object.freeze({ status: "unsafe-output" });

  const evidenceByClaim = new Map<string, readonly string[]>();
  for (const claim of claims) {
    const providerIds = claim.sources.map(source =>
      providerAliasByEvidenceId.get(source.evidenceId)
    );
    if (providerIds.some(id => id === undefined)) {
      return Object.freeze({ status: "unsafe-output" });
    }
    evidenceByClaim.set(claim.id, Object.freeze(providerIds as string[]));
  }

  let verdicts: unknown;
  try {
    const verificationEvidence = Object.freeze(providerEvidence.map(item => Object.freeze({
      id: item.id,
      text: item.text,
    })));
    verdicts = await dependencies.claimVerifier.verifyClaims(Object.freeze({
      intent: canonicalRequest.intent,
      claims: Object.freeze(claims.map(claim => Object.freeze({
        id: claim.id,
        text: claim.text,
        evidenceIds: evidenceByClaim.get(claim.id) ?? Object.freeze([]),
      }))),
      evidence: verificationEvidence,
    }));
  } catch {
    return Object.freeze({ status: "verification-unavailable" });
  }

  if (!normalizeVerificationVerdicts(verdicts, claims, evidenceByClaim)) {
    return Object.freeze({ status: "unsafe-output" });
  }

  let latestRaw: unknown;
  try {
    latestRaw = await dependencies.progress.readSnapshot();
  } catch {
    return Object.freeze({ status: "progress-unavailable" });
  }

  const latestProgress = normalizeProgressSnapshot(latestRaw);
  if (latestProgress === null) return Object.freeze({ status: "invalid-progress" });

  try {
    if (await dependencies.progressTrust.verifySnapshot(latestProgress) !== true) {
      return Object.freeze({ status: "invalid-progress" });
    }
  } catch {
    return Object.freeze({ status: "progress-unavailable" });
  }

  if (!progressSnapshotsMatch(initialProgress, latestProgress)) {
    return Object.freeze({ status: "progress-changed" });
  }

  return Object.freeze({
    status: "answered",
    progressRevision: initialProgress.revision,
    claims,
  });
}
