import test from 'node:test';
import assert from 'node:assert/strict';
import { validateSourceProvenanceRecord as validate } from './source-provenance-record.validator.mjs';

const declared = () => ({
  schemaVersion: 1, workId: 'the-final-empire', editionId: 'unknown-edition',
  sourceId: 'cosmere-epub-declaration', lifecycle: 'declared_not_located',
  access: 'unavailable', ingestion: { status: 'not_started' },
  narrativeAuthorization: 'disabled'
});
const indexed = () => ({
  ...declared(), lifecycle: 'evidence_indexed', access: 'local_bytes_verified',
  ingestion: { status: 'evidence_indexed', sha256: 'a'.repeat(64),
    manifestSha256: 'b'.repeat(64), readingUnitCount: 34, verifiedAt: '2026-12-16T05:00:00Z' },
  narrativeAuthorization: 'evidence_scoped'
});
const codes = value => validate(value).map(x => x.code);

test('accepts a declared metadata-only record', () => assert.deepEqual(validate(declared()), []));
test('checks nested enums and rejects malformed digest', () => {
  const x = indexed(); x.ingestion.sha256 = 'not-a-hash';
  assert.ok(codes(x).includes('invalid_sha256'));
});
test('rejects unknown nested ingestion and rights properties', () => {
  const x = declared(); x.ingestion.extra = true; x.rights = { sourceType: 'user_supplied_private', extra: 1 };
  assert.equal(codes(x).filter(c => c === 'unknown_property').length, 2);
});
test('requires indexed source bytes, hashes, units and timestamp', () => {
  const x = indexed(); delete x.ingestion.manifestSha256; delete x.ingestion.readingUnitCount;
  assert.ok(codes(x).includes('indexed_manifest_hash_required'));
  assert.ok(codes(x).includes('indexed_unit_count_required'));
});
test('does not invoke getters', () => {
  let invoked = false; const x = declared();
  Object.defineProperty(x, 'workId', { enumerable: true, get() { invoked = true; return 'the-final-empire'; } });
  assert.ok(codes(x).includes('accessor_not_allowed')); assert.equal(invoked, false);
});
test('rejects class instances and symbol keys', () => {
  class Record {} const x = Object.assign(new Record(), declared());
  assert.ok(codes(x).includes('non_plain_object'));
  const y = declared(); y[Symbol('hidden')] = true;
  assert.ok(codes(y).includes('symbol_keys_not_allowed'));
});
test('metadata and structural stages cannot claim narrative authorization', () => {
  const x = declared(); x.lifecycle = 'structure_verified'; x.access = 'local_bytes_verified';
  x.narrativeAuthorization = 'evidence_scoped';
  assert.ok(codes(x).includes('structure_is_not_narrative_evidence'));
});
test('quarantined records must remain non-narrative', () => {
  const x = declared(); x.lifecycle = 'quarantined'; x.narrativeAuthorization = 'metadata_only';
  assert.ok(codes(x).includes('quarantine_must_be_disabled'));
});
test('rejects a client claim that full text may be uploaded', () => {
  const x = declared(); x.rights = { sourceType: 'user_supplied_private', fullTextMayBeUploaded: true };
  assert.ok(codes(x).includes('must_be_false'));
});
test('rejects unsafe numeric unit counts and invalid timestamps', () => {
  const x = indexed(); x.ingestion.readingUnitCount = Number.MAX_SAFE_INTEGER + 1; x.ingestion.verifiedAt = 'yesterday';
  assert.ok(codes(x).includes('invalid_reading_unit_count'));
  assert.ok(codes(x).includes('invalid_datetime'));
});

test('evidence-indexed records cannot claim metadata-only authorization scope', () => {
  const x = indexed(); x.narrativeAuthorization = 'metadata_only';
  assert.ok(codes(x).includes('indexed_authorization_scope_required'));
});

test('located but unverified bytes cannot be treated as verified or ingested', () => {
  const x = declared(); x.lifecycle = 'located_unverified'; x.access = 'local_bytes_unverified';
  assert.deepEqual(validate(x), []);
  x.access = 'local_bytes_verified';
  assert.ok(codes(x).includes('located_bytes_must_be_unverified'));
  x.access = 'local_bytes_unverified'; x.ingestion.status = 'evidence_indexed';
  assert.ok(codes(x).includes('unverified_source_must_not_be_ingested'));
});
test('quarantined sources cannot retain an evidence-indexed ingestion state', () => {
  const x = indexed(); x.lifecycle = 'quarantined'; x.narrativeAuthorization = 'disabled';
  assert.ok(codes(x).includes('quarantine_cannot_expose_indexed_evidence'));
});
