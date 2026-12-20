const isRecord = value => value !== null && typeof value === "object" && !Array.isArray(value);
const method = (value, key) => value !== null && (typeof value === "object" || typeof value === "function") && typeof value[key] === "function" ? value[key] : null;

function requiredText(value, name) {
  if (typeof value !== "string" || value.length === 0 || value.length > 200) throw new TypeError(`Invalid ${name}`);
  return value;
}

/**
 * Creates the PostgreSQL transaction port consumed by publishAnswerAtomically.
 * All three scope identifiers must come from authenticated server-side context.
 * A separate progress row is maintained for each reader/work/edition tuple.
 */
export function createPostgresAnswerPublicationPort({ pool, subjectId, workId, editionId }) {
  const connect = method(pool, "connect");
  const scope = Object.freeze({
    subjectId: requiredText(subjectId, "subjectId"),
    workId: requiredText(workId, "workId"),
    editionId: requiredText(editionId, "editionId")
  });
  if (!connect) throw new TypeError("A trusted PostgreSQL pool with connect() is required");

  return Object.freeze({
    async run(work) {
      if (typeof work !== "function") throw new TypeError("Transaction work must be a function");
      const client = await connect.call(pool);
      const query = method(client, "query");
      const release = method(client, "release");
      if (!query || !release) {
        try { release?.call(client); } catch {}
        throw new TypeError("Invalid PostgreSQL client");
      }
      let begun = false;
      let authorizationSnapshot = null;
      try {
        await query.call(client, "BEGIN ISOLATION LEVEL SERIALIZABLE");
        begun = true;
        const tx = Object.freeze({
          async readAuthorizationSnapshot() {
            const result = await query.call(client,
              "SELECT revision, work_id, edition_id, max_unit_order, authorized FROM hoid_reader_progress WHERE subject_id = $1 AND work_id = $2 AND edition_id = $3 FOR UPDATE",
              [scope.subjectId, scope.workId, scope.editionId]);
            const row = result?.rows?.[0];
            if (!row) throw new Error("Reader progress row not found");
            if (row.work_id !== scope.workId || row.edition_id !== scope.editionId) {
              throw new Error("Reader progress scope mismatch");
            }
            if (row.authorized !== true) throw new Error("Reader progress is not authorized");
            if (typeof row.revision !== "string" || row.revision.length === 0 ||
                !Number.isSafeInteger(row.max_unit_order) || row.max_unit_order < 0) {
              throw new Error("Reader progress snapshot is malformed");
            }
            authorizationSnapshot = Object.freeze({
              revision: row.revision,
              workId: row.work_id,
              editionId: row.edition_id,
              maxUnitOrder: row.max_unit_order,
              authorized: true
            });
            return authorizationSnapshot;
          },
          async insertPublishedAnswer(row) {
            if (!isRecord(row) || Object.hasOwn(row, "subjectId")) throw new TypeError("Invalid publication row");
            if (!authorizationSnapshot) throw new Error("Authorization snapshot must be read before publication");
            const answerWorkId = requiredText(row.workId, "workId");
            const answerEditionId = requiredText(row.editionId, "editionId");
            const progressRevision = requiredText(row.progressRevision, "progressRevision");
            if (answerWorkId !== scope.workId || answerEditionId !== scope.editionId ||
                progressRevision !== authorizationSnapshot.revision) {
              throw new Error("Publication does not match the locked authorization snapshot");
            }
            const encodedAnswer = JSON.stringify(row.answer);
            if (typeof encodedAnswer !== "string") throw new TypeError("Answer must be JSON serializable");
            const result = await query.call(client,
              "INSERT INTO hoid_published_answers (subject_id, idempotency_key, work_id, edition_id, progress_revision, payload) VALUES ($1, $2, $3, $4, $5, $6::jsonb) ON CONFLICT (subject_id, idempotency_key) DO UPDATE SET idempotency_key = EXCLUDED.idempotency_key WHERE hoid_published_answers.work_id = EXCLUDED.work_id AND hoid_published_answers.edition_id = EXCLUDED.edition_id AND hoid_published_answers.progress_revision = EXCLUDED.progress_revision AND hoid_published_answers.payload = EXCLUDED.payload RETURNING id",
              [scope.subjectId, requiredText(row.idempotencyKey, "idempotencyKey"), scope.workId, scope.editionId, progressRevision, encodedAnswer]);
            const id = result?.rows?.[0]?.id;
            if (id === undefined || id === null) {
              throw new Error("Idempotency key was already used for a different publication");
            }
            return id;
          }
        });
        const value = await work(tx);
        await query.call(client, "COMMIT");
        begun = false;
        return value;
      } catch (error) {
        if (begun) {
          try { await query.call(client, "ROLLBACK"); } catch {}
        }
        throw error;
      } finally {
        try { release.call(client); } catch {}
      }
    }
  });
}
