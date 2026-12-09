/**
 * Conservative progress gate for evidence candidates.
 * Ordinals must come from a verified edition manifest; never infer them from labels.
 * Hostile objects (including proxies/accessors) are denied without propagating errors.
 */
export function authorizeEvidenceByProgress(input) {
  try {
    const args = readRecord(input);
    if (!args.ok) return deny("invalid_input");
    const progressValue = ownData(args.value, "progress");
    const evidenceValue = ownData(args.value, "evidence");
    if (!progressValue.ok || !evidenceValue.ok) return deny("invalid_input");

    const progress = readRecord(progressValue.value);
    const evidence = readRecord(evidenceValue.value);
    if (!progress.ok || !evidence.ok) return deny("invalid_input");

    // Snapshot each field exactly once; do not repeatedly consult caller-controlled objects.
    const pWork = ownData(progress.value, "workId");
    const eWork = ownData(evidence.value, "workId");
    const pOrdinal = ownData(progress.value, "chapterOrdinal");
    const eOrdinal = ownData(evidence.value, "chapterOrdinal");
    if (![pWork, eWork, pOrdinal, eOrdinal].every(x => x.ok)) return deny("invalid_input");

    if (typeof pWork.value !== "string" || !pWork.value ||
        typeof eWork.value !== "string" || !eWork.value) return deny("missing_work");
    if (pWork.value !== eWork.value) return deny("different_work");
    if (!Number.isSafeInteger(pOrdinal.value) || pOrdinal.value < 0 ||
        !Number.isSafeInteger(eOrdinal.value) || eOrdinal.value < 0) {
      return deny("unknown_position");
    }
    if (eOrdinal.value > pOrdinal.value) return deny("beyond_progress");
    return Object.freeze({ allowed: true, reason: "within_progress" });
  } catch {
    return deny("invalid_input");
  }
}

function readRecord(value) {
  if (value === null || typeof value !== "object" || Array.isArray(value)) return { ok: false };
  const proto = Object.getPrototypeOf(value);
  if (proto !== Object.prototype && proto !== null) return { ok: false };
  return { ok: true, value };
}

function ownData(record, key) {
  const descriptor = Object.getOwnPropertyDescriptor(record, key);
  if (!descriptor || !Object.prototype.hasOwnProperty.call(descriptor, "value")) return { ok: false };
  return { ok: true, value: descriptor.value };
}

function deny(reason) {
  return Object.freeze({ allowed: false, reason });
}
