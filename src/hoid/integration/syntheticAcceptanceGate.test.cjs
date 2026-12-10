const test = require("node:test");
const assert = require("node:assert/strict");
const { runSyntheticAcceptance } = require("./syntheticAcceptanceGate.cjs");

function fixture(overrides = {}) {
  const calls = [];
  const ports = {
    readProgress: async () => ({ revision: 4 }),
    retrieve: async () => [{ id: "past", metadata: { locator: "chapter-3" } }, { id: "future" }, { id: "other-work" }],
    authorize: async () => ["past"],
    generate: async ({ evidence }) => {
      calls.push({ generatedWith: evidence.map((item) => item.id), locator: evidence[0].metadata.locator });
      return { text: "Synthetic answer", claims: [{ id: "claim-1", evidenceIds: ["past"] }] };
    },
    review: async ({ draft }) => ({ decision: "approve", uncertain: false, checkedClaimIds: draft.claims.map((claim) => claim.id) }),
    releaseIfRevisionMatches: async ({ expectedRevision }) => {
      calls.push({ expectedRevision });
      return { status: "released", releaseId: "release-1" };
    },
    ...overrides,
  };
  return { calls, ports, request: { readerId: "reader", workId: "work-A", editionId: "edition-1" } };
}

test("releases only a fully reviewed answer grounded in authorized evidence", async () => {
  const f = fixture();
  const result = await runSyntheticAcceptance({ request: f.request, ports: f.ports });
  assert.deepEqual(result, { status: "released", releaseId: "release-1" });
  assert.deepEqual(f.calls[0].generatedWith, ["past"]);
  assert.equal(f.calls[0].locator, "chapter-3");
  assert.equal(f.calls[1].expectedRevision, 4);
});

test("never sends future or cross-work candidates to the generator", async () => {
  const f = fixture();
  await runSyntheticAcceptance({ request: f.request, ports: f.ports });
  assert.deepEqual(f.calls[0].generatedWith, ["past"]);
});

test("snapshots evidence before the authorizer can mutate the retriever-owned objects", async () => {
  const source = [{ id: "past", metadata: { locator: "allowed-locator" } }];
  const f = fixture({
    retrieve: async () => source,
    authorize: async () => {
      source[0].id = "future";
      source[0].metadata.locator = "tampered-locator";
      return ["past"];
    },
  });
  const result = await runSyntheticAcceptance({ request: f.request, ports: f.ports });
  assert.equal(result.status, "released");
  assert.deepEqual(f.calls[0].generatedWith, ["past"]);
  assert.equal(f.calls[0].locator, "allowed-locator");
});

test("rejects accessor-backed evidence without invoking its getter", async () => {
  let invoked = false;
  const candidate = { id: "past" };
  Object.defineProperty(candidate, "payload", { enumerable: true, get() { invoked = true; return "unsafe"; } });
  const f = fixture({ retrieve: async () => [candidate] });
  const result = await runSyntheticAcceptance({ request: f.request, ports: f.ports });
  assert.equal(result.status, "blocked");
  assert.equal(result.reason, "dependency-failure");
  assert.equal(invoked, false);
});

test("blocks an authorization result containing an unknown evidence ID", async () => {
  const f = fixture({ authorize: async () => ["past", "fabricated"] });
  const result = await runSyntheticAcceptance({ request: f.request, ports: f.ports });
  assert.equal(result.status, "blocked");
  assert.equal(f.calls.length, 0);
});

test("blocks unsupported claims even when the reviewer approves", async () => {
  const f = fixture({ generate: async () => ({ text: "x", claims: [{ id: "c", evidenceIds: ["future"] }] }) });
  const result = await runSyntheticAcceptance({ request: f.request, ports: f.ports });
  assert.equal(result.reason, "claim-not-grounded-in-authorized-evidence");
});

test("blocks uncertain or incomplete spoiler review", async () => {
  const uncertain = fixture({ review: async () => ({ decision: "approve", uncertain: true, checkedClaimIds: ["claim-1"] }) });
  const a = await runSyntheticAcceptance({ request: uncertain.request, ports: uncertain.ports });
  assert.equal(a.reason, "review-not-explicitly-approved");

  const incomplete = fixture({ review: async () => ({ decision: "approve", uncertain: false, checkedClaimIds: [] }) });
  const b = await runSyntheticAcceptance({ request: incomplete.request, ports: incomplete.ports });
  assert.equal(b.reason, "incomplete-claim-review");
});

test("blocks when atomic release detects a concurrent rewind or progress update", async () => {
  const f = fixture({ releaseIfRevisionMatches: async () => ({ status: "stale" }) });
  const result = await runSyntheticAcceptance({ request: f.request, ports: f.ports });
  assert.equal(result.reason, "atomic-release-rejected");
});

test("fails closed on dependency errors and malformed progress", async () => {
  const broken = fixture({ retrieve: async () => { throw new Error("offline"); } });
  const a = await runSyntheticAcceptance({ request: broken.request, ports: broken.ports });
  assert.equal(a.reason, "dependency-failure");

  const malformed = fixture({ readProgress: async () => ({ revision: "4" }) });
  const b = await runSyntheticAcceptance({ request: malformed.request, ports: malformed.ports });
  assert.equal(b.reason, "invalid-progress");
});
