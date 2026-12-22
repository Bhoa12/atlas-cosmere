/**
 * Provider-neutral atomic answer publication fence.
 * The publisher port must compare revisions and persist in one durable transaction.
 */
const REQUIRED_TEXT = ["readerId", "workId", "editionId", "answer"];
const REQUIRED_REVISIONS = ["progressRevision", "catalogRevision", "sourcePolicyRevision", "evidenceIndexRevision"];

function isRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}
function hasText(value) {
  return typeof value === "string" && value.trim().length > 0;
}
function validRevision(value) {
  return Number.isSafeInteger(value) && value >= 0;
}
function snapshotRequest(request) {
  if (!isRecord(request)) return null;
  const allowed = new Set([...REQUIRED_TEXT, ...REQUIRED_REVISIONS]);
  const keys = Reflect.ownKeys(request);
  if (keys.some((key) => typeof key !== "string" || !allowed.has(key))) return null;
  const snapshot = Object.create(null);
  for (const key of allowed) {
    const descriptor = Object.getOwnPropertyDescriptor(request, key);
    if (!descriptor || !Object.hasOwn(descriptor, "value") || !descriptor.enumerable) return null;
    snapshot[key] = descriptor.value;
  }
  if (!REQUIRED_TEXT.every((key) => hasText(snapshot[key]))) return null;
  if (!REQUIRED_REVISIONS.every((key) => validRevision(snapshot[key]))) return null;
  return Object.freeze(snapshot);
}

/**
 * The publisher must atomically recheck reader/work/edition, all revisions,
 * evidence-grant validity, and persist the complete answer before confirming.
 * This function returns metadata only; it never returns candidate answer text.
 */
export async function publishAnswerAtomically(request, publisher) {
  const snapshot = snapshotRequest(request);
  if (!snapshot || !isRecord(publisher)) {
    return Object.freeze({ published: false, reason: "invalid_request" });
  }
  const method = Object.getOwnPropertyDescriptor(publisher, "compareAndPublish");
  if (!method || !Object.hasOwn(method, "value") || typeof method.value !== "function") {
    return Object.freeze({ published: false, reason: "invalid_publisher" });
  }
  try {
    const result = await method.value.call(publisher, Object.freeze({
      readerId: snapshot.readerId,
      workId: snapshot.workId,
      editionId: snapshot.editionId,
      expected: Object.freeze({
        progressRevision: snapshot.progressRevision,
        catalogRevision: snapshot.catalogRevision,
        sourcePolicyRevision: snapshot.sourcePolicyRevision,
        evidenceIndexRevision: snapshot.evidenceIndexRevision,
      }),
      answer: snapshot.answer,
    }));
    if (!isRecord(result) || result.committed !== true) {
      return Object.freeze({ published: false, reason: "stale_or_uncommitted" });
    }
    return Object.freeze({ published: true });
  } catch {
    return Object.freeze({ published: false, reason: "publication_failed" });
  }
}
