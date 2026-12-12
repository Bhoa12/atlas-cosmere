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
          !nextEnvelope || typeof nextEnvelope !== 'object' ||
          !nextEnvelope.payload || nextEnvelope.payload.revision !== expectedRevision + 1) {
        throw new TypeError('Invalid compare-and-swap arguments');
      }
      const serialized = JSON.stringify(nextEnvelope);
      if (typeof serialized !== 'string') throw new TypeError('Envelope is not JSON serializable');

      // One SQL statement handles both initial insert and later revision updates.
      // Initial insert is only possible at expected revision 0; updates require
      // an exact current revision match. Concurrent writers cannot both win.
      const result = await query(
        `WITH updated AS (
           UPDATE ${TABLE}
              SET revision = $2,
                  envelope = $3::jsonb,
                  updated_at = CURRENT_TIMESTAMP
            WHERE reader_id = $1
              AND revision = $4
              AND $4 > 0
           RETURNING reader_id
         ), inserted AS (
           INSERT INTO ${TABLE} (reader_id, revision, envelope)
           SELECT $1, $2, $3::jsonb
            WHERE $4 = 0
           ON CONFLICT (reader_id) DO NOTHING
           RETURNING reader_id
         )
         SELECT reader_id FROM updated
         UNION ALL
         SELECT reader_id FROM inserted`,
        [readerId, nextEnvelope.payload.revision, serialized, expectedRevision]
      );
      if (!result || !Array.isArray(result.rows)) throw new TypeError('Invalid PostgreSQL query result');
      return result.rows.length === 1;
    }
  });
}

module.exports = { createPostgresProgressStore };
