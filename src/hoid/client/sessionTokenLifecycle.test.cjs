'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { createSessionTokenLifecycle } = require('./sessionTokenLifecycle.cjs');

const session = (accessToken, expiresAt) => ({ accessToken, expiresAt });

test('requires both session ports', () => {
  assert.throws(() => createSessionTokenLifecycle(), /required/);
});

test('loads and returns a valid unexpired access token', async () => {
  const lifecycle = createSessionTokenLifecycle({
    loadSession: async () => session('a', 200_000),
    refreshSession: async () => { throw new Error('unexpected'); },
    now: () => 100_000
  });
  assert.equal(await lifecycle.getAccessToken(), 'a');
});

test('refreshes a token inside the configured expiry window', async () => {
  let refreshes = 0;
  const lifecycle = createSessionTokenLifecycle({
    loadSession: async () => session('old', 120_000),
    refreshSession: async () => { refreshes++; return session('new', 300_000); },
    now: () => 100_000,
    refreshSkewMs: 30_000
  });
  assert.equal(await lifecycle.getAccessToken(), 'new');
  assert.equal(refreshes, 1);
});

test('coalesces concurrent refresh requests', async () => {
  let refreshes = 0;
  const lifecycle = createSessionTokenLifecycle({
    loadSession: async () => session('old', 110_000),
    refreshSession: async () => {
      refreshes++;
      await new Promise(resolve => setImmediate(resolve));
      return session('new', 300_000);
    },
    now: () => 100_000,
    refreshSkewMs: 20_000
  });
  const tokens = await Promise.all(Array.from({ length: 8 }, () => lifecycle.getAccessToken()));
  assert.deepEqual(tokens, Array(8).fill('new'));
  assert.equal(refreshes, 1);
});

test('rejects missing and malformed sessions', async () => {
  const lifecycle = createSessionTokenLifecycle({
    loadSession: async () => ({ accessToken: '', expiresAt: 'later' }),
    refreshSession: async () => session('x', 300_000),
    now: () => 100_000
  });
  await assert.rejects(lifecycle.getAccessToken(), /no valid session/);
});

test('uses the refresh port for an expired access token', async () => {
  let refreshes = 0;
  const lifecycle = createSessionTokenLifecycle({
    loadSession: async () => session('expired', 99_999),
    refreshSession: async () => { refreshes++; return session('renewed', 300_000); },
    now: () => 100_000
  });
  assert.equal(await lifecycle.getAccessToken(), 'renewed');
  assert.equal(refreshes, 1);
});

test('clearSession invalidates cached credentials', async () => {
  let loads = 0;
  const lifecycle = createSessionTokenLifecycle({
    loadSession: async () => session('token-' + (++loads), 300_000),
    refreshSession: async () => session('refreshed', 400_000),
    now: () => 100_000
  });
  assert.equal(await lifecycle.getAccessToken(), 'token-1');
  lifecycle.clearSession();
  assert.equal(await lifecycle.getAccessToken(), 'token-2');
});

test('rejects a refresh that completes after session invalidation', async () => {
  let finish;
  const lifecycle = createSessionTokenLifecycle({
    loadSession: async () => session('old', 110_000),
    refreshSession: () => new Promise(resolve => { finish = resolve; }),
    now: () => 100_000,
    refreshSkewMs: 20_000
  });
  const pending = lifecycle.getAccessToken();
  await new Promise(resolve => setImmediate(resolve));
  lifecycle.clearSession();
  finish(session('stale-refresh', 300_000));
  await assert.rejects(pending, /session changed/);
});

test('an old refresh cannot clear a newer in-flight refresh after logout', async () => {
  const pendingResolvers = [];
  let loads = 0;
  const lifecycle = createSessionTokenLifecycle({
    loadSession: async () => session('old-' + (++loads), 110_000),
    refreshSession: () => new Promise(resolve => pendingResolvers.push(resolve)),
    now: () => 100_000,
    refreshSkewMs: 20_000
  });
  const first = lifecycle.getAccessToken();
  await new Promise(resolve => setImmediate(resolve));
  lifecycle.clearSession();
  const second = lifecycle.getAccessToken();
  await new Promise(resolve => setImmediate(resolve));
  pendingResolvers[0](session('stale', 300_000));
  await assert.rejects(first, /session changed/);
  pendingResolvers[1](session('current', 400_000));
  assert.equal(await second, 'current');
});
