/**
 * Hoid synthetic vertical-slice primitives.
 * This module contains no provider SDK, persistence SDK, or narrative text.
 * Production release MUST be implemented by a database transaction adapter.
 */
export class HoidPolicyError extends Error {
  constructor(code, message) { super(message); this.name = "HoidPolicyError"; this.code = code; }
}

const fail = (code, message) => { throw new HoidPolicyError(code, message); };
const isObject = value => value !== null && typeof value === "object" && !Array.isArray(value);
const nonEmpty = value => typeof value === "string" && value.trim().length > 0;

export function authorizeEvidenceSet({ reader, evidence, decisions, sourceDigest }) {
  if (!isObject(reader) || !nonEmpty(reader.readerId) || !nonEmpty(reader.progressRevision) ||
      !nonEmpty(reader.workId) || !nonEmpty(reader.editionId)) {
    fail("INVALID_READER", "Trusted reader context is incomplete.");
  }
  if (!nonEmpty(sourceDigest) || !Array.isArray(evidence) || !Array.isArray(decisions) ||
      evidence.length === 0 || evidence.length !== decisions.length) {
    fail("INVALID_EVIDENCE_SET", "Evidence and policy decisions must be complete.");
  }
  const allowed = [];
  for (let i = 0; i < evidence.length; i += 1) {
    const item = evidence[i];
    if (!isObject(item) || !nonEmpty(item.evidenceId) || !nonEmpty(item.workId) ||
        !nonEmpty(item.editionId) || !nonEmpty(item.sourceDigest)) {
      fail("INVALID_EVIDENCE", "Evidence metadata is incomplete.");
    }
    if (item.sourceDigest !== sourceDigest) fail("SOURCE_DIGEST_MISMATCH", "Evidence source digest mismatch.");
    if (decisions[i] !== true && decisions[i] !== false) {
      fail("INVALID_POLICY_DECISION", "Policy must return an explicit boolean.");
    }
    if (decisions[i]) {
      if (item.workId !== reader.workId || item.editionId !== reader.editionId) {
        fail("UNGRANTED_CROSS_WORK_EVIDENCE", "Cross-work evidence requires a separate verified grant.");
      }
      allowed.push(item.evidenceId);
    }
  }
  if (allowed.length === 0) fail("NO_AUTHORIZED_EVIDENCE", "No evidence is authorized.");
  return Object.freeze({
    readerId: reader.readerId,
    progressRevision: reader.progressRevision,
    workId: reader.workId,
    editionId: reader.editionId,
    sourceDigest,
    evidenceIds: Object.freeze([...new Set(allowed)]),
    decisionId: `decision:${reader.progressRevision}:${allowed.length}`
  });
}

/**
 * Provider-neutral generation boundary. The provider receives only authorized
 * evidence identifiers and sanitized context; it cannot change authorization.
 */
export async function generateDraft({ provider, question, reader, evidence, receipt }) {
  if (!provider || typeof provider.generate !== "function" || !nonEmpty(question)) {
    fail("INVALID_GENERATOR", "A provider adapter and question are required.");
  }
  if (!receipt || receipt.readerId !== reader.readerId ||
      receipt.progressRevision !== reader.progressRevision) {
    fail("RECEIPT_CONTEXT_MISMATCH", "Authorization receipt does not match reader snapshot.");
  }
  const allowed = new Set(receipt.evidenceIds);
  const selected = evidence.filter(item => allowed.has(item.evidenceId));
  if (selected.length !== allowed.size) fail("EVIDENCE_RECEIPT_MISMATCH", "Receipt evidence is not present.");
  return provider.generate(Object.freeze({
    question,
    readerContext: Object.freeze({
      workId: reader.workId,
      editionId: reader.editionId,
      progressRevision: reader.progressRevision
    }),
    evidence: Object.freeze(selected.map(item => Object.freeze({ ...item })))
  }));
}

/**
 * Process-local reference adapter for deterministic tests only.
 * It is NOT a cross-process/database atomicity guarantee.
 */
export function createInMemoryReleaseStore(initialProgress) {
  const progress = new Map(Object.entries(initialProgress));
  const answers = [];
  return Object.freeze({
    updateProgress(readerId, revision) { progress.set(readerId, revision); },
    listAnswers() { return Object.freeze([...answers]); },
    release({ receipt, answer, citations }) {
      if (!receipt || !nonEmpty(receipt.readerId) || !nonEmpty(receipt.progressRevision)) {
        fail("INVALID_RECEIPT", "A valid authorization receipt is required.");
      }
      if (!nonEmpty(answer) || !Array.isArray(citations) || citations.length === 0) {
        fail("INVALID_PUBLICATION", "Answer and citations are required.");
      }
      const exact = new Set(receipt.evidenceIds);
      if (citations.some(id => !exact.has(id)) || citations.some(id => !nonEmpty(id))) {
        fail("CITATION_NOT_AUTHORIZED", "Publication cites evidence outside the authorization receipt.");
      }
      // Synchronous compare-and-insert: no await/yield between check and append.
      if (progress.get(receipt.readerId) !== receipt.progressRevision) {
        fail("STALE_PROGRESS", "Progress changed; answer was not stored.");
      }
      const record = Object.freeze({
        readerId: receipt.readerId,
        progressRevision: receipt.progressRevision,
        workId: receipt.workId,
        editionId: receipt.editionId,
        answer,
        citations: Object.freeze([...citations])
      });
      answers.push(record);
      return record;
    }
  });
}
