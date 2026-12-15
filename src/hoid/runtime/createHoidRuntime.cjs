'use strict';

const { createHash } = require('node:crypto');

function canonical(value) {
  if (value === null || typeof value !== 'object') return JSON.stringify(value);
  if (Array.isArray(value)) return '[' + value.map(canonical).join(',') + ']';
  return '{' + Object.keys(value).sort().map(k => JSON.stringify(k) + ':' + canonical(value[k])).join(',') + '}';
}

function digest(value) {
  return createHash('sha256').update('hoid-runtime-v1\\0' + canonical(value)).digest('hex');
}

// Copy bounded plain JSON into detached, deeply frozen data before crossing a trust boundary.
function snapshotJson(value, limits = {}) {
  const maxDepth = limits.maxDepth ?? 24;
  const maxNodes = limits.maxNodes ?? 20000;
  const seen = new WeakSet();
  let nodes = 0;
  function copy(input, depth) {
    if (++nodes > maxNodes || depth > maxDepth) throw new TypeError('snapshot_limit');
    if (input === null || typeof input === 'string' || typeof input === 'boolean') return input;
    if (typeof input === 'number' && Number.isFinite(input)) return input;
    if (typeof input !== 'object') throw new TypeError('non_json_value');
    if (seen.has(input)) throw new TypeError('cyclic_value');
    seen.add(input);
    let output;
    if (Array.isArray(input)) {
      const descriptors = Object.getOwnPropertyDescriptors(input);
      if (Reflect.ownKeys(input).some(k => k !== 'length' && (!/^(0|[1-9]\\d*)$/.test(String(k)) || Number(k) >= input.length))) {
        throw new TypeError('array_extra_property');
      }
      output = [];
      for (let i = 0; i < input.length; i++) {
        const d = descriptors[String(i)];
        if (!d || !Object.hasOwn(d, 'value')) throw new TypeError('sparse_or_accessor');
        output.push(copy(d.value, depth + 1));
      }
    } else {
      const proto = Object.getPrototypeOf(input);
      if (proto !== Object.prototype && proto !== null) throw new TypeError('exotic_object');
      const descriptors = Object.getOwnPropertyDescriptors(input);
      if (Reflect.ownKeys(descriptors).some(k => typeof k !== 'string')) throw new TypeError('symbol_key');
      output = Object.create(null);
      for (const key of Object.keys(descriptors)) {
        const d = descriptors[key];
        if (!d.enumerable || !Object.hasOwn(d, 'value')) throw new TypeError('accessor_or_hidden_property');
        output[key] = copy(d.value, depth + 1);
      }
    }
    seen.delete(input);
    return Object.freeze(output);
  }
  return copy(value, 0);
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
      if (new Set(evidence.map(e => e.evidenceId)).size !== evidence.length) {
        return { status: 'abstain', reason: 'duplicate-evidence' };
      }

      let providerInput;
      try {
        providerInput = snapshotJson({ question: command.question, scope, evidence });
      } catch {
        return { status: 'abstain', reason: 'provider-input-invalid' };
      }
      const draft = await ports.generateDraft(providerInput);
      if (!draft || !Array.isArray(draft.claims) || draft.claims.length === 0) {
        return { status: 'abstain', reason: 'invalid-draft' };
      }

      let reviewInput;
      let payloadDigest;
      try {
        const claims = snapshotJson(draft.claims);
        const evidenceForReview = snapshotJson(evidence);
        payloadDigest = digest({ claims, evidenceIds: evidence.map(e => e.evidenceId) });
        reviewInput = snapshotJson({ claims, evidence: evidenceForReview, scope, payloadDigest });
      } catch {
        return { status: 'abstain', reason: 'review-payload-invalid' };
      }
      const review = await ports.reviewClaims(reviewInput);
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

module.exports = { createHoidRuntime, digest, snapshotJson };
