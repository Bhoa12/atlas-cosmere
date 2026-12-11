'use strict';

const { types } = require('node:util');

const fail = (code) => Object.freeze({ status: 'abstain', code });

function snapshotJson(value, limits = {}) {
  const maxDepth = limits.maxDepth ?? 16;
  const maxNodes = limits.maxNodes ?? 5000;
  const maxStringLength = limits.maxStringLength ?? 10000;
  let nodes = 0;
  const active = new WeakSet();

  function copy(input, depth) {
    if (depth > maxDepth || ++nodes > maxNodes) throw new TypeError('LIMIT_EXCEEDED');
    if (input === null || typeof input === 'boolean') return input;
    if (typeof input === 'string') {
      if (input.length > maxStringLength) throw new TypeError('STRING_LIMIT');
      return input;
    }
    if (typeof input === 'number') {
      if (!Number.isFinite(input)) throw new TypeError('NON_FINITE_NUMBER');
      return input;
    }
    if (typeof input !== 'object' || types.isProxy(input)) throw new TypeError('UNSUPPORTED_VALUE');
    if (active.has(input)) throw new TypeError('CIRCULAR_REFERENCE');
    active.add(input);
    try {
      if (Array.isArray(input)) {
        if (Object.getPrototypeOf(input) !== Array.prototype) throw new TypeError('INVALID_ARRAY');
        const keys = Reflect.ownKeys(input);
        if (keys.length !== input.length + 1) throw new TypeError('ARRAY_EXTRA_KEYS');
        const out = [];
        for (let i = 0; i < input.length; i++) {
          const descriptor = Object.getOwnPropertyDescriptor(input, String(i));
          if (!descriptor || !descriptor.enumerable || !Object.hasOwn(descriptor, 'value')) {
            throw new TypeError('ARRAY_HOLE_OR_ACCESSOR');
          }
          out.push(copy(descriptor.value, depth + 1));
        }
        return Object.freeze(out);
      }
      const prototype = Object.getPrototypeOf(input);
      if (prototype !== Object.prototype && prototype !== null) throw new TypeError('INVALID_PROTOTYPE');
      const out = Object.create(null);
      for (const key of Reflect.ownKeys(input)) {
        if (typeof key !== 'string') throw new TypeError('SYMBOL_KEY');
        const descriptor = Object.getOwnPropertyDescriptor(input, key);
        if (!descriptor || !descriptor.enumerable || !Object.hasOwn(descriptor, 'value')) {
          throw new TypeError('ACCESSOR_OR_HIDDEN_PROPERTY');
        }
        out[key] = copy(descriptor.value, depth + 1);
      }
      return Object.freeze(out);
    } finally {
      active.delete(input);
    }
  }

  return copy(value, 0);
}

function authorizeCrossWorkEvidence(input) {
  let request;
  try {
    request = snapshotJson(input);
  } catch {
    return fail('INVALID_INPUT');
  }
  if (!request || Array.isArray(request) ||
      !Array.isArray(request.requestedWorkIds) || request.requestedWorkIds.length === 0 ||
      !Array.isArray(request.receipts) ||
      request.receipts.length !== request.requestedWorkIds.length) {
    return fail('INVALID_SCOPE');
  }
  const requestedWorkIds = request.requestedWorkIds;
  const receipts = request.receipts;
  if (requestedWorkIds.some((id) => typeof id !== 'string' || !id.trim()) ||
      new Set(requestedWorkIds).size !== requestedWorkIds.length) {
    return fail('INVALID_WORK_SET');
  }

  const byWork = new Map();
  for (const receipt of receipts) {
    if (!receipt || receipt.status !== 'authorized' ||
        typeof receipt.workId !== 'string' || !receipt.workId.trim() ||
        typeof receipt.editionId !== 'string' || !receipt.editionId.trim() ||
        typeof receipt.manifestRevision !== 'string' || !receipt.manifestRevision.trim() ||
        !Number.isSafeInteger(receipt.progressRevision) || receipt.progressRevision < 0 ||
        !Array.isArray(receipt.evidenceIds) || receipt.evidenceIds.length === 0 ||
        receipt.evidenceIds.some((id) => typeof id !== 'string' || !id.trim()) ||
        byWork.has(receipt.workId)) {
      return fail('INVALID_RECEIPT');
    }
    if (new Set(receipt.evidenceIds).size !== receipt.evidenceIds.length) {
      return fail('DUPLICATE_EVIDENCE');
    }
    byWork.set(receipt.workId, receipt);
  }

  if (requestedWorkIds.some((id) => !byWork.has(id)) ||
      [...byWork.keys()].some((id) => !requestedWorkIds.includes(id))) {
    return fail('WORK_SCOPE_MISMATCH');
  }

  const works = requestedWorkIds.map((workId) => {
    const receipt = byWork.get(workId);
    return Object.freeze({
      workId,
      editionId: receipt.editionId,
      manifestRevision: receipt.manifestRevision,
      progressRevision: receipt.progressRevision,
      evidenceIds: Object.freeze([...receipt.evidenceIds])
    });
  });
  const evidence = works.flatMap((work) =>
    work.evidenceIds.map((evidenceId) => Object.freeze({ workId: work.workId, evidenceId }))
  );
  return Object.freeze({
    status: 'authorized',
    works: Object.freeze(works),
    evidence: Object.freeze(evidence)
  });
}

module.exports = { authorizeCrossWorkEvidence, snapshotJson };
