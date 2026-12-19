import { validateAnswerRelease } from "./answer-release-guard.mjs";
const isRecord = value => value !== null && typeof value === "object" && !Array.isArray(value) && (Object.getPrototypeOf(value) === Object.prototype || Object.getPrototypeOf(value) === null);
function ownDataMethod(value, key) {
  if (!isRecord(value)) return null;
  const descriptor = Object.getOwnPropertyDescriptor(value, key);
  return descriptor && "value" in descriptor && typeof descriptor.value === "function" ? descriptor.value : null;
}
/** transaction.run must resolve only after its transaction has committed. */
export async function publishAnswerAtomically({ transaction, before, answer, scope, idempotencyKey }) {
  const run = ownDataMethod(transaction, "run");
  if (!run || typeof idempotencyKey !== "string" || idempotencyKey.length < 16 || idempotencyKey.length > 200)
    return Object.freeze({ published: false, reason: "invalid-transaction-port" });
  try {
    const outcome = await run.call(transaction, async tx => {
      const read = ownDataMethod(tx, "readAuthorizationSnapshot");
      const insert = ownDataMethod(tx, "insertPublishedAnswer");
      if (!read || !insert) return Object.freeze({ ready: false, reason: "invalid-transaction-context" });
      const after = await read.call(tx);
      const decision = validateAnswerRelease({ before, after, answer, scope });
      if (!decision.allowed) return Object.freeze({ ready: false, reason: decision.reason });
      await insert.call(tx, Object.freeze({ idempotencyKey, answer, workId: after.workId, editionId: after.editionId, progressRevision: after.revision }));
      return Object.freeze({ ready: true });
    });
    if (!isRecord(outcome) || outcome.ready !== true)
      return Object.freeze({ published: false, reason: isRecord(outcome) && typeof outcome.reason === "string" ? outcome.reason : "transaction-not-committed" });
    return Object.freeze({ published: true, reason: "committed" });
  } catch {
    return Object.freeze({ published: false, reason: "transaction-failed" });
  }
}
