const isRecord = value => value !== null && typeof value === "object" && !Array.isArray(value);
const ownMethod = (value, key) => {
  if (!isRecord(value)) return null;
  const descriptor = Object.getOwnPropertyDescriptor(value, key);
  return descriptor && "value" in descriptor && typeof descriptor.value === "function" ? descriptor.value : null;
};

function requiredText(value, name) {
  if (typeof value !== "string" || value.length === 0 || value.length > 200) throw new TypeError(`Invalid ${name}`);
  return value;
}

/**
 * Creates the PostgreSQL transaction port consumed by publishAnswerAtomically.
 * The subjectId must come from authenticated server context, never request JSON.
 * pool is a node-postgres compatible Pool injected by the composition root.
 */
export function createPostgresAnswerPublicationPort({ pool, subjectId }) {
  const connect = ownMethod(pool, "connect");
  const trustedSubjectId = requiredText(subjectId, "subjectId");
  if (!connect) throw new TypeError("A trusted PostgreSQL pool with connect() is required");

  return Object.freeze({
    async run(work) {
      if (typeof work !== "function") throw new TypeError("Transaction work must be a function");
      const client = await connect.call(pool);
      const query = ownMethod(client, "query");
      const release = ownMethod(client, "release");
      if (!query || !release) {
        try { release?.call(client); } catch {}
        throw new TypeError("Invalid PostgreSQL client");
      }
      let begun = false;
      try {
        await query.call(client, "BEGIN ISOLATION LEVEL SERIALIZABLE");
        begun = true;
        const tx = Object.freeze({
          async readAuthorizationSnapshot() {
            const result = await query.call(client,
              "SELECT revision, work_id, edition_id, max_unit_order, authorized FROM hoid_reader_progress WHERE subject_id = $1 FOR UPDATE",
              [trustedSubjectId]);
            const row = result?.rows?.[0];
            if (!row) throw new Error("Reader progress row not found");
            return Object.freeze({
              revision: row.revision,
              workId: row.work_id,
              editionId: row.edition_id,
              maxUnitOrder: row.max_unit_order,
              authorized: row.authorized
            });
          },
          async insertPublishedAnswer(row) {
            if (!isRecord(row) || row.subjectId !== undefined) throw new TypeError("Invalid publication row");
            const result = await query.call(client,
              "INSERT INTO hoid_published_answers (subject_id, idempotency_key, work_id, edition_id, progress_revision, payload) VALUES ($1, $2, $3, $4, $5, $6::jsonb) ON CONFLICT (subject_id, idempotency_key) DO NOTHING RETURNING id",
              [trustedSubjectId, requiredText(row.idempotencyKey, "idempotencyKey"), requiredText(row.workId, "workId"), requiredText(row.editionId, "editionId"), requiredText(row.progressRevision, "progressRevision"), JSON.stringify(row.answer)]);
            if (!result?.rows?.[0]?.id) throw new Error("Duplicate idempotency key");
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
