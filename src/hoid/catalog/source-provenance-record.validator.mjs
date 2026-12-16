const IDENTIFIER = /^[a-z0-9][a-z0-9-]{1,79}$/;
const EDITION = /^[a-z0-9][a-z0-9._-]{1,79}$/;
const SHA256 = /^[a-f0-9]{64}$/;
const LIFECYCLES = new Set([
  'declared_not_located', 'located_unverified', 'verified_metadata_only',
  'structure_verified', 'evidence_indexed', 'quarantined'
]);
const ACCESS = new Set(['unavailable', 'metadata_only', 'local_bytes_unverified', 'local_bytes_verified']);
const INGESTION = new Set(['not_started', 'metadata_only', 'structure_only', 'evidence_indexed', 'failed']);
const AUTH = new Set(['disabled', 'metadata_only', 'evidence_scoped']);
const SOURCE_TYPES = new Set(['user_supplied_private', 'public_publisher_sample', 'public_metadata']);

function plainRecord(value, path, errors) {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) {
    errors.push({ path, code: 'expected_object' });
    return null;
  }
  const proto = Object.getPrototypeOf(value);
  if (proto !== Object.prototype && proto !== null) {
    errors.push({ path, code: 'non_plain_object' });
    return null;
  }
  const descriptors = Object.getOwnPropertyDescriptors(value);
  if (Object.getOwnPropertySymbols(value).length) errors.push({ path, code: 'symbol_keys_not_allowed' });
  for (const [key, descriptor] of Object.entries(descriptors)) {
    if (!Object.hasOwn(descriptor, 'value')) errors.push({ path: path + '.' + key, code: 'accessor_not_allowed' });
  }
  return descriptors;
}

function allowedKeys(descriptors, keys, path, errors) {
  if (!descriptors) return;
  for (const key of Object.keys(descriptors)) {
    if (!keys.has(key)) errors.push({ path: path + '.' + key, code: 'unknown_property' });
  }
}
function required(descriptors, keys, path, errors) {
  if (!descriptors) return;
  for (const key of keys) if (!Object.hasOwn(descriptors, key)) errors.push({ path: path + '.' + key, code: 'required' });
}
function val(descriptors, key) {
  return descriptors && Object.hasOwn(descriptors, key) && Object.hasOwn(descriptors[key], 'value')
    ? descriptors[key].value : undefined;
}
function string(value, path, errors, min = 1, max = 1024, pattern = null) {
  if (typeof value !== 'string' || value.length < min || value.length > max || (pattern && !pattern.test(value))) {
    errors.push({ path, code: 'invalid_string' });
  }
}
function oneOf(value, set, path, errors) {
  if (!set.has(value)) errors.push({ path, code: 'invalid_enum' });
}

/**
 * Validates untrusted runtime records against the complete source provenance contract.
 * It never reads accessor-backed properties and returns stable path/code diagnostics.
 */
