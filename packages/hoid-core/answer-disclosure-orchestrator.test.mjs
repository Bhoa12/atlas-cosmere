import test from "node:test";
import assert from "node:assert/strict";
import { executeHoidAnswer } from "./answer-disclosure-orchestrator.mjs";

const readingContext = Object.freeze({ workId: "mistborn-era1", editionId: "edition-en-1", throughUnit: 12 });
const guard = Object.freeze({ opaque: "server-minted" });
const grant = Object.freeze({ allowed: true, evidenceIds: ["ev-1", "ev-2"], publicationGuard: guard });
const draft = Object.freeze({ text: "A grounded explanation.", claims: [{ id: "c1", evidenceIds: ["ev-1", "ev-2"] }] });
const verification = Object.freeze({ verified: true, claimCount: 1, unsupportedClaimCount: 0 });
const success = Object.freeze({ published: true, answerId: "answer-1", reason: "published" });

function ports(overrides = {}) {
  const calls = [];
  return {
    calls,
    authorization: overrides.authorization ?? {
      async authorizeReaderQuestion(request) { calls.push(["authorize", request]); return grant; }
    },
    model: overrides.model ?? {
      async generate(request) { calls.push(["generate", request]); return draft; }
    },
    verifier: overrides.verifier ?? {
      async verify(request) { calls.push(["verify", request]); return verification; }
    },
    publisher: overrides.publisher ?? {
      async publishIfCurrent(request) { calls.push(["publish", request]); return success; }
    }
  };
}

// Pass only the four declared ports. The diagnostic calls array is test state,
// not part of the production request contract.
const run = (p, context = readingContext) => executeHoidAnswer({
  readerId: "reader-1",
  question: "Explain this connection.",
  readingContext: context,
  authorization: p.authorization,
  model: p.model,
  verifier: p.verifier,
  publisher: p.publisher
});

test("runs authorization, provider, verifier, then atomic publisher in order", async () => {
  const p = ports();
  const result = await run(p);
  assert.deepEqual(result, { status: "published", answerId: "answer-1" });
  assert.deepEqual(p.calls.map(call => call[0]), ["authorize", "generate", "verify", "publish"]);
  assert.deepEqual(p.calls[1][1].evidenceIds, ["ev-1", "ev-2"]);
  assert.equal(p.calls[3][1].publicationGuard, guard);
});

test("does not call the model when disclosure is denied", async () => {
  let modelCalls = 0;
  const p = ports({
    authorization: { async authorizeReaderQuestion() {
      return { allowed: false, evidenceIds: [], publicationGuard: null };
    }},
    model: { async generate() { modelCalls++; return draft; } }
  });
  const result = await run(p);
  assert.equal(result.status, "denied");
  assert.equal(modelCalls, 0);
});

test("rejects malformed or duplicate evidence grants before generation", async () => {
  let modelCalls = 0;
  const p = ports({
    authorization: { async authorizeReaderQuestion() {
      return { allowed: true, evidenceIds: ["ev-1", "ev-1"], publicationGuard: guard };
    }},
    model: { async generate() { modelCalls++; return draft; } }
  });
  assert.equal((await run(p)).reason, "disclosure_not_authorized");
  assert.equal(modelCalls, 0);
});

test("rejects a claim that cites evidence outside the authorized grant", async () => {
  let verifierCalls = 0;
  const p = ports({
    model: { async generate() {
      return { text: "Untrusted draft.", claims: [{ id: "c1", evidenceIds: ["ev-1", "ev-outside"] }] };
    }},
    verifier: { async verify() { verifierCalls++; return verification; } }
  });
  assert.equal((await run(p)).reason, "invalid_or_unbound_draft");
  assert.equal(verifierCalls, 0);
});

test("rejects a claim with no evidence reference", async () => {
  let verifierCalls = 0;
  const p = ports({
    model: { async generate() { return { text: "Unbound claim.", claims: [{ id: "c1", evidenceIds: [] }] }; } },
    verifier: { async verify() { verifierCalls++; return verification; } }
  });
  assert.equal((await run(p)).reason, "invalid_or_unbound_draft");
  assert.equal(verifierCalls, 0);
});

test("rejects unreferenced granted evidence", async () => {
  const p = ports({
    model: { async generate() { return { text: "Partial draft.", claims: [{ id: "c1", evidenceIds: ["ev-1"] }] }; } }
  });
  assert.equal((await run(p)).reason, "invalid_or_unbound_draft");
});

