'use strict';

const SCOPE_FIELDS = ['workId', 'editionId', 'manifestRevision'];
const RECEIPT_TYPES = {
  readerId: 'string', workId: 'string', editionId: 'string',
  manifestRevision: 'string', revision: 'integer',
  completedThroughChapter: 'integer', issuedAt: 'integer', signature: 'string'
};
const RECEIPT_FIELDS = Object.keys(RECEIPT_TYPES);

function deny(code) {
  return Object.freeze({ allowed: false, code, works: Object.freeze([]), records: Object.freeze([]) });
}
function nonEmpty(value) { return typeof value === 'string' && value.trim().length > 0; }
function ownPlainObject(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}
function readDataProperties(value, allowedFields) {
  if (!ownPlainObject(value)) return null;
  const keys = Reflect.ownKeys(value);
  if (keys.some(key => typeof key !== 'string' || (allowedFields && !allowedFields.includes(key)))) return null;
  const result = Object.create(null);
  for (const key of keys) {
    const descriptor = Object.getOwnPropertyDescriptor(value, key);
    if (!descriptor || !Object.prototype.hasOwnProperty.call(descriptor, 'value')) return null;
    result[key] = descriptor.value;
  }
  return result;
}
function snapshotJson(value, state = { nodes: 0 }, depth = 0) {
  if (depth > 8 || ++state.nodes > 512) throw new TypeError('Snapshot bounds exceeded');
  if (value === null || typeof value === 'string' || typeof value === 'boolean') return value;
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (Array.isArray(value)) {
    const out = [];
    for (let i = 0; i < value.length; i++) {
      const d = Object.getOwnPropertyDescriptor(value, String(i));
      if (!d || !Object.prototype.hasOwnProperty.call(d, 'value')) throw new TypeError('Invalid array entry');
      out.push(snapshotJson(d.value, state, depth + 1));
    }
    if (Reflect.ownKeys(value).some(k => k !== 'length' && !(typeof k === 'string' && /^(0|[1-9]\\d*)$/.test(k) && Number(k) < value.length))) throw new TypeError('Invalid array property');
    return Object.freeze(out);
  }
  const fields = readDataProperties(value);
  if (!fields) throw new TypeError('Expected plain data object');
  const out = Object.create(null);
  for (const [key, item] of Object.entries(fields)) out[key] = snapshotJson(item, state, depth + 1);
  return Object.freeze(out);
}
function snapshotScope(value) {
  const data = readDataProperties(value, SCOPE_FIELDS);
  if (!data || SCOPE_FIELDS.some(k => !nonEmpty(data[k])) || Object.keys(data).length !== 3) return null;
  return Object.freeze(data);
}
function snapshotReceipt(value) {
  const data = readDataProperties(value, RECEIPT_FIELDS);
  if (!data || Object.keys(data).length !== RECEIPT_FIELDS.length) return null;
  for (const [key, type] of Object.entries(RECEIPT_TYPES)) {
    if (type === 'string' ? !nonEmpty(data[key]) : !Number.isSafeInteger(data[key]) || data[key] < 0) return null;
  }
  if (data.revision < 1 || data.completedThroughChapter < 0 || data.issuedAt < 1) return null;
  return Object.freeze(data);
}
function validatePlan(input) {
  if (!Array.isArray(input) || input.length < 1 || input.length > 12) return null;
  const scopes = [], seen = new Set();
  for (let i = 0; i < input.length; i++) {
    const d = Object.getOwnPropertyDescriptor(input, String(i));
    if (!d || !Object.prototype.hasOwnProperty.call(d, 'value')) return null;
    const scope = snapshotScope(d.value);
    if (!scope || seen.has(scope.workId)) return null;
    seen.add(scope.workId);
    scopes.push(scope);
  }
  if (Reflect.ownKeys(input).some(k => k !== 'length' && !(typeof k === 'string' && /^(0|[1-9]\\d*)$/.test(k) && Number(k) < input.length))) return null;
  return Object.freeze(scopes);
}
function snapshotReceiptSet(input, scopes) {
  const raw = readDataProperties(input);
  if (!raw) return { error: 'INVALID_RECEIPT_SET' };
  const expected = new Set(scopes.map(s => s.workId));
  if (Object.keys(raw).some(k => !expected.has(k))) return { error: 'UNEXPECTED_RECEIPT_SCOPE' };
  const receipts = Object.create(null);
  for (const scope of scopes) {
    if (!Object.prototype.hasOwnProperty.call(raw, scope.workId)) return { error: 'MISSING_WORK_RECEIPT' };
    const receipt = snapshotReceipt(raw[scope.workId]);
    if (!receipt) return { error: 'INVALID_WORK_RECEIPT' };
    receipts[scope.workId] = receipt;
  }
  return { receipts: Object.freeze(receipts) };
}

