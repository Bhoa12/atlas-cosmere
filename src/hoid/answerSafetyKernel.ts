/**
 * Provider-neutral answer safety kernel.
 *
 * The model/provider is deliberately unable to decide reading eligibility.
 * Only verified, original summaries or metadata whose complete unlock
 * requirements are satisfied by a trusted progress snapshot are sent to it.
 * The output must cite only the evidence supplied to that generation call.
 */

export type HoidAnswerIntent = "explanation" | "recommendation";

export type HoidProgressRequirement = Readonly<{
  workId: string;
  chapter: number;
}>;

export type HoidProgressSnapshot = Readonly<{
  revision: string;
  trusted: true;
  readThrough: Readonly<Record<string, number>>;
}>;

export type HoidProgressPort = Readonly<{
  readSnapshot(): Promise<unknown>;
}>;

export type HoidEvidenceRecord = Readonly<{
  id: string;
  sourceWorkId: string;
  sourceChapter: number;
  sourceFingerprint: string;
  contentKind: "original-summary" | "metadata";
  text: string;
  unlockRequirements: readonly HoidProgressRequirement[];
}>;

export type HoidEvidenceRetrievalPort = Readonly<{
  retrieve(query: string): Promise<unknown>;
}>;

export type HoidAuthorizedEvidence = HoidEvidenceRecord;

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
    progressRevision: string;
    evidence: readonly HoidAuthorizedEvidence[];
  }>): Promise<unknown>;
}>;

