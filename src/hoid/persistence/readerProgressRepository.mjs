const isRecord = value => value !== null && typeof value === "object" && !Array.isArray(value);
const nonEmpty = value => typeof value === "string" && value.trim().length > 0;
const safeInt = value => Number.isSafeInteger(value) && value >= 0;

function validateKey(key) {
  if (!isRecord(key) || !nonEmpty(key.readerId) || !nonEmpty(key.workId) ||
      !nonEmpty(key.editionId) || !nonEmpty(key.manifestRevision)) throw new TypeError("invalid_progress_key");
  return Object.freeze({ readerId: key.readerId, workId: key.workId, editionId: key.editionId, manifestRevision: key.manifestRevision });
}
function normalizeSnapshot(key, row) {
  if (row === null) return null;
  if (!isRecord(row) || row.readerId !== key.readerId || row.workId !== key.workId ||
      row.editionId !== key.editionId || row.manifestRevision !== key.manifestRevision ||
      !safeInt(row.completedThroughChapter) || !Number.isSafeInteger(row.revision) || row.revision < 1 ||
      !nonEmpty(row.updatedAt)) throw new TypeError("invalid_stored_progress");
  return Object.freeze({ ...key, completedThroughChapter: row.completedThroughChapter, revision: row.revision, updatedAt: row.updatedAt });
}

/** Store contract: read(key), compareAndSwap(key, expectedRevision, next) must be atomic. */
export function createReaderProgressRepository({ store, clock = () => new Date().toISOString() } = {}) {
  if (!store || typeof store.read !== "function" || typeof store.compareAndSwap !== "function") throw new TypeError("invalid_progress_store");
  return Object.freeze({
    async get(authenticatedReaderId, requestedKey) {
      const key = validateKey({ ...requestedKey, readerId: authenticatedReaderId });
      return normalizeSnapshot(key, await store.read(key));
    },
    async advance(authenticatedReaderId, requestedKey, input) {
      const key = validateKey({ ...requestedKey, readerId: authenticatedReaderId });
      if (!isRecord(input) || !Number.isSafeInteger(input.expectedRevision) || input.expectedRevision < 0 ||
          !safeInt(input.completedThroughChapter)) throw new TypeError("invalid_progress_update");
      const current = normalizeSnapshot(key, await store.read(key));
      const actualRevision = current?.revision ?? 0;
      if (actualRevision !== input.expectedRevision) return Object.freeze({ status: "conflict", current });
      if (current && input.completedThroughChapter < current.completedThroughChapter) throw new RangeError("progress_cannot_move_backwards");
      const updatedAt = clock();
      if (!nonEmpty(updatedAt)) throw new TypeError("invalid_clock");
      const result = await store.compareAndSwap(key, input.expectedRevision, {
        completedThroughChapter: input.completedThroughChapter, revision: input.expectedRevision + 1, updatedAt
      });
      if (!result || result.status === "conflict") return Object.freeze({ status: "conflict", current: normalizeSnapshot(key, await store.read(key)) });
      const snapshot = normalizeSnapshot(key, result);
      if (!snapshot || snapshot.revision !== input.expectedRevision + 1 || snapshot.completedThroughChapter !== input.completedThroughChapter) throw new TypeError("invalid_store_commit_result");
      return Object.freeze({ status: "updated", snapshot });
    }
  });
}
