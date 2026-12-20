import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { Pool } from "pg";
import { createPostgresAnswerPublicationPort } from "./postgres-answer-publication-adapter.mjs";

const delay = ms => new Promise(resolve => setTimeout(resolve, ms));

test("publication and concurrent progress advance are serialized on the same reader/work/edition row", async t => {
  const connectionString = process.env.HOID_PG_URL;
  assert.ok(connectionString, "HOID_PG_URL is required");
  const pool = new Pool({ connectionString, max: 4 });
  t.after(() => pool.end());

  const migration = await readFile(new URL("../../migrations/hoid/001_answer_publication.sql", import.meta.url), "utf8");
  await pool.query(migration);

  const subjectId = `hoid-race-${randomUUID()}`;
  const workId = "mistborn-final-empire";
  const editionId = "es-en-race";
  await pool.query(
    "INSERT INTO hoid_reader_progress (subject_id, work_id, edition_id, revision, max_unit_order, authorized) VALUES ($1, $2, $3, 'r1', 4, TRUE)",
    [subjectId, workId, editionId]
  );

  const port = createPostgresAnswerPublicationPort({ pool, subjectId, workId, editionId });
  let signalLocked;
  let allowCommit;
  const locked = new Promise(resolve => { signalLocked = resolve; });
  const continuePublication = new Promise(resolve => { allowCommit = resolve; });

  const publication = port.run(async tx => {
    const snapshot = await tx.readAuthorizationSnapshot();
    assert.equal(snapshot.revision, "r1");
    signalLocked();
    await continuePublication;
    return tx.insertPublishedAnswer({
      idempotencyKey: "hoid-real-race-0001",
      workId,
      editionId,
      progressRevision: snapshot.revision,
      answer: { citations: [{ evidenceId: "synthetic-race-evidence", unitOrder: 3 }] }
    });
  });

  const updater = await pool.connect();
  let updateStarted = false;
  try {
    await locked;
    await updater.query("BEGIN");
    const update = updater.query(
      "UPDATE hoid_reader_progress SET revision = 'r2', max_unit_order = 5 WHERE subject_id = $1 AND work_id = $2 AND edition_id = $3",
      [subjectId, workId, editionId]
    ).then(() => { updateStarted = true; });
    await delay(75);
    assert.equal(updateStarted, false, "progress writer must wait while publication holds FOR UPDATE");
    allowCommit();
    const answerId = await publication;
    await update;
    await updater.query("COMMIT");

    const saved = await pool.query(
      "SELECT progress_revision FROM hoid_published_answers WHERE subject_id = $1 AND idempotency_key = $2",
      [subjectId, "hoid-real-race-0001"]
    );
    const progress = await pool.query(
      "SELECT revision, max_unit_order FROM hoid_reader_progress WHERE subject_id = $1 AND work_id = $2 AND edition_id = $3",
      [subjectId, workId, editionId]
    );
    assert.equal(saved.rows.length, 1);
    assert.equal(saved.rows[0].progress_revision, "r1");
    assert.equal(progress.rows[0].revision, "r2");
    assert.equal(progress.rows[0].max_unit_order, 5);
    assert.ok(answerId !== undefined && answerId !== null);
  } finally {
    allowCommit();
    try { await updater.query("ROLLBACK"); } catch {}
    updater.release();
    await pool.query("DELETE FROM hoid_published_answers WHERE subject_id = $1", [subjectId]);
    await pool.query("DELETE FROM hoid_reader_progress WHERE subject_id = $1", [subjectId]);
  }
});
