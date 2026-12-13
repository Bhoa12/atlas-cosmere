'use strict';

/**
 * Metadata-only evidence registry. It stores locators and provenance, never
 * copyrighted passage text. Retrieval is allowed only within the reader's
 * verified work/edition/manifest/chapter boundary.
 */
const REQUIRED = ['id','workId','editionId','manifestRevision','chapterStart','chapterEnd','sourceId','sourceRevision','checksum','status'];

function validateEvidenceRecord(record) {
  if (!record || typeof record !== 'object' || Array.isArray(record)) return { valid: false, code: 'INVALID_RECORD' };
  for (const key of REQUIRED) {
    if (record[key] === undefined || record[key] === null || record[key] === '') return { valid: false, code: 'MISSING_' + key.toUpperCase() };
  }
  for (const key of ['id','workId','editionId','manifestRevision','sourceId','sourceRevision','checksum']) {
    if (typeof record[key] !== 'string' || !record[key].trim()) return { valid: false, code: 'INVALID_' + key.toUpperCase() };
  }
  if (!Number.isSafeInteger(record.chapterStart) || record.chapterStart < 1 ||
      !Number.isSafeInteger(record.chapterEnd) || record.chapterEnd < record.chapterStart) {
    return { valid: false, code: 'INVALID_CHAPTER_RANGE' };
  }
  if (!['verified','quarantined','revoked'].includes(record.status)) return { valid: false, code: 'INVALID_STATUS' };
  // Registry records are deliberately metadata-only.
  if ('text' in record || 'passage' in record || 'content' in record) return { valid: false, code: 'TEXT_CONTENT_FORBIDDEN' };
  return { valid: true, code: 'VALID' };
}

function createEvidenceRegistry({ listRecords, verifyProvenance }) {
  if (typeof listRecords !== 'function' || typeof verifyProvenance !== 'function') {
    throw new TypeError('listRecords and verifyProvenance are required');
  }

  return Object.freeze({
    async findAuthorized(query, progress) {
      if (!query || !progress || typeof progress.readerId !== 'string' ||
          !Number.isSafeInteger(progress.completedThroughChapter) ||
          progress.completedThroughChapter < 0) {
        return Object.freeze({ allowed: false, code: 'INVALID_PROGRESS', records: [] });
      }
      if (typeof query.workId !== 'string' || typeof query.editionId !== 'string' ||
          typeof query.manifestRevision !== 'string') {
        return Object.freeze({ allowed: false, code: 'INVALID_QUERY', records: [] });
      }

      let records;
      try { records = await listRecords(query); } catch {
        return Object.freeze({ allowed: false, code: 'REGISTRY_UNAVAILABLE', records: [] });
      }
      if (!Array.isArray(records)) return Object.freeze({ allowed: false, code: 'INVALID_REGISTRY_RESPONSE', records: [] });

      const authorized = [];
      const seen = new Set();
      for (const record of records) {
        const validation = validateEvidenceRecord(record);
        if (!validation.valid || seen.has(record.id) || record.status !== 'verified') continue;
        seen.add(record.id);
        if (record.workId !== query.workId || record.editionId !== query.editionId ||
            record.manifestRevision !== query.manifestRevision) continue;
        // An evidence unit is usable only when its entire chapter range is read.
        if (record.chapterEnd > progress.completedThroughChapter) continue;
        let trusted = false;
        try { trusted = await verifyProvenance(record); } catch { trusted = false; }
        if (trusted === true) authorized.push(Object.freeze({ ...record }));
      }
      return Object.freeze({
        allowed: true,
        code: authorized.length ? 'AUTHORIZED_EVIDENCE' : 'NO_AUTHORIZED_EVIDENCE',
        records: Object.freeze(authorized)
      });
    }
  });
}

module.exports = { validateEvidenceRecord, createEvidenceRegistry };
