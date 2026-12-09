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
    if (!progressField.ok || !candidatesField.ok ||
        !Array.isArray(candidatesField.value) ||
        candidatesField.value.length > MAX_CANDIDATES) return invalid();

    const progressByWork = readRecord(progressField.value);
    if (!progressByWork.ok) return invalid();

    const seen = new Set();
    const allowedEvidenceIds = [];
    const rejected = [];

    for (const candidate of candidatesField.value) {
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
