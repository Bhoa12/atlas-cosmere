'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { createHoidRuntime } = require('./createHoidRuntime.cjs');

const command = { userId:'u1', workId:'mistborn-era1', editionId:'ed1', question:'Explain the scene so far' };
const progress = { userId:'u1', workId:'mistborn-era1', editionId:'ed1', manifestRevision:'m1', chapterOrdinal:12, revision:7 };
const evidence = [{ evidenceId:'ev1', workId:'mistborn-era1', editionId:'ed1', manifestRevision:'m1', chapterOrdinal:8 }];
function ports(overrides={}) {
  let reads=0;
  return {
    readProgress: async () => { reads++; return overrides.changed && reads > 1 ? {...progress, revision:8} : progress; },
    retrieveEvidence: async () => overrides.future ? [{...evidence[0],chapterOrdinal:13}] : evidence,
    generateDraft: async () => ({ response:'A supported explanation.', claims:[{id:'c1',text:'Claim grounded in evidence'}] }),
    reviewClaims: async ({payloadDigest}) => overrides.badReview ? {approved:true,payloadDigest:'wrong',reviewerId:'r1',decisions:[{support:'supported',spoiler:'none'}]} : {approved:true,payloadDigest,reviewerId:'r1',decisions:[{support:'supported',spoiler:'none'}]},
    publishAtomically: async () => ({committed:true}),
    ...overrides.ports
  };
}

test('publishes only after review and unchanged progress', async () => {
  const result = await createHoidRuntime(ports()).answer(command);
  assert.equal(result.status,'published');
});
test('rejects future chapter evidence', async () => {
  const result = await createHoidRuntime(ports({future:true})).answer(command);
  assert.equal(result.reason,'evidence-out-of-scope');
});
test('rejects stale semantic receipt', async () => {
  const result = await createHoidRuntime(ports({badReview:true})).answer(command);
  assert.equal(result.reason,'semantic-review-rejected');
});
test('rejects progress changed during review', async () => {
  const result = await createHoidRuntime(ports({changed:true})).answer(command);
  assert.equal(result.reason,'progress-changed');
});
test('requires atomic publication acknowledgement', async () => {
  const result = await createHoidRuntime(ports({ports:{publishAtomically:async()=>({committed:false})}})).answer(command);
  assert.equal(result.reason,'atomic-publication-rejected');
});
