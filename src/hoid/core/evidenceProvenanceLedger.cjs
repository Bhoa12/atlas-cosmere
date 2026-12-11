'use strict';

const HEX_256 = /^[a-f0-9]{64}$/i;
const ID = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;

function reject(code, details = {}) {
  return Object.freeze({ ok: false, code, ...details });
}

/**
 * Validates metadata-only evidence references. It deliberately does not store
 * copyrighted passages or decide whether a chapter is authorized for a reader.
 */
function validateEvidenceLedger(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return reject('INVALID_LEDGER');
  const { schemaVersion, workId, editionId, manifestRevision, evidence } = input;
  if (schemaVersion !== 1 || ![workId, editionId, manifestRevision].every(v => typeof v === 'string' && ID.test(v))) {
    return reject('INVALID_SCOPE');
  }
  if (!Array.isArray(evidence) || evidence.length === 0 || evidence.length > 500) return reject('INVALID_EVIDENCE_LIST');

  const seen = new Set();
  const normalized = [];
  for (const item of evidence) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) return reject('INVALID_EVIDENCE');
    const { evidenceId, sourceId, sourceRevision, chapterId, chapterOrdinal, locator, contentDigest, digestAlgorithm } = item;
    if (![evidenceId, sourceId, sourceRevision, chapterId].every(v => typeof v === 'string' && ID.test(v))) return reject('INVALID_EVIDENCE_ID');
    if (!Number.isSafeInteger(chapterOrdinal) || chapterOrdinal < 1) return reject('INVALID_CHAPTER_ORDINAL');
    if (typeof locator !== 'string' || locator.length < 1 || locator.length > 256 || /[\r\n]/.test(locator)) return reject('INVALID_LOCATOR');
    if (digestAlgorithm !== 'sha256' || typeof contentDigest !== 'string' || !HEX_256.test(contentDigest)) return reject('INVALID_DIGEST');
    if (seen.has(evidenceId)) return reject('DUPLICATE_EVIDENCE_ID', { evidenceId });
    seen.add(evidenceId);
    normalized.push(Object.freeze({
      evidenceId, sourceId, sourceRevision, chapterId, chapterOrdinal,
      locator, digestAlgorithm, contentDigest: contentDigest.toLowerCase()
    }));
  }
  normalized.sort((a, b) => a.evidenceId.localeCompare(b.evidenceId));
  return Object.freeze({
    ok: true,
    scope: Object.freeze({ schemaVersion, workId, editionId, manifestRevision }),
    evidence: Object.freeze(normalized)
  });
}

function bindEvidenceToClaim(claimId, evidenceIds, ledger) {
  if (typeof claimId !== 'string' || !ID.test(claimId) || !Array.isArray(evidenceIds) || evidenceIds.length === 0) {
    return reject('INVALID_CLAIM_BINDING');
  }
  if (!ledger || ledger.ok !== true || !Array.isArray(ledger.evidence)) return reject('INVALID_LEDGER_REFERENCE');
  const available = new Set(ledger.evidence.map(item => item.evidenceId));
  const unique = new Set(evidenceIds);
  if (unique.size !== evidenceIds.length) return reject('DUPLICATE_BINDING');
  for (const id of unique) if (!available.has(id)) return reject('UNKNOWN_EVIDENCE', { evidenceId: id });
  return Object.freeze({ ok: true, claimId, evidenceIds: Object.freeze([...unique].sort()) });
}

module.exports = { validateEvidenceLedger, bindEvidenceToClaim };
