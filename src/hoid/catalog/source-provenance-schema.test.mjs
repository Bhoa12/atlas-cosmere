import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
const schema = JSON.parse(await readFile(new URL('./source-provenance-record.schema.json', import.meta.url), 'utf8'));
const rule = state => schema.allOf.find(entry => entry.if?.properties?.lifecycle?.const === state)?.then;
test('schema encodes every runtime lifecycle state', () => {
  for (const state of schema.properties.lifecycle.enum) assert.ok(rule(state), `missing conditional rule for ${state}`);
});
test('declared sources cannot imply located bytes or narrative access', () => {
  const then = rule('declared_not_located');
  assert.equal(then.properties.access.const, 'unavailable');
  assert.equal(then.properties.narrativeAuthorization.const, 'disabled');
  assert.equal(then.properties.ingestion.properties.status.const, 'not_started');
});
test('metadata and structural verification never authorize narrative evidence', () => {
  for (const state of ['located_unverified','verified_metadata_only','structure_verified']) {
    const auth = rule(state).properties.narrativeAuthorization;
    assert.ok(auth.const === 'disabled' || auth.enum?.every(value => value !== 'evidence_scoped'));
  }
});
test('evidence-indexed records require every integrity field', () => {
  const required = rule('evidence_indexed').properties.ingestion.required;
  for (const field of ['status','sha256','manifestSha256','readingUnitCount','verifiedAt']) assert.ok(required.includes(field));
});
test('quarantined sources are always denied narrative authorization', () => {
  assert.equal(rule('quarantined').properties.narrativeAuthorization.const, 'disabled');
});
