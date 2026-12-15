import test from 'node:test';
import assert from 'node:assert/strict';
import { legacyChatDecision } from './legacyChatGuard.mjs';

test('legacy client chat always abstains until an authenticated gateway exists', () => {
  const decision = legacyChatDecision();
  assert.equal(decision.allowed, false);
  assert.equal(decision.code, 'HOID_GATEWAY_NOT_CONFIGURED');
  assert.equal(Object.isFrozen(decision), true);
  assert.match(decision.message, /servicio seguro/);
});