test("snapshots a proxy-backed reading context without invoking its get trap", async () => {
  let getCalls = 0;
  const hostileContext = new Proxy({ workId: "mistborn-era1", editionId: "edition-en-1", throughUnit: 12 }, {
    get() { getCalls++; throw new Error("context get trap must not run"); }
  });
  const p = ports();
  const result = await run(p, hostileContext);
  assert.equal(result.status, "published");
  assert.equal(getCalls, 0);
});

test("fails closed when a provider resolves a Proxy draft with a hostile then lookup", async () => {
  let thenLookups = 0;
  let verifierCalls = 0;
  let publishCalls = 0;
  const hostileDraft = new Proxy(
    { text: "A grounded explanation.", claims: [{ id: "c1", evidenceIds: ["ev-1", "ev-2"] }] },
    { get(target, key, receiver) {
      if (key === "then") { thenLookups++; throw new Error("hostile then lookup"); }
      return Reflect.get(target, key, receiver);
    }}
  );
  const p = ports({
    model: { async generate() { return hostileDraft; } },
    verifier: { async verify() { verifierCalls++; return verification; } },
    publisher: { async publishIfCurrent() { publishCalls++; return success; } }
  });
  assert.equal((await run(p)).reason, "generation_failed");
  assert.equal(thenLookups, 1);
  assert.equal(verifierCalls, 0);
  assert.equal(publishCalls, 0);
});

test("fails closed when the verifier reports unsupported claims", async () => {
  let publishCalls = 0;
  const p = ports({
    verifier: { async verify() {
      return { verified: false, claimCount: 1, unsupportedClaimCount: 1 };
    }},
    publisher: { async publishIfCurrent() { publishCalls++; return success; } }
  });
  assert.equal((await run(p)).reason, "claims_not_fully_verified");
  assert.equal(publishCalls, 0);
});

test("does not publish when the atomic revision check rejects a stale guard", async () => {
  const p = ports({
    publisher: { async publishIfCurrent() {
      return { published: false, answerId: "", reason: "stale_progress_revision" };
    }}
  });
  const result = await run(p);
  assert.equal(result.status, "denied");
  assert.equal(result.reason, "stale_progress_revision");
});

test("contains provider and repository failures without leaking a draft", async () => {
  const p = ports({ model: { async generate() { throw new Error("provider detail"); } } });
  assert.equal((await run(p)).reason, "generation_failed");
  const q = ports({ authorization: { async authorizeReaderQuestion() { throw new Error("db detail"); } } });
  assert.equal((await run(q)).reason, "authorization_unavailable");
});

test("rejects invalid requests and missing ports before any external call", async () => {
  const p = ports();
  const result = await executeHoidAnswer({
    readerId: "reader-1", question: " ", readingContext,
    authorization: p.authorization, model: p.model, verifier: p.verifier, publisher: null
  });
  assert.equal(result.status, "denied");
  assert.equal(p.calls.length, 0);
});

test("rejects a caller envelope with accessor-backed fields without invoking getters", async () => {
  let getterCalls = 0;
  const hostile = {
    question: "Explain this connection.",
    readingContext,
    authorization: ports().authorization,
    model: ports().model,
    verifier: ports().verifier,
    publisher: ports().publisher
  };
  Object.defineProperty(hostile, "readerId", {
    enumerable: true,
    get() { getterCalls++; throw new Error("must not execute"); }
  });
  const result = await executeHoidAnswer(hostile);
  assert.equal(result.status, "denied");
  assert.equal(result.reason, "invalid_request_or_ports");
  assert.equal(getterCalls, 0);
});

test("rejects accessor-backed port methods before invoking any dependency", async () => {
  let getterCalls = 0;
  const authorization = {};
  Object.defineProperty(authorization, "authorizeReaderQuestion", {
    enumerable: true,
    get() { getterCalls++; throw new Error("must not execute"); }
  });
  const p = ports({ authorization });
  const result = await run(p);
  assert.equal(result.status, "denied");
  assert.equal(result.reason, "invalid_request_or_ports");
  assert.equal(getterCalls, 0);
  assert.equal(p.calls.length, 0);
});

test("fails closed when a Proxy reflection trap throws before any dependency call", async () => {
  let reflectionTrapCalls = 0;
  const p = ports();
  const hostileEnvelope = new Proxy({
    readerId: "reader-1", question: "Explain this connection.", readingContext,
    authorization: p.authorization, model: p.model, verifier: p.verifier, publisher: p.publisher
  }, {
    getPrototypeOf() { reflectionTrapCalls++; throw new Error("hostile reflection trap"); }
  });
  const result = await executeHoidAnswer(hostileEnvelope);
  assert.equal(result.status, "denied");
  assert.equal(result.reason, "invalid_request_or_ports");
  assert.equal(reflectionTrapCalls, 1);
  assert.equal(p.calls.length, 0);
});
