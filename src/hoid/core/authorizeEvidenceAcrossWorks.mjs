import { authorizeEvidenceByProgress } from "./authorizeEvidenceByProgress.mjs";
const MAX_CANDIDATES = 500;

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
    const seen = new Set(), allowedEvidenceIds = [], rejected = [];
    for (const candidate of candidates.value) {
      const row = readRecord(candidate);
      if (!row.ok) return invalid();
      const idField = ownData(row.value, "evidenceId"), evidenceField = ownData(row.value, "evidence");
      if (!idField.ok || !evidenceField.ok || typeof idField.value !== "string" ||
          !idField.value.trim() || idField.value.length > 200 || seen.has(idField.value)) return invalid();
      seen.add(idField.value);
      const evidence = readRecord(evidenceField.value);
      if (!evidence.ok) return invalid();
      const workField = ownData(evidence.value, "workId");
      if (!workField.ok || typeof workField.value !== "string" || !workField.value.trim()) return invalid();
      const p = ownData(progressByWork.value, workField.value);
      const decision = p.ok ? authorizeEvidenceByProgress({ progress: p.value, evidence: evidence.value })
        : Object.freeze({ allowed: false, reason: "missing_work_progress" });
      if (decision.allowed) allowedEvidenceIds.push(idField.value);
      else rejected.push(Object.freeze({ evidenceId: idField.value, reason: decision.reason }));
    }
    return Object.freeze({ valid: true, allowedEvidenceIds: Object.freeze(allowedEvidenceIds), rejected: Object.freeze(rejected) });
  } catch { return invalid(); }
}

// Accept only a dense ordinary Array, snapshotting own data slots without invoking
// caller-controlled iterators or accessors. Array subclasses are rejected.
function snapshotDenseArray(value) {
  if (!Array.isArray(value) || Object.getPrototypeOf(value) !== Array.prototype) return { ok: false };
  const length = ownData(value, "length");
  if (!length.ok || !Number.isSafeInteger(length.value) || length.value < 0 || length.value > MAX_CANDIDATES) return { ok: false };
  const keys = Reflect.ownKeys(value);
  if (keys.length !== length.value + 1 || keys.some(key => {
    if (key === "length") return false;
    if (typeof key !== "string" || !/^(0|[1-9]\d*)$/.test(key)) return true;
    return String(Number(key)) !== key || Number(key) >= length.value;
  })) return { ok: false };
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
  return proto === Object.prototype || proto === null ? { ok: true, value } : { ok: false };
}
function ownData(record, key) {
  const descriptor = Object.getOwnPropertyDescriptor(record, key);
  return descriptor && Object.prototype.hasOwnProperty.call(descriptor, "value")
    ? { ok: true, value: descriptor.value } : { ok: false };
}
function invalid() {
  return Object.freeze({ valid: false, reason: "invalid_batch", allowedEvidenceIds: Object.freeze([]), rejected: Object.freeze([]) });
}
