'use strict';

const SCOPE_FIELDS = ['workId', 'editionId', 'manifestRevision'];
const RECEIPT_FIELDS = ['readerId', 'workId', 'editionId', 'manifestRevision', 'revision', 'completedThroughChapter', 'issuedAt', 'signature'];

function deny(code) {
  return Object.freeze({ allowed: false, code, works: Object.freeze([]), records: Object.freeze([]) });
}

function plainSnapshot(value, fields) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const proto = Object.getPrototypeOf(value);
  if (proto !== Object.prototype && proto !== null) return null;
  if (Reflect.ownKeys(value).some(key => typeof key !== 'string' || !fields.includes(key))) return null;
  const copy = Object.create(null);
  for (const field of fields) {
    const descriptor = Object.getOwnPropertyDescriptor(value, field);
    if (!descriptor || !Object.prototype.hasOwnProperty.call(descriptor, 'value')) return null;
    const item = descriptor.value;
    if (typeof item !== 'string' || !item.trim()) return null;
    copy[field] = item;
  }
  return Object.freeze(copy);
}

function snapshotReceiptSet(input, scopes) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return null;
  const proto = Object.getPrototypeOf(input);
  if (proto !== Object.prototype && proto !== null) return null;
  const keys = Reflect.ownKeys(input);
  if (keys.some(key => typeof key !== 'string' || !scopes.some(scope => scope.workId === key))) return null;
  const result = Object.create(null);
  for (const key of keys) {
    const descriptor = Object.getOwnPropertyDescriptor(input, key);
    if (!descriptor || !Object.prototype.hasOwnProperty.call(descriptor, 'value')) return null;
    const receipt = plainSnapshot(descriptor.value, RECEIPT_FIELDS);
    if (!receipt) return null;
    result[key] = receipt;
  }
  return Object.freeze(result);
}

function validatePlan(plan) {
  if (!Array.isArray(plan) || plan.length < 1 || plan.length > 12) return null;
  const scopes = [], seen = new Set();
  for (const item of plan) {
    const scope = plainSnapshot(item, SCOPE_FIELDS);
    if (!scope || seen.has(scope.workId)) return null;
    seen.add(scope.workId);
    scopes.push(scope);
  }
  return Object.freeze(scopes);
}

/** All-or-nothing orchestration over independently authorized work scopes. */
function createCrossWorkAuthorization({ authorizeWork }) {
  if (typeof authorizeWork !== 'function') throw new TypeError('authorizeWork port is required');

  return Object.freeze({
    async authorize({ plan: planInput, receipts: receiptInput, authenticatedReaderId }) {
      if (typeof authenticatedReaderId !== 'string' || !authenticatedReaderId.trim()) return deny('MISSING_AUTHENTICATED_READER');
      const plan = validatePlan(planInput);
      if (!plan) return deny('INVALID_OR_DUPLICATE_WORK_PLAN');
      const receipts = snapshotReceiptSet(receiptInput, plan);
      if (!receipts) return deny('INVALID_OR_UNEXPECTED_RECEIPT_SET');

      const results = [];
      for (const scope of plan) {
        const receipt = receipts[scope.workId];
        if (!receipt || receipt.readerId !== authenticatedReaderId ||
            receipt.workId !== scope.workId || receipt.editionId !== scope.editionId ||
            receipt.manifestRevision !== scope.manifestRevision) return deny('MISSING_OR_MISMATCHED_WORK_RECEIPT');
        let result;
        try { result = await authorizeWork({ scope, receipt, authenticatedReaderId }); }
        catch { return deny('WORK_AUTHORIZATION_UNAVAILABLE'); }
        if (!result || result.allowed !== true || !Array.isArray(result.records)) return deny('WORK_NOT_AUTHORIZED');
        for (const record of result.records) {
          if (!record || record.workId !== scope.workId || record.editionId !== scope.editionId ||
              record.manifestRevision !== scope.manifestRevision) return deny('CROSS_WORK_RECORD_LEAK');
        }
        results.push(Object.freeze({
          workId: scope.workId,
          progressRevision: Number.isSafeInteger(result.progressRevision) ? result.progressRevision : null,
          records: Object.freeze([...result.records])
        }));
      }
      return Object.freeze({
        allowed: true, code: 'ALL_WORKS_AUTHORIZED', readerId: authenticatedReaderId,
        works: Object.freeze(results), records: Object.freeze(results.flatMap(item => item.records))
      });
    }
  });
}

module.exports = { validatePlan, createCrossWorkAuthorization };