/** Provider-neutral, all-or-nothing coordination of independently authorized work scopes. */
function createCrossWorkAuthorization({ authorizeWork }) {
  if (typeof authorizeWork !== 'function') throw new TypeError('authorizeWork port is required');
  return Object.freeze({
    async authorize({ plan: planInput, receipts: receiptInput, authenticatedReaderId }) {
      if (!nonEmpty(authenticatedReaderId)) return deny('MISSING_AUTHENTICATED_READER');
      const plan = validatePlan(planInput);
      if (!plan) return deny('INVALID_OR_DUPLICATE_WORK_PLAN');
      const receiptSet = snapshotReceiptSet(receiptInput, plan);
      if (receiptSet.error) return deny(receiptSet.error);
      const receipts = receiptSet.receipts;
      for (const scope of plan) {
        const receipt = receipts[scope.workId];
        if (receipt.readerId !== authenticatedReaderId || receipt.workId !== scope.workId ||
            receipt.editionId !== scope.editionId || receipt.manifestRevision !== scope.manifestRevision) {
          return deny('MISSING_OR_MISMATCHED_WORK_RECEIPT');
        }
      }
      const works = [];
      for (const scope of plan) {
        let result;
        try {
          result = await authorizeWork({ scope, receipt: receipts[scope.workId], authenticatedReaderId });
        } catch {
          return deny('WORK_AUTHORIZATION_UNAVAILABLE');
        }
        if (!result || result.allowed !== true || !Array.isArray(result.records)) return deny('WORK_NOT_AUTHORIZED');
        let records;
        try { records = result.records.map(record => snapshotJson(record)); }
        catch { return deny('INVALID_EVIDENCE_RECORD'); }
        for (const record of records) {
          if (!record || record.workId !== scope.workId || record.editionId !== scope.editionId ||
              record.manifestRevision !== scope.manifestRevision ||
              !Number.isSafeInteger(record.chapterStart) || !Number.isSafeInteger(record.chapterEnd) ||
              record.chapterStart < 0 || record.chapterEnd < record.chapterStart ||
              record.chapterEnd > receipts[scope.workId].completedThroughChapter) {
            return deny('CROSS_SCOPE_OR_UNAUTHORIZED_CHAPTER_RECORD');
          }
        }
        if (result.progressRevision !== undefined &&
            (!Number.isSafeInteger(result.progressRevision) || result.progressRevision < 0)) return deny('INVALID_PROGRESS_REVISION');
        works.push(Object.freeze({
          workId: scope.workId,
          progressRevision: result.progressRevision ?? null,
          records: Object.freeze(records)
        }));
      }
      const frozenWorks = Object.freeze(works);
      return Object.freeze({
        allowed: true, code: 'ALL_WORKS_AUTHORIZED', readerId: authenticatedReaderId,
        works: frozenWorks, records: Object.freeze(frozenWorks.flatMap(w => w.records))
      });
    }
  });
}

module.exports = { validatePlan, createCrossWorkAuthorization };
