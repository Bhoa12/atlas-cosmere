'use strict';

const { createHash } = require('node:crypto');

function canonical(value) {
  if (value === null || typeof value !== 'object') return JSON.stringify(value);
  if (Array.isArray(value)) return '[' + value.map(canonical).join(',') + ']';
  return '{' + Object.keys(value).sort().map(k => JSON.stringify(k) + ':' + canonical(value[k])).join(',') + '}';
}

function digest(value) {
  return createHash('sha256').update('hoid-runtime-v1\0' + canonical(value)).digest('hex');
}

function requireFunction(name, value) {
  if (typeof value !== 'function') throw new TypeError(name + ' must be a function');
}

function validProgress(p) {
  return p && typeof p.userId === 'string' && typeof p.workId === 'string' &&
    typeof p.editionId === 'string' && typeof p.manifestRevision === 'string' &&
    Number.isSafeInteger(p.chapterOrdinal) && p.chapterOrdinal >= 0 &&
    (typeof p.revision === 'string' || Number.isSafeInteger(p.revision));
}

/**
 * Provider-neutral orchestration boundary.
 * publishAtomically MUST enforce the progress revision and persist the response
 * plus semantic receipt in one transaction (CAS); this module cannot emulate DB atomicity.
 */
function createHoidRuntime(ports) {
  const names = ['readProgress','retrieveEvidence','generateDraft','reviewClaims','publishAtomically'];
  for (const name of names) requireFunction(name, ports && ports[name]);

  return Object.freeze({
    async answer(command) {
      if (!command || typeof command.userId !== 'string' || typeof command.workId !== 'string' ||
          typeof command.editionId !== 'string' || typeof command.question !== 'string' ||
          !command.question.trim()) return { status: 'abstain', reason: 'invalid-command' };

      const initial = await ports.readProgress(command.userId, command.workId);
      if (!validProgress(initial) || initial.userId !== command.userId ||
          initial.workId !== command.workId || initial.editionId !== command.editionId) {
        return { status: 'abstain', reason: 'invalid-progress' };
      }

      const scope = Object.freeze({
        workId: initial.workId, editionId: initial.editionId,
        manifestRevision: initial.manifestRevision, maxChapterOrdinal: initial.chapterOrdinal
      });
      const evidence = await ports.retrieveEvidence({ question: command.question, scope });
      if (!Array.isArray(evidence) || evidence.some(e =>
        !e || e.workId !== scope.workId || e.editionId !== scope.editionId ||
        e.manifestRevision !== scope.manifestRevision ||
        !Number.isSafeInteger(e.chapterOrdinal) || e.chapterOrdinal < 0 ||
        e.chapterOrdinal > scope.maxChapterOrdinal || typeof e.evidenceId !== 'string')) {
        return { status: 'abstain', reason: 'evidence-out-of-scope' };
      }

      const draft = await ports.generateDraft({ question: command.question, scope, evidence });
      if (!draft || !Array.isArray(draft.claims) || draft.claims.length === 0) {
        return { status: 'abstain', reason: 'invalid-draft' };
      }
      const payloadDigest = digest({ claims: draft.claims, evidenceIds: evidence.map(e => e.evidenceId) });
      const review = await ports.reviewClaims({ claims: draft.claims, evidence, scope, payloadDigest });
      if (!review || review.approved !== true || review.payloadDigest !== payloadDigest ||
          typeof review.reviewerId !== 'string' || !review.reviewerId ||
          !Array.isArray(review.decisions) || review.decisions.length !== draft.claims.length ||
          review.decisions.some(d => !d || d.support !== 'supported' || d.spoiler !== 'none')) {
        return { status: 'abstain', reason: 'semantic-review-rejected' };
      }

      const current = await ports.readProgress(command.userId, command.workId);
      if (!validProgress(current) || current.revision !== initial.revision ||
          current.chapterOrdinal !== initial.chapterOrdinal ||
          current.manifestRevision !== initial.manifestRevision ||
          current.editionId !== initial.editionId) {
        return { status: 'abstain', reason: 'progress-changed' };
      }

      const receipt = Object.freeze({
        payloadDigest, reviewerId: review.reviewerId,
        progressRevision: initial.revision, manifestRevision: initial.manifestRevision
      });
      const published = await ports.publishAtomically({
        userId: command.userId, workId: command.workId, editionId: command.editionId,
        expectedProgressRevision: initial.revision, response: draft.response, receipt
      });
      if (!published || published.committed !== true) {
        return { status: 'abstain', reason: 'atomic-publication-rejected' };
      }
      return { status: 'published', response: draft.response, receipt };
    }
  });
}

module.exports = { createHoidRuntime, digest };
