'use strict';

/**
 * Server-side narrative authorization. Inputs must come from trusted repositories,
 * never directly from the mobile request or model output.
 */
function authorizeEvidence({ progressSnapshots, evidence, readerId }) {
  const deny = (reason) => Object.freeze({ allowed: false, reason });
  if (typeof readerId !== 'string' || !readerId.trim()) return deny('INVALID_READER');
  if (!Array.isArray(progressSnapshots) || !Array.isArray(evidence) || evidence.length === 0) {
    return deny('MISSING_CONTEXT_OR_EVIDENCE');
  }

  const snapshots = new Map();
  for (const p of progressSnapshots) {
    if (!p || p.readerId !== readerId || typeof p.workId !== 'string' ||
        typeof p.editionId !== 'string' || typeof p.manifestHash !== 'string' ||
        !Number.isSafeInteger(p.maxAuthorizedOrdinal) || p.maxAuthorizedOrdinal < 0 ||
        !Number.isSafeInteger(p.revision) || p.revision < 0) {
      return deny('INVALID_PROGRESS_SNAPSHOT');
    }
    const key = [p.workId, p.editionId, p.manifestHash].join('\u0000');
    if (snapshots.has(key)) return deny('AMBIGUOUS_PROGRESS_SNAPSHOT');
    snapshots.set(key, p);
  }

  const seenEvidence = new Set();
  for (const item of evidence) {
    if (!item || typeof item.evidenceId !== 'string' || !item.evidenceId ||
        typeof item.workId !== 'string' || typeof item.editionId !== 'string' ||
        typeof item.manifestHash !== 'string' || item.verified !== true ||
        !Number.isSafeInteger(item.startOrdinal) || !Number.isSafeInteger(item.endOrdinal) ||
        item.startOrdinal < 0 || item.endOrdinal < item.startOrdinal ||
        typeof item.contentHash !== 'string' || !item.contentHash) {
      return deny('INVALID_OR_UNVERIFIED_EVIDENCE');
    }
    if (seenEvidence.has(item.evidenceId)) return deny('DUPLICATE_EVIDENCE');
    seenEvidence.add(item.evidenceId);
    const key = [item.workId, item.editionId, item.manifestHash].join('\u0000');
    const p = snapshots.get(key);
    if (!p) return deny('NO_MATCHING_READER_PROGRESS');
    if (item.endOrdinal > p.maxAuthorizedOrdinal) return deny('EVIDENCE_BEYOND_READING_PROGRESS');
  }

  return Object.freeze({
    allowed: true,
    readerId,
    evidenceIds: Object.freeze([...seenEvidence]),
    progressRevisions: Object.freeze(progressSnapshots.map(p => ({
      workId: p.workId, editionId: p.editionId, revision: p.revision
    })))
  });
}

module.exports = { authorizeEvidence };
