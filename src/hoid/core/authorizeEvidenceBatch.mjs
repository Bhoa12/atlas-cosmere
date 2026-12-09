import { authorizeEvidenceByProgress } from "./authorizeEvidenceByProgress.mjs";

const MAX_CANDIDATES = 500;

/**
 * Authorize a bounded evidence batch against one progress snapshot.
 * Returns identifiers and reason codes only; never returns evidence payloads.
 * A malformed batch is rejected as a whole to avoid ambiguous partial results.
 */
export function authorizeEvidenceBatch(input) {
  try {
    const args = readRecord(input);
    if (!args.ok) return invalid();
    const progressField = ownData(args.value, "progress");
    const candidatesField = ownData(args.value, "candidates");
    if (!progressField.ok || !candidatesField.ok || !Array.isArray(candidatesField.value) ||
        candidatesField.value.length > MAX_CANDIDATES) return invalid();

    const candidates = candidatesField.value;
    const seen = new Set();
    const allowedEvidenceIds = [];
    const rejected = [];

    for (const candidate of candidates) {
      const row = readRecord(candidate);
      if (!row.ok) return invalid();
      const idField = ownData(row.value, "evidenceId");
      const evidenceField = ownData(row.value, "evidence");
      if (!idField.ok || !evidenceField.ok ||
          typeof idField.value !== "string" || !idField.value.trim() ||
          idField.value.length > 200 || seen.has(idField.value)) return invalid();
      seen.add(idField.value);

      const decision = authorizeEvidenceByProgress({
        progress: progressField.value,
        evidence: evidenceField.value
      });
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
  return Object.freeze({ valid: false, reason: "invalid_batch", allowedEvidenceIds: Object.freeze([]), rejected: Object.freeze([]) });
}
