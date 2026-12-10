'use strict';

/**
 * Explicit reading grants. Cross-work relationships are descriptive only:
 * they never confer reading permission.
 */

function isRecord(value) {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return false;
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

function validateGrant(grant) {
  if (!isRecord(grant)) return { ok: false, reason: 'invalid_grant' };
  const keys = Object.keys(grant).sort();
  const expected = ['editionId', 'maxOrdinal', 'workId'];
  if (keys.length !== expected.length || keys.some((key, i) => key !== expected[i])) {
    return { ok: false, reason: 'invalid_grant_shape' };
  }
  if (![grant.workId, grant.editionId].every(v => typeof v === 'string' && v.trim().length > 0)) {
    return { ok: false, reason: 'invalid_identity' };
  }
  if (!Number.isSafeInteger(grant.maxOrdinal) || grant.maxOrdinal < 0) {
    return { ok: false, reason: 'invalid_boundary' };
  }
  return { ok: true };
}

function authorizeReadingScope(request, grants) {
  if (!isRecord(request) || !Array.isArray(grants)) {
    return { allowed: false, reason: 'invalid_request' };
  }
  const { workId, editionId, fromOrdinal, toOrdinal } = request;
  if (![workId, editionId].every(v => typeof v === 'string' && v.trim())) {
    return { allowed: false, reason: 'invalid_identity' };
  }
  if (!Number.isSafeInteger(fromOrdinal) || !Number.isSafeInteger(toOrdinal) ||
      fromOrdinal < 0 || toOrdinal < fromOrdinal) {
    return { allowed: false, reason: 'invalid_interval' };
  }

  // Reject malformed grants rather than silently ignoring a potentially
  // ambiguous authorization record.
  for (const grant of grants) {
    const validation = validateGrant(grant);
    if (!validation.ok) return { allowed: false, reason: validation.reason };
  }

  const grant = grants.find(item =>
    item.workId === workId && item.editionId === editionId
  );
  if (!grant) return { allowed: false, reason: 'no_explicit_grant' };
  if (toOrdinal > grant.maxOrdinal) {
    return { allowed: false, reason: 'beyond_granted_boundary' };
  }
  return { allowed: true, reason: 'explicit_grant' };
}

function describeWorkRelations(relations) {
  if (!Array.isArray(relations)) return { ok: false, reason: 'invalid_relations' };
  const seen = new Set();
  for (const relation of relations) {
    if (!isRecord(relation) ||
        typeof relation.fromWorkId !== 'string' || !relation.fromWorkId.trim() ||
        typeof relation.toWorkId !== 'string' || !relation.toWorkId.trim() ||
        typeof relation.kind !== 'string' || !relation.kind.trim()) {
      return { ok: false, reason: 'invalid_relation' };
    }
    const key = [relation.fromWorkId, relation.toWorkId, relation.kind].join('\u0000');
    if (seen.has(key)) return { ok: false, reason: 'duplicate_relation' };
    seen.add(key);
  }
  // Deliberately return metadata only. Relations never authorize evidence.
  return { ok: true, relations: relations.map(({ fromWorkId, toWorkId, kind }) =>
    ({ fromWorkId, toWorkId, kind })) };
}

module.exports = { authorizeReadingScope, describeWorkRelations, validateGrant };
