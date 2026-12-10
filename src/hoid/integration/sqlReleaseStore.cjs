'use strict';

/**
 * PostgreSQL-compatible transactional release adapter.
 *
 * The injected transaction manager must provide a single connection for the
 * callback and commit only when it resolves; it must roll back on rejection.
 * No driver is imported here, keeping Hoid provider- and database-driver-neutral.
 */
function createSqlReleaseStore({ withTransaction }) {
  if (typeof withTransaction !== 'function') {
    throw new TypeError('with_transaction_required');
  }

  async function publishAnswerIfCurrent({ answer, receipt, expectedProgress }) {
    if (typeof answer !== 'string' || !answer.trim() || !receipt ||
        !expectedProgress || typeof expectedProgress.workId !== 'string' ||
        typeof expectedProgress.editionId !== 'string' ||
        !Number.isSafeInteger(expectedProgress.revision) ||
        !Number.isSafeInteger(expectedProgress.completedThrough)) {
      return Object.freeze({ published: false, reason: 'invalid_payload' });
    }

    try {
      return await withTransaction(async tx => {
        if (!tx || typeof tx.query !== 'function') {
          throw new TypeError('transaction_query_required');
        }

        const selected = await tx.query(
          'SELECT work_id, edition_id, revision, completed_through ' +
          'FROM hoid_reader_progress WHERE work_id = $1 AND edition_id = $2 FOR UPDATE',
          [expectedProgress.workId, expectedProgress.editionId]
        );
        const current = selected && Array.isArray(selected.rows) ? selected.rows[0] : null;
        if (!current ||
            current.work_id !== expectedProgress.workId ||
            current.edition_id !== expectedProgress.editionId ||
            Number(current.revision) !== expectedProgress.revision ||
            Number(current.completed_through) !== expectedProgress.completedThrough ||
            receipt.workId !== current.work_id ||
            receipt.editionId !== current.edition_id ||
            receipt.progressRevision !== Number(current.revision)) {
          return Object.freeze({ published: false, reason: 'stale_progress' });
        }

        const inserted = await tx.query(
          'INSERT INTO hoid_answer_publications ' +
          '(work_id, edition_id, progress_revision, answer, receipt) ' +
          'VALUES ($1, $2, $3, $4, $5::jsonb) RETURNING id',
          [current.work_id, current.edition_id, Number(current.revision),
            answer, JSON.stringify(receipt)]
        );
        if (!inserted || !Array.isArray(inserted.rows) || !inserted.rows[0]) {
          throw new Error('publication_insert_not_confirmed');
        }
        return Object.freeze({
          published: true,
          publicationId: inserted.rows[0].id
        });
      });
    } catch (_) {
      return Object.freeze({ published: false, reason: 'transaction_failed' });
    }
  }

  return Object.freeze({ publishAnswerIfCurrent });
}

module.exports = { createSqlReleaseStore };
