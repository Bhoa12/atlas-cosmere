import test from 'node:test';
import assert from 'node:assert/strict';
import { authorizeCrossWorkEvidence as authorize } from '../../src/hoid/crossWorkSpoilerPolicy.mjs';

const reader = { status:'confirmed', completedWorkIds:['book-a'], revision:'reader-3' };
const evidence = { evidenceId:'ev-1', sourceWorkId:'book-b', requiredCompletedWorkIds:['book-a'], policyRevision:'policy-2' };
const policy = { revision:'policy-2', evidenceRequirements:{'ev-1':['book-a']} };

test('allows only explicitly declared, satisfied prerequisite scope', () => {
  assert.deepEqual(authorize(reader,evidence,policy), {allowed:true,evidenceId:'ev-1'});
});
test('denies unknown evidence policy entries, even if caller claims no prerequisites', () => {
  assert.equal(authorize(reader,{...evidence,evidenceId:'unlisted',requiredCompletedWorkIds:[]},policy).reason,'policy-unknown');
});
test('denies incomplete prerequisites and returns only missing work identifiers', () => {
  const result=authorize({...reader,completedWorkIds:[]},evidence,policy);
  assert.equal(result.reason,'prerequisite-incomplete');
  assert.deepEqual(result.missingWorkIds,['book-a']);
});
test('denies caller-supplied scope that differs from policy', () => {
  assert.equal(authorize(reader,{...evidence,requiredCompletedWorkIds:[]},policy).reason,'scope-mismatch');
});
test('denies stale policy revisions and unknown progress', () => {
  assert.equal(authorize(reader,{...evidence,policyRevision:'policy-1'},policy).reason,'stale-policy');
  assert.equal(authorize({...reader,status:'unknown'},evidence,policy).reason,'progress-unknown');
});
test('fails closed on duplicate or malformed identifiers', () => {
  assert.equal(authorize(reader,{...evidence,requiredCompletedWorkIds:['book-a','book-a']},policy).reason,'scope-mismatch');
  assert.equal(authorize({...reader,completedWorkIds:[null]},evidence,policy).reason,'invalid-input');
});