function validateSourceProvenanceRecordUnsafe(record) {
  const errors = [];
  const root = plainRecord(record, '$', errors);
  if (!root) return errors;
  allowedKeys(root, new Set(['schemaVersion','workId','editionId','sourceId','lifecycle','access','ingestion','narrativeAuthorization','rights','language']), '$', errors);
  required(root, ['schemaVersion','workId','editionId','sourceId','lifecycle','access','ingestion','narrativeAuthorization'], '$', errors);
  if (val(root, 'schemaVersion') !== 1) errors.push({ path: '$.schemaVersion', code: 'unsupported_version' });
  string(val(root,'workId'), '$.workId', errors, 2, 80, IDENTIFIER);
  string(val(root,'editionId'), '$.editionId', errors, 2, 80, EDITION);
  string(val(root,'sourceId'), '$.sourceId', errors, 2, 80, IDENTIFIER);
  const lifecycle = val(root,'lifecycle'), access = val(root,'access'), auth = val(root,'narrativeAuthorization');
  oneOf(lifecycle, LIFECYCLES, '$.lifecycle', errors);
  oneOf(access, ACCESS, '$.access', errors);
  oneOf(auth, AUTH, '$.narrativeAuthorization', errors);

  const ingestion = plainRecord(val(root,'ingestion'), '$.ingestion', errors);
  if (ingestion) {
    allowedKeys(ingestion, new Set(['status','sha256','manifestSha256','readingUnitCount','verifiedAt']), '$.ingestion', errors);
    required(ingestion, ['status'], '$.ingestion', errors);
    const status = val(ingestion,'status');
    oneOf(status, INGESTION, '$.ingestion.status', errors);
    for (const key of ['sha256','manifestSha256']) {
      const digest = val(ingestion,key);
      if (digest !== undefined && (typeof digest !== 'string' || !SHA256.test(digest))) {
        errors.push({ path: '$.ingestion.' + key, code: 'invalid_sha256' });
      }
    }
    const count = val(ingestion,'readingUnitCount');
    if (count !== undefined && (!Number.isSafeInteger(count) || count < 1)) {
      errors.push({ path: '$.ingestion.readingUnitCount', code: 'invalid_reading_unit_count' });
    }
    const verifiedAt = val(ingestion,'verifiedAt');
    if (verifiedAt !== undefined && (typeof verifiedAt !== 'string' || !/^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}(?:\.[0-9]+)?(?:Z|[+-][0-9]{2}:[0-9]{2})$/.test(verifiedAt) || !Number.isFinite(Date.parse(verifiedAt)))) {
      errors.push({ path: '$.ingestion.verifiedAt', code: 'invalid_datetime' });
    }
  }

  if (lifecycle === 'declared_not_located') {
    if (access !== 'unavailable') errors.push({ path: '$.access', code: 'declared_must_be_unavailable' });
    if (auth !== 'disabled') errors.push({ path: '$.narrativeAuthorization', code: 'declared_must_be_disabled' });
    if (val(ingestion,'status') !== 'not_started') errors.push({ path: '$.ingestion.status', code: 'declared_must_not_be_ingested' });
  }
  if (lifecycle === 'located_unverified') {
    if (access !== 'local_bytes_unverified') errors.push({ path: '$.access', code: 'located_bytes_must_be_unverified' });
    if (val(ingestion,'status') !== 'not_started') errors.push({ path: '$.ingestion.status', code: 'unverified_source_must_not_be_ingested' });
    if (auth !== 'disabled') errors.push({ path: '$.narrativeAuthorization', code: 'unverified_must_be_disabled' });
  }
  if (lifecycle === 'verified_metadata_only' && !['disabled','metadata_only'].includes(auth)) errors.push({ path: '$.narrativeAuthorization', code: 'metadata_only_scope_required' });
  if (lifecycle === 'structure_verified' && !['disabled','metadata_only'].includes(auth)) errors.push({ path: '$.narrativeAuthorization', code: 'structure_is_not_narrative_evidence' });
  if (lifecycle === 'evidence_indexed') {
    if (!['disabled','evidence_scoped'].includes(auth)) errors.push({ path: '$.narrativeAuthorization', code: 'indexed_authorization_scope_required' });
    if (access !== 'local_bytes_verified') errors.push({ path: '$.access', code: 'indexed_requires_verified_bytes' });
    if (val(ingestion,'status') !== 'evidence_indexed') errors.push({ path: '$.ingestion.status', code: 'indexed_status_required' });
    if (!SHA256.test(val(ingestion,'sha256') ?? '')) errors.push({ path: '$.ingestion.sha256', code: 'indexed_hash_required' });
    if (!SHA256.test(val(ingestion,'manifestSha256') ?? '')) errors.push({ path: '$.ingestion.manifestSha256', code: 'indexed_manifest_hash_required' });
    if (!Number.isSafeInteger(val(ingestion,'readingUnitCount')) || val(ingestion,'readingUnitCount') < 1) errors.push({ path: '$.ingestion.readingUnitCount', code: 'indexed_unit_count_required' });
    if (typeof val(ingestion,'verifiedAt') !== 'string' || !Number.isFinite(Date.parse(val(ingestion,'verifiedAt')))) errors.push({ path: '$.ingestion.verifiedAt', code: 'indexed_timestamp_required' });
  }
  if (lifecycle === 'quarantined') {
    if (auth !== 'disabled') errors.push({ path: '$.narrativeAuthorization', code: 'quarantine_must_be_disabled' });
    if (val(ingestion,'status') === 'evidence_indexed') errors.push({ path: '$.ingestion.status', code: 'quarantine_cannot_expose_indexed_evidence' });
  }

  if (Object.hasOwn(root,'language')) string(val(root,'language'), '$.language', errors, 2, 16);
  if (Object.hasOwn(root,'rights')) {
    const rights = plainRecord(val(root,'rights'), '$.rights', errors);
    if (rights) {
      allowedKeys(rights, new Set(['sourceType','fullTextMayBeUploaded','notes']), '$.rights', errors);
      if (Object.hasOwn(rights,'sourceType')) oneOf(val(rights,'sourceType'), SOURCE_TYPES, '$.rights.sourceType', errors);
      if (Object.hasOwn(rights,'fullTextMayBeUploaded') && val(rights,'fullTextMayBeUploaded') !== false) errors.push({ path: '$.rights.fullTextMayBeUploaded', code: 'must_be_false' });
      if (Object.hasOwn(rights,'notes')) string(val(rights,'notes'), '$.rights.notes', errors, 0, 500);
    }
  }
  return errors;
}


export function validateSourceProvenanceRecord(record) {
  try {
    return validateSourceProvenanceRecordUnsafe(record);
  } catch {
    return [{ path: '$', code: 'inspection_failed' }];
  }
}
