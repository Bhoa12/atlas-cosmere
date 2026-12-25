import test from "node:test";
import assert from "node:assert/strict";

// Static source pins reviewed on 2026-12-25. These branches are open and are
// deliberately NOT imported or treated as integrated production dependencies.
const sources = Object.freeze({
  releaseTransaction: {
    pr: 775,
    branch: "feat/hoid-answer-release-revalidation-run25",
    file: "packages/hoid-core/answer-publication-transaction.mjs",
    blob: "e322fffea6abafd9b1edb879603d0d947189cb6c",
    methods: ["run", "readAuthorizationSnapshot", "insertPublishedAnswer"]
  },
  postgresAdapter: {
    pr: 777,
    branch: "feat/hoid-postgres-rls-isolation-run27",
    file: "packages/hoid-core/postgres-answer-publication-adapter.mjs",
    blob: "34dbfa0f463752a38665c886e1fec4e38014eaa5",
    methods: ["run", "readAuthorizationSnapshot", "insertPublishedAnswer"]
  },
  rlsMigration: {
    pr: 777,
    branch: "feat/hoid-postgres-rls-isolation-run27",
    file: "migrations/hoid/002_reader_row_level_security.sql",
    blob: "b7f4d3bbeaf6d23978166f17ad87d8f43ae7d94b"
  },
  postgresIntegrationTest: {
    pr: 777,
    branch: "feat/hoid-postgres-rls-isolation-run27",
    file: "packages/hoid-core/postgres-answer-publication-adapter.integration.test.mjs",
    blob: "6c0ba80d0a511fa7b1a34547927071c434ed3f94"
  }
});

test("reviewed open-PR snapshots identify the exact transaction boundary", () => {
  assert.equal(sources.releaseTransaction.pr, 775);
  assert.equal(sources.postgresAdapter.pr, 777);
  assert.deepEqual(sources.releaseTransaction.methods, sources.postgresAdapter.methods);
  for (const source of Object.values(sources)) {
    assert.match(source.blob, /^[a-f0-9]{40}$/);
    assert.ok(source.branch.startsWith("feat/"));
  }
});

function syntheticPostgresPort({ snapshot, events, failCommit = false }) {
  return Object.freeze({
    async run(work) {
      events.push("BEGIN");
      const tx = Object.freeze({
        async readAuthorizationSnapshot() {
          events.push("READ_AUTHORIZATION");
          return snapshot;
        },
        async insertPublishedAnswer(row) {
          events.push("INSERT_ANSWER");
          assert.equal(row.workId, snapshot.workId);
          assert.equal(row.editionId, snapshot.editionId);
          assert.equal(row.progressRevision, snapshot.revision);
          return "synthetic-answer-id";
        }
      });
      try {
        const result = await work(tx);
        if (failCommit) throw new Error("synthetic commit failure");
        events.push("COMMIT");
        return result;
      } catch (error) {
        events.push("ROLLBACK");
        throw error;
      }
    }
  });
}

async function syntheticPublish({ transaction, before, answer, scope }) {
  try {
    const result = await transaction.run(async tx => {
      const after = await tx.readAuthorizationSnapshot();
      if (before.authorized !== true || after.authorized !== true)
        return { ready: false, reason: "authorization-denied" };
      if (before.revision !== after.revision ||
          before.workId !== after.workId ||
          before.editionId !== after.editionId ||
          before.maxUnitOrder !== after.maxUnitOrder)
        return { ready: false, reason: "snapshot-changed" };
      if (scope.workId !== after.workId || scope.editionId !== after.editionId)
        return { ready: false, reason: "scope-mismatch" };
      if (!answer.citations.length || answer.citations.some(c =>
        c.workId !== after.workId || c.editionId !== after.editionId ||
        c.unitOrder > after.maxUnitOrder))
        return { ready: false, reason: "citation-outside-boundary" };
      await tx.insertPublishedAnswer({
        workId: after.workId,
        editionId: after.editionId,
        progressRevision: after.revision,
        answer
      });
      return { ready: true };
    });
    return result?.ready === true
      ? { published: true }
      : { published: false, reason: result?.reason ?? "not-committed" };
  } catch {
    return { published: false, reason: "transaction-failed" };
  }
}

const snap = (overrides = {}) => ({
  revision: "r1", workId: "work-a", editionId: "edition-a",
  maxUnitOrder: 4, authorized: true, ...overrides
});
const answer = { citations: [
  { evidenceId: "opaque-e1", workId: "work-a", editionId: "edition-a", unitOrder: 3 }
] };
const scope = { workId: "work-a", editionId: "edition-a" };

test("synthetic contract reads, validates, inserts and commits in that order", async () => {
  const events = [];
  const result = await syntheticPublish({
    transaction: syntheticPostgresPort({ snapshot: snap(), events }),
    before: snap(), answer, scope
  });
  assert.deepEqual(result, { published: true });
  assert.deepEqual(events, ["BEGIN", "READ_AUTHORIZATION", "INSERT_ANSWER", "COMMIT"]);
});

test("synthetic contract rejects progress drift before insert", async () => {
  const events = [];
  const result = await syntheticPublish({
    transaction: syntheticPostgresPort({ snapshot: snap({ revision: "r2" }), events }),
    before: snap(), answer, scope
  });
  assert.deepEqual(result, { published: false, reason: "snapshot-changed" });
  assert.deepEqual(events, ["BEGIN", "READ_AUTHORIZATION", "COMMIT"]);
});

test("synthetic contract never reports publication after commit failure", async () => {
  const events = [];
  const result = await syntheticPublish({
    transaction: syntheticPostgresPort({ snapshot: snap(), events, failCommit: true }),
    before: snap(), answer, scope
  });
  assert.deepEqual(result, { published: false, reason: "transaction-failed" });
  assert.deepEqual(events, ["BEGIN", "READ_AUTHORIZATION", "INSERT_ANSWER", "ROLLBACK"]);
  assert.equal(events.includes("COMMIT"), false);
});
