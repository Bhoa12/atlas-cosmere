'use strict';

const { createHash } = require('node:crypto');
const { parseSafePgInteger } = require('./postgresIntegerCodec.cjs');

class IdempotencyConflictError extends Error {
  constructor() {
    super('idempotency key was already used for a different answer');
    this.name = 'IdempotencyConflictError';
  }
}

function digestAnswer(answer) {
  return createHash('sha256').update(answer, 'utf8').digest('hex');
}

/**
 * PostgreSQL adapter for atomicAnswerRelease.cjs.
 * pool must expose connect(); the returned client must expose query() and release().
 * All reads/writes in one callback use the same checked-out client and transaction.
 * PostgreSQL int8 values are decoded without lossy Number coercion.
 */
function createPostgresAtomicReleaseRepository(pool) {
  if (!pool || typeof pool.connect !== 'function') {
    throw new TypeError('a PostgreSQL-compatible pool.connect() is required');
  }

  return Object.freeze({
    async transaction(callback) {
      if (typeof callback !== 'function') throw new TypeError('transaction callback is required');
      const client = await pool.connect();
      let began = false;
      try {
        await client.query('BEGIN');
        began = true;
        const tx = Object.freeze({
          async lockProgressForUpdate(scope) {
            const result = await client.query(
              `SELECT reader_id, work_id, edition_id, manifest_digest, revision
                 FROM hoid_reader_progress
                WHERE reader_id = $1 AND work_id = $2 AND edition_id = $3
                FOR UPDATE`,
              [scope.readerId, scope.workId, scope.editionId]
            );
            const row = result.rows[0];
            if (!row) return null;
            return {
              readerId: row.reader_id,
              workId: row.work_id,
              editionId: row.edition_id,
              manifestDigest: row.manifest_digest,
              revision: parseSafePgInteger(row.revision, 'progress revision')
            };
          },
          async insertAnswer(record) {
            const answerDigest = digestAnswer(record.answer);
            const inserted = await client.query(
              `INSERT INTO hoid_answers
                 (reader_id, work_id, edition_id, progress_revision, manifest_digest,
                  evidence_digest, decision_id, idempotency_key, answer_text, answer_digest)
               VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
               ON CONFLICT (reader_id, idempotency_key) DO NOTHING
               RETURNING answer_id`,
              [record.readerId, record.workId, record.editionId, record.progressRevision,
               record.manifestDigest, record.evidenceDigest, record.decisionId,
               record.idempotencyKey, record.answer, answerDigest]
            );
            if (inserted.rows[0]) {
              return { id: parseSafePgInteger(inserted.rows[0].answer_id, 'answer id') };
            }

            const existing = await client.query(
              `SELECT answer_id, answer_digest, work_id, edition_id, progress_revision,
                      manifest_digest, evidence_digest, decision_id
                 FROM hoid_answers
                WHERE reader_id = $1 AND idempotency_key = $2
                FOR UPDATE`,
              [record.readerId, record.idempotencyKey]
            );
            const row = existing.rows[0];
            if (!row || row.answer_digest !== answerDigest ||
                row.work_id !== record.workId || row.edition_id !== record.editionId ||
                parseSafePgInteger(row.progress_revision, 'stored progress revision') !== record.progressRevision ||
                row.manifest_digest !== record.manifestDigest ||
                row.evidence_digest !== record.evidenceDigest ||
                row.decision_id !== record.decisionId) {
              throw new IdempotencyConflictError();
            }
            return {
              id: parseSafePgInteger(row.answer_id, 'answer id'),
              replayed: true
            };
          }
        });
        const value = await callback(tx);
        await client.query('COMMIT');
        began = false;
        return value;
      } catch (error) {
        if (began) {
          try { await client.query('ROLLBACK'); } catch (_) { /* preserve original failure */ }
        }
        throw error;
      } finally {
        client.release();
      }
    }
  });
}

module.exports = { createPostgresAtomicReleaseRepository, IdempotencyConflictError, digestAnswer };
