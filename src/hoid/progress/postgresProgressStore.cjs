'use strict';

const TABLE = 'hoid_reader_progress';

function createPostgresProgressStore({ query }) {
  if (typeof query !== 'function') throw new TypeError('query function is required');

  return Object.freeze({
    async get(readerId) {
      if (typeof readerId !== 'string' || !readerId) throw new TypeError('readerId is required');
      const result = await query(
        'SELECT envelope FROM hoid_reader_progress WHERE reader_id = $1',
        [readerId]
      );
      if (!result || !Array.isArray(result.rows)) throw new TypeError('Invalid PostgreSQL query result');
      return result.rows.length ? result.rows[0].envelope : null;
    },

    async compareAndSwap(readerId, expectedRevision, nextEnvelope) {
      if (typeof readerId !== 'string' || !readerId ||
          !Number.isSafeInteger(expectedRevision) || expectedRevision < 0 ||
          !nextEnvelope || typeof nextEnvelope !== 'object') {
        throw new TypeError('Invalid compare-and-swap arguments');
      }
      const serialized = JSON.stringify(nextEnvelope);
      if (typeof serialized !== 'string') throw new TypeError('Envelope is not JSON serializable');

      const result = await query(
        `INSERT INTO ${TABLE} (reader_id, revision, envelope)
         SELECT $1, $2, $3::jsonb
         WHERE $4 = 0
         ON CONFLICT (reader_id) DO UPDATE
           SET revision = EXCLUDED.revision,
               envelope = EXCLUDED.envelope,
               updated_at = CURRENT_TIMESTAMP
         WHERE ${TABLE}.revision = $4
           AND EXCLUDED.revision = $4 + 1
         RETURNING reader_id`,
        [readerId, nextEnvelope.payload.revision, serialized, expectedRevision]
      );
      if (!result || !Array.isArray(result.rows)) throw new TypeError('Invalid PostgreSQL query result');
      return result.rows.length === 1;
    }
  });
}

module.exports = { createPostgresProgressStore };
