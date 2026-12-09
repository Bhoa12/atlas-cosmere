import { authorizeEvidenceByProgress } from "./authorizeEvidenceByProgress.mjs";

const MAX_CANDIDATES = 500;

/**
 * Authorize evidence from multiple works against a reader's per-work progress.
 * Progress is keyed by canonical workId. Missing/invalid work progress denies
 * that candidate; malformed batches fail atomically. No evidence payloads return.
 */
export function authorizeEvidenceAcrossWorks(input) {
  try {
    const args = readRecord(input);
    if (!args.ok) return invalid();
    const progressField = ownData(args.value, "progressByWork");
    const candidatesField = ownData(args.value, "candidates");
    if (!progressField.ok || !candidatesField.ok) return invalid();
    const candidates = snapshotDenseArray(candidatesField.value);
    if (!candidates.ok || candidates.value.length > MAX_CANDIDATES) return invalid();

    const progressByWork = readRecord(progressField.value);
    if (!progressByWork.ok) return invalid();

    const seen = new Set();
    const allowedEvidenceIds = [];
    const rejected = [];

    for (const candidate of candidates.value) {
      const row = readRecord(candidate);
      if (!row.ok) return invalid();
      const idField = ownData(row.value, "evidenceId");
      const evidenceField = ownData(row.value, "evidence");
      if (!idField.ok || !evidenceField.ok ||
          typeof idField.value !== "string" || !idField.value.trim() ||
          idField.value.length > 200 || seen.has(idField.value)) return invalid();
      seen.add(idField.value);

      const evidence = readRecord(evidenceField.value);
      if (!evidence.ok) return invalid();
      const workField = ownData(evidence.value, "workId");
      if (!workField.ok || typeof workField.value !== "string" || !workField.value.trim()) {
        return invalid();
      }
      const progressFieldForWork = ownData(progressByWork.value, workField.value);
      const decision = progressFieldForWork.ok
        ? authorizeEvidenceByProgress({ progress: progressFieldForWork.value, evidence: evidence.value })
        : Object.freeze({ allowed: false, reason: "missing_work_progress" });

      if (decision.allowed) allowedEvidenceIds.push(idField.value);
      else rejected.push(Object.freeze({ evidenceId: idField.value, reason: decision.reason }));
    }

    return Object.freeze({
      valid: true,
      allowedEvidenceIds: Object.freeze(allowedEvidenceIds),
      rejected: Object.freeze(rejected)
    });
  } catch {
    return invalid();
  }
}


// Snapshot a dense, plain array without invoking caller-controlled iterators or
// indexed getters. Reject extra properties so the input has one unambiguous shape.
function snapshotDenseArray(value) {
  if (!Array.isArray(value)) return { ok: false };
  const length = ownData(value, "length");
  if (!length.ok || !Number.isSafeInteger(length.value) || length.value < 0 || length.value > MAX_CANDIDATES) {
    return { ok: false };
  }
  const keys = Reflect.ownKeys(value);
  if (keys.length !== length.value + 1 || keys.some(key =>
    key !== "length" && !(typeof key === "string" && /^(0|[1-9]\\d*)$/.test(key) && Number(key) < length.value))) {
    return { ok: false };
  }
  const items = [];
  for (let i = 0; i < length.value; i++) {
    const item = ownData(value, String(i));
    if (!item.ok) return { ok: false };
    items.push(item.value);
  }
  return { ok: true, value: items };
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

function invalid() {
  return Object.freeze({
    valid: false,
    reason: "invalid_batch",
    allowedEvidenceIds: Object.freeze([]),
    rejected: Object.freeze([])
  });
}
