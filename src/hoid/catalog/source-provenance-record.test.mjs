import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const schema = JSON.parse(await readFile(
  new URL('./source-provenance-record.schema.json', import.meta.url), 'utf8'
));

function validate(record) {
  const errors = [];
  if (record.schemaVersion !== 1) errors.push('schemaVersion');
  for (const key of schema.required) if (!(key in record)) errors.push(key);
  for (const key of Object.keys(record)) {
    if (!schema.properties[key]) errors.push('unknown:' + key);
  }
  if (record.lifecycle === 'declared_not_located' &&
      (record.access !== 'unavailable' || record.narrativeAuthorization !== 'disabled')) {
    errors.push('declared-state-invariant');
  }
  if (record.lifecycle === 'located_unverified' &&
      record.narrativeAuthorization !== 'disabled') errors.push('unverified-invariant');
  if (record.lifecycle === 'evidence_indexed') {
    if (record.access !== 'local_bytes_verified' ||
        record.ingestion?.status !== 'evidence_indexed' ||
        !['disabled', 'evidence_scoped'].includes(record.narrativeAuthorization)) {
      errors.push('indexed-state-invariant');
    }
    if (!/^[a-f0-9]{64}$/.test(record.ingestion?.sha256 ?? '') ||
        !/^[a-f0-9]{64}$/.test(record.ingestion?.manifestSha256 ?? '')) {
      errors.push('missing-integrity-hash');
    }
  }
  return errors;
}

const declared = {
  schemaVersion: 1, workId: 'the-final-empire', editionId: 'unknown-edition',
  sourceId: 'cosmere-epub-declaration', lifecycle: 'declared_not_located',
  access: 'unavailable', ingestion: { status: 'not_started' },
  narrativeAuthorization: 'disabled'
};

test('accepts a metadata-only declaration without implying ingestion', () => {
  assert.deepEqual(validate(declared), []);
});

test('rejects narrative authorization on an unlocated source', () => {
  assert.ok(validate({ ...declared, narrativeAuthorization: 'evidence_scoped' })
    .includes('declared-state-invariant'));
});

test('rejects unknown fields instead of silently trusting them', () => {
  assert.ok(validate({ ...declared, verified: true }).some(x => x.startsWith('unknown:')));
});

test('rejects indexed sources without local-byte and manifest hashes', () => {
  const indexed = { ...declared, lifecycle: 'evidence_indexed',
    access: 'local_bytes_verified', ingestion: { status: 'evidence_indexed' },
    narrativeAuthorization: 'evidence_scoped' };
  assert.ok(validate(indexed).includes('missing-integrity-hash'));
});

test('requires hashes before an indexed source can be authorized', () => {
  const indexed = { ...declared, lifecycle: 'evidence_indexed',
    access: 'local_bytes_verified',
    ingestion: { status: 'evidence_indexed', sha256: 'a'.repeat(64), manifestSha256: 'b'.repeat(64) },
    narrativeAuthorization: 'evidence_scoped' };
  assert.deepEqual(validate(indexed), []);
});
