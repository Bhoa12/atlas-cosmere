import test from "node:test";
import assert from "node:assert/strict";
import { MOBILE_CANDIDATES, compareMobileGatewayContracts } from "./mobile-gateway-contract-harness.mjs";

test("the two gateway candidates do not share a request or session-injection contract", () => {
  const result = compareMobileGatewayContracts(
    MOBILE_CANDIDATES.injectedGateway,
    MOBILE_CANDIDATES.screenWiredGateway
  );
  assert.equal(result.requestCompatible, false);
  assert.equal(result.compatible, false);
});

test("the two gateway candidates do not share a published-response contract", () => {
  const result = compareMobileGatewayContracts(
    MOBILE_CANDIDATES.injectedGateway,
    MOBILE_CANDIDATES.screenWiredGateway
  );
  assert.equal(result.responseCompatible, false);
  assert.deepEqual(MOBILE_CANDIDATES.injectedGateway.response,
    ["status", "answerId", "text", "policyVersion"]);
  assert.deepEqual(MOBILE_CANDIDATES.screenWiredGateway.response,
    ["answer", "citations", "progressRevision", "spoilerAuthorization"]);
});

test("the fail-closed screen is not an authenticated gateway integration", () => {
  const candidate = MOBILE_CANDIDATES.failClosed;
  assert.equal(candidate.behavior, "abstain");
  assert.equal(candidate.request, null);
  assert.equal(candidate.response, null);
});

test("the screen-wired candidate uses a global token value, not an injected session adapter", () => {
  assert.equal(MOBILE_CANDIDATES.screenWiredGateway.request.tokenSource, "global-runtime-token");
  assert.notEqual(MOBILE_CANDIDATES.screenWiredGateway.request.tokenSource,
    MOBILE_CANDIDATES.injectedGateway.request.tokenSource);
});

test("the snapshots are pinned to the reviewed open PR heads", () => {
  assert.equal(MOBILE_CANDIDATES.failClosed.head,
    "261e519603b4539a43278acfa460171d46bf0a00");
  assert.equal(MOBILE_CANDIDATES.injectedGateway.head,
    "bcb661b57537499cd85e37fed434fa201a6466a5");
  assert.equal(MOBILE_CANDIDATES.screenWiredGateway.head,
    "79dc26e5b769ed2bbe89a97a36a106092c8600d9");
});
