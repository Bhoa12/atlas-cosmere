/**
 * Trusted reader-progress gate for Hoid.
 * Pure domain logic; authentication, persistence and transactions are adapters.
 */
const PROGRESS_KEYS = [
  "readerId", "revision", "workId", "editionId",
  "completedThrough", "positionChapter", "positionStatus",
];
const EVIDENCE_KEYS = ["evidenceId", "workId", "editionId", "chapter"];
const PUBLICATION_KEYS = ["readerId", "workId", "editionId", "revision"];

// A snapshot is trusted only when minted by this module in the current process.
// Do not deserialize/reconstruct it; mint a fresh snapshot from authoritative storage.
const trustedSnapshots = new WeakSet();

const isNonEmptyString = (value) =>
  typeof value === "string" && value.trim().length > 0;

/**
 * Copy exact own data properties into a null-prototype record.
 * JavaScript cannot reliably identify proxies: reflective traps may run, but all
 * reflection failures are caught and rejected. Never read a property value directly.
 */
function readExactDataRecord(value, expectedKeys) {
  if (value === null || typeof value !== "object" || Array.isArray(value)) return null;
  try {
    const prototype = Object.getPrototypeOf(value);
    if (prototype !== Object.prototype && prototype !== null) return null;
    const keys = Reflect.ownKeys(value);
    if (keys.length !== expectedKeys.length ||
        keys.some((key) => typeof key !== "string" || !expectedKeys.includes(key))) return null;
    const result = Object.create(null);
    for (const key of expectedKeys) {
      const descriptor = Object.getOwnPropertyDescriptor(value, key);
      if (!descriptor || !Object.hasOwn(descriptor, "value") ||
          descriptor.get !== undefined || descriptor.set !== undefined) return null;
      result[key] = descriptor.value;
    }
    return result;
  } catch {
    return null;
  }
}

export function createReaderSnapshot(authenticatedReaderId, progress) {
  if (!isNonEmptyString(authenticatedReaderId)) {
    return { ok: false, reason: "UNAUTHENTICATED" };
  }
  const p = readExactDataRecord(progress, PROGRESS_KEYS);
  if (!p) return { ok: false, reason: "INVALID_PROGRESS_RECORD" };
  if (p.readerId !== authenticatedReaderId) return { ok: false, reason: "READER_MISMATCH" };
  if (!Number.isSafeInteger(p.revision) || p.revision < 0 ||
      !isNonEmptyString(p.workId) || !isNonEmptyString(p.editionId) ||
      !Number.isSafeInteger(p.completedThrough) || p.completedThrough < 0 ||
      !Number.isSafeInteger(p.positionChapter) || p.positionChapter < 1 ||
      !["opened", "in_progress", "completed"].includes(p.positionStatus)) {
    return { ok: false, reason: "INVALID_PROGRESS" };
  }
  if ((p.positionStatus === "completed" && p.completedThrough < p.positionChapter) ||
      (p.positionStatus !== "completed" && p.completedThrough >= p.positionChapter)) {
    return { ok: false, reason: "INCONSISTENT_PROGRESS" };
  }
  const snapshot = Object.freeze({ ...p });
  trustedSnapshots.add(snapshot);
  return { ok: true, snapshot };
}

/** Evidence must belong to a module-minted snapshot's exact work/edition and completed chapter. */
export function authorizeEvidence(snapshot, evidence) {
  if (!trustedSnapshots.has(snapshot)) {
    return { authorized: false, reason: "UNTRUSTED_SNAPSHOT" };
  }
  const s = readExactDataRecord(snapshot, PROGRESS_KEYS);
  const e = readExactDataRecord(evidence, EVIDENCE_KEYS);
  if (!s || !e) return { authorized: false, reason: "INVALID_INPUT" };
  if (e.workId !== s.workId) return { authorized: false, reason: "WORK_MISMATCH" };
  if (e.editionId !== s.editionId) return { authorized: false, reason: "EDITION_MISMATCH" };
  if (!Number.isSafeInteger(e.chapter) || e.chapter < 1) {
    return { authorized: false, reason: "INVALID_EVIDENCE_LOCATION" };
  }
  if (e.chapter > s.completedThrough) return { authorized: false, reason: "SPOILER_BOUNDARY" };
  if (!isNonEmptyString(e.evidenceId)) return { authorized: false, reason: "MISSING_EVIDENCE_ID" };
  return { authorized: true, evidenceId: e.evidenceId };
}

/** Re-read authoritative progress immediately before publish; any drift fails closed. */
export function checkPublicationRevision(snapshot, currentProgress) {
  if (!trustedSnapshots.has(snapshot)) {
    return { publish: false, reason: "UNTRUSTED_SNAPSHOT" };
  }
  const s = readExactDataRecord(snapshot, PROGRESS_KEYS);
  const p = readExactDataRecord(currentProgress, PUBLICATION_KEYS);
  if (!s || !p) return { publish: false, reason: "PROGRESS_UNAVAILABLE" };
  if (p.readerId !== s.readerId || p.workId !== s.workId || p.editionId !== s.editionId) {
    return { publish: false, reason: "PROGRESS_SCOPE_CHANGED" };
  }
  if (p.revision !== s.revision) return { publish: false, reason: "PROGRESS_REVISION_CHANGED" };
  return { publish: true };
}
