const SQL = Object.freeze({
  lock: "SELECT pg_advisory_xact_lock(hashtextextended($1, 0))",
  select: `SELECT reader_id AS "readerId", work_id AS "workId", edition_id AS "editionId",
    manifest_revision AS "manifestRevision", completed_through_chapter AS "completedThroughChapter",
    revision::int AS revision, updated_at::text AS "updatedAt" FROM hoid_reader_progress
    WHERE reader_id = $1 AND work_id = $2 AND edition_id = $3 AND manifest_revision = $4 FOR UPDATE`,
  insert: `INSERT INTO hoid_reader_progress
    (reader_id, work_id, edition_id, manifest_revision, completed_through_chapter, revision, updated_at)
    VALUES ($1, $2, $3, $4, $5, $6, $7)
    RETURNING reader_id AS "readerId", work_id AS "workId", edition_id AS "editionId",
      manifest_revision AS "manifestRevision", completed_through_chapter AS "completedThroughChapter",
      revision::int AS revision, updated_at::text AS "updatedAt"`,
  update: `UPDATE hoid_reader_progress SET completed_through_chapter = $5, revision = $6, updated_at = $7
    WHERE reader_id = $1 AND work_id = $2 AND edition_id = $3 AND manifest_revision = $4 AND revision = $8
    RETURNING reader_id AS "readerId", work_id AS "workId", edition_id AS "editionId",
      manifest_revision AS "manifestRevision", completed_through_chapter AS "completedThroughChapter",
      revision::int AS revision, updated_at::text AS "updatedAt"`
});
const parts = key => [key.readerId, key.workId, key.editionId, key.manifestRevision];

/** Adapter for a node-postgres-compatible pool. */
export function createPostgresReaderProgressStore(pool) {
  if (!pool || typeof pool.connect !== "function") throw new TypeError("invalid_pg_pool");
  return Object.freeze({
    async read(key) {
      const client = await pool.connect();
      try { return (await client.query(SQL.select.replace(" FOR UPDATE", ""), parts(key))).rows[0] ?? null; }
      finally { client.release(); }
    },
    async compareAndSwap(key, expectedRevision, next) {
      const client = await pool.connect();
      const values = [...parts(key), next.completedThroughChapter, next.revision, next.updatedAt];
      try {
        await client.query("BEGIN");
        await client.query(SQL.lock, [parts(key).join("\u001f")]);
        const selected = await client.query(SQL.select, parts(key));
        const current = selected.rows[0] ?? null;
        if ((current?.revision ?? 0) !== expectedRevision) { await client.query("ROLLBACK"); return { status: "conflict" }; }
        const written = current ? await client.query(SQL.update, [...values, expectedRevision]) : await client.query(SQL.insert, values);
        if (written.rowCount !== 1) { await client.query("ROLLBACK"); return { status: "conflict" }; }
        await client.query("COMMIT");
        return written.rows[0];
      } catch (error) {
        try { await client.query("ROLLBACK"); } catch {}
        throw error;
      } finally { client.release(); }
    }
  });
}
