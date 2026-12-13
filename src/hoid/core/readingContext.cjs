'use strict';

const fail = (code) => ({ ok: false, code, context: null });
const id = (v) => typeof v === 'string' && v.length > 0 && v.length <= 160;
const integer = (v) => Number.isSafeInteger(v) && v >= 0;

function plainRecord(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

function snapshot(value, depth = 0, seen = new WeakSet()) {
  if (depth > 8) throw new TypeError('MAX_DEPTH');
  if (value === null || ['string', 'boolean'].includes(typeof value)) return value;
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value !== 'object' || seen.has(value)) throw new TypeError('INVALID_DATA');
  seen.add(value);
  if (Array.isArray(value)) {
    const out = value.map((v) => snapshot(v, depth + 1, seen));
    seen.delete(value);
    return Object.freeze(out);
  }
  if (!plainRecord(value) || Object.getOwnPropertySymbols(value).length) throw new TypeError('INVALID_DATA');
  const out = Object.create(null);
  for (const key of Object.keys(value)) {
    const descriptor = Object.getOwnPropertyDescriptor(value, key);
    if (!descriptor || !Object.prototype.hasOwnProperty.call(descriptor, 'value')) throw new TypeError('INVALID_DATA');
    out[key] = snapshot(descriptor.value, depth + 1, seen);
  }
  seen.delete(value);
  return Object.freeze(out);
}

/**
 * Provider-neutral, fail-closed authorization for a multi-work reading context.
 * Verifiers must be trusted server-side adapters. This module never accepts
 * model-generated authorization decisions or returns source text.
 */
function createReadingContextService({ verifyReceipt, verifyEvidence }) {
  if (typeof verifyReceipt !== 'function' || typeof verifyEvidence !== 'function') {
    throw new TypeError('TRUSTED_VERIFIERS_REQUIRED');
  }

  return Object.freeze({
    async build({ authenticatedReaderId, progresses, evidence }) {
      if (!id(authenticatedReaderId) || !Array.isArray(progresses) ||
          !Array.isArray(evidence) || progresses.length < 1 ||
          progresses.length > 12 || evidence.length > 200) return fail('INVALID_REQUEST');

      let p, e;
      try { p = snapshot(progresses); e = snapshot(evidence); }
      catch { return fail('INVALID_SNAPSHOT'); }

      const byWork = new Map();
      for (const item of p) {
        if (!plainRecord(item) || !id(item.readerId) || !id(item.workId) ||
            !id(item.editionId) || !id(item.manifestRevision) ||
            !integer(item.revision) || !integer(item.completedThroughChapter) ||
            typeof item.receipt !== 'string' || item.receipt.length < 1 ||
            byWork.has(item.workId)) return fail('INVALID_PROGRESS');
        if (item.readerId !== authenticatedReaderId) return fail('READER_MISMATCH');
        byWork.set(item.workId, item);
      }

      const seenEvidence = new Set();
      for (const item of e) {
        if (!plainRecord(item) || !id(item.evidenceId) || !id(item.workId) ||
            !id(item.editionId) || !id(item.manifestRevision) ||
            !integer(item.chapterStart) || !integer(item.chapterEnd) ||
            item.chapterStart < 1 || item.chapterEnd < item.chapterStart ||
            seenEvidence.has(item.evidenceId)) return fail('INVALID_EVIDENCE');
        seenEvidence.add(item.evidenceId);
        const progress = byWork.get(item.workId);
        if (!progress || progress.editionId !== item.editionId ||
            progress.manifestRevision !== item.manifestRevision) return fail('SCOPE_MISMATCH');
        if (item.chapterEnd > progress.completedThroughChapter) return fail('FUTURE_CHAPTER');
      }

      try {
        for (const item of p) {
          if (await verifyReceipt(item, authenticatedReaderId) !== true) return fail('RECEIPT_REJECTED');
        }
        for (const item of e) {
          if (await verifyEvidence(item) !== true) return fail('EVIDENCE_REJECTED');
        }
      } catch {
        return fail('VERIFICATION_UNAVAILABLE');
      }

      // Re-snapshot after asynchronous verification to detect mutation of caller-owned inputs.
      try {
        if (JSON.stringify(snapshot(progresses)) !== JSON.stringify(p) ||
            JSON.stringify(snapshot(evidence)) !== JSON.stringify(e)) return fail('INPUT_CHANGED');
      } catch { return fail('INPUT_CHANGED'); }

      return Object.freeze({
        ok: true,
        code: 'AUTHORIZED',
        context: Object.freeze({
          readerId: authenticatedReaderId,
          works: Object.freeze(p.map(({ workId, editionId, manifestRevision, completedThroughChapter }) =>
            Object.freeze({ workId, editionId, manifestRevision, completedThroughChapter }))),
          evidence: Object.freeze(e.map(({ evidenceId, workId, chapterStart, chapterEnd }) =>
            Object.freeze({ evidenceId, workId, chapterStart, chapterEnd })))
        })
      });
    }
  });
}

module.exports = { createReadingContextService };