export type HoidAnswerSafetyDependencies = Readonly<{
  progress: HoidProgressPort;
  evidence: HoidEvidenceRetrievalPort;
  generator: HoidGenerationPort;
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

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  if (value === null || typeof value !== "object" || Array.isArray(value)) return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

function isIdentifier(value: unknown): value is string {
  return typeof value === "string" && IDENTIFIER.test(value);
}

function normalizeProgressSnapshot(value: unknown): HoidProgressSnapshot | null {
  if (!isPlainRecord(value)) return null;
  if (value.trusted !== true) return null;
  if (
    typeof value.revision !== "string" ||
    value.revision.trim().length === 0 ||
    value.revision.length > 256 ||
    !isPlainRecord(value.readThrough)
  ) return null;

  const entries = Object.entries(value.readThrough);
  if (entries.length > MAX_PROGRESS_WORKS) return null;

  const readThrough: Record<string, number> = Object.create(null) as Record<string, number>;
  for (const [workId, chapter] of entries) {
    if (!isIdentifier(workId) || typeof chapter !== "number" ||
      !Number.isSafeInteger(chapter) || chapter < 0) return null;
    readThrough[workId] = chapter;
  }

  return Object.freeze({
    revision: value.revision,
    trusted: true,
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

function normalizeEvidenceRecord(value: unknown): HoidEvidenceRecord | null {
  if (!isPlainRecord(value)) return null;
  if (
    !isIdentifier(value.id) ||
    !isIdentifier(value.sourceWorkId) ||
    typeof value.sourceChapter !== "number" ||
    !Number.isSafeInteger(value.sourceChapter) ||
    value.sourceChapter < 1 ||
    typeof value.sourceFingerprint !== "string" ||
    !SHA256.test(value.sourceFingerprint) ||
    (value.contentKind !== "original-summary" && value.contentKind !== "metadata") ||
    typeof value.text !== "string" ||
    value.text.trim().length === 0 ||
    value.text.length > MAX_EVIDENCE_TEXT_LENGTH ||
    !Array.isArray(value.unlockRequirements) ||
    value.unlockRequirements.length > MAX_UNLOCK_REQUIREMENTS
  ) return null;

  const requirements: HoidProgressRequirement[] = [];
  const seen = new Set<string>();
  for (const requirement of value.unlockRequirements) {
    if (!isPlainRecord(requirement) ||
      !isIdentifier(requirement.workId) ||
      typeof requirement.chapter !== "number" ||
      !Number.isSafeInteger(requirement.chapter) ||
      requirement.chapter < 1) return null;

    const key = requirement.workId + ":" + String(requirement.chapter);
    if (seen.has(key)) return null;
    seen.add(key);
    requirements.push(Object.freeze({
      workId: requirement.workId,
      chapter: requirement.chapter,
    }));
  }

  return Object.freeze({
    id: value.id,
    sourceWorkId: value.sourceWorkId,
    sourceChapter: value.sourceChapter,
    sourceFingerprint: value.sourceFingerprint,
    contentKind: value.contentKind,
    text: value.text.trim(),
    unlockRequirements: Object.freeze(requirements),
  });
}

function normalizeEvidenceSet(value: unknown): readonly HoidEvidenceRecord[] | null {
  if (!Array.isArray(value) || value.length > MAX_EVIDENCE_RECORDS) return null;
  const normalized: HoidEvidenceRecord[] = [];
  const ids = new Set<string>();

  for (const candidate of value) {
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
  allowedEvidence: readonly HoidEvidenceRecord[],
): readonly HoidSafeAnswerClaim[] | null {
  if (!isPlainRecord(value) || !Array.isArray(value.claims) ||
    value.claims.length === 0 || value.claims.length > MAX_CLAIMS) return null;

  const evidenceById = new Map(allowedEvidence.map(item => [item.id, item]));
  const claimIds = new Set<string>();
  const claims: HoidSafeAnswerClaim[] = [];

  for (const rawClaim of value.claims) {
    if (!isPlainRecord(rawClaim) ||
      !isIdentifier(rawClaim.id) ||
      claimIds.has(rawClaim.id) ||
      rawClaim.intent !== intent ||
      typeof rawClaim.text !== "string" ||
      rawClaim.text.trim().length === 0 ||
      rawClaim.text.length > MAX_CLAIM_TEXT_LENGTH ||
      !Array.isArray(rawClaim.evidenceIds) ||
      rawClaim.evidenceIds.length === 0 ||
      rawClaim.evidenceIds.length > MAX_EVIDENCE_PER_CLAIM) return null;

    const sourceIds = new Set<string>();
    const sources: Array<Readonly<{ evidenceId: string; workId: string; chapter: number }>> = [];
    for (const evidenceId of rawClaim.evidenceIds) {
      if (!isIdentifier(evidenceId) || sourceIds.has(evidenceId)) return null;
      const evidence = evidenceById.get(evidenceId);
      if (!evidence) return null;
      sourceIds.add(evidenceId);
      sources.push(Object.freeze({
        evidenceId: evidence.id,
        workId: evidence.sourceWorkId,
        chapter: evidence.sourceChapter,
      }));
    }

    claimIds.add(rawClaim.id);
    claims.push(Object.freeze({
      id: rawClaim.id,
      intent,
      text: rawClaim.text.trim(),
      sources: Object.freeze(sources),
    }));
  }

  return Object.freeze(claims);
}

/**
 * Execute one answer request through the trust boundary.
 *
 * The first progress snapshot is immutable for the generation call. Evidence
 * is filtered before it reaches the provider. The progress revision and
 * positions are re-read after generation; any change discards the draft.
 */
export async function runHoidAnswerSafetyKernel(
  request: Readonly<{ query: string; intent: HoidAnswerIntent }>,
  dependencies: HoidAnswerSafetyDependencies,
): Promise<HoidAnswerResult> {
  if (
    !request ||
    typeof request.query !== "string" ||
    request.query.trim().length === 0 ||
    request.query.length > 4_000 ||
    (request.intent !== "explanation" && request.intent !== "recommendation")
  ) return Object.freeze({ status: "invalid-request" });

  let initialRaw: unknown;
  try {
    initialRaw = await dependencies.progress.readSnapshot();
  } catch {
    return Object.freeze({ status: "progress-unavailable" });
  }

  const initialProgress = normalizeProgressSnapshot(initialRaw);
  if (initialProgress === null) return Object.freeze({ status: "invalid-progress" });

  let retrieved: unknown;
  try {
    retrieved = await dependencies.evidence.retrieve(request.query);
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

  let generated: unknown;
  try {
    generated = await dependencies.generator.generate(Object.freeze({
      query: request.query.trim(),
      intent: request.intent,
      progressRevision: initialProgress.revision,
      evidence: allowedEvidence,
    }));
  } catch {
    return Object.freeze({ status: "provider-failed" });
  }

  let latestRaw: unknown;
  try {
    latestRaw = await dependencies.progress.readSnapshot();
  } catch {
    return Object.freeze({ status: "progress-unavailable" });
  }

  const latestProgress = normalizeProgressSnapshot(latestRaw);
  if (latestProgress === null) return Object.freeze({ status: "invalid-progress" });
  if (!progressSnapshotsMatch(initialProgress, latestProgress)) {
    return Object.freeze({ status: "progress-changed" });
  }

  const claims = normalizeDraft(generated, request.intent, allowedEvidence);
  if (claims === null) return Object.freeze({ status: "unsafe-output" });

  return Object.freeze({
    status: "answered",
    progressRevision: initialProgress.revision,
    claims,
  });
}
