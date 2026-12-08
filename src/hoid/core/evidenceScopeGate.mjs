/**
 * Fail-closed evidence scope gate.
 * Metadata-only: does not establish factual truth or authenticate a source.
 */
const REQUIRED = [
  "workId",
  "editionId",
  "boundaryMapVersion",
  "sourceId",
  "locatorId",
  "evidenceRevision",
];

function plainRecord(value) {
  if (value === null || typeof value !== "object") return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

function ownData(record, key) {
  const descriptor = Object.getOwnPropertyDescriptor(record, key);
  return descriptor && Object.hasOwn(descriptor, "value") ? descriptor.value : undefined;
}

/**
 * Returns an authorization decision, never the evidence payload.
 * Evidence interval is inclusive and must be wholly at/before reader progress.
 */
export function authorizeEvidenceScope(progress, evidence) {
  try {
    if (!plainRecord(progress) || !plainRecord(evidence)) return Object.freeze({ allowed: false, reason: "invalid_record" });
    const progressFields = ["workId", "editionId", "boundaryMapVersion", "progressRevision"];
    const p = Object.create(null);
    for (const field of progressFields) {
      const value = ownData(progress, field);
      if (typeof value !== "string" || value.trim() === "") return Object.freeze({ allowed: false, reason: "invalid_progress" });
      p[field] = value;
    }
    const boundary = ownData(progress, "boundaryOrdinal");
    if (!Number.isSafeInteger(boundary) || boundary < 0) return Object.freeze({ allowed: false, reason: "invalid_progress" });

    const e = Object.create(null);
    for (const field of REQUIRED) {
      const value = ownData(evidence, field);
      if (typeof value !== "string" || value.trim() === "") return Object.freeze({ allowed: false, reason: "invalid_evidence" });
      e[field] = value;
    }
    const start = ownData(evidence, "startOrdinal");
    const end = ownData(evidence, "endOrdinal");
    if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start < 0 || end < start) {
      return Object.freeze({ allowed: false, reason: "invalid_interval" });
    }
    for (const field of ["workId", "editionId", "boundaryMapVersion"]) {
      if (e[field] !== p[field]) return Object.freeze({ allowed: false, reason: "scope_mismatch" });
    }
    if (end > boundary) return Object.freeze({ allowed: false, reason: "beyond_reader_boundary" });
    return Object.freeze({ allowed: true, reason: "within_reader_boundary", evidenceRevision: e.evidenceRevision });
  } catch {
    return Object.freeze({ allowed: false, reason: "invalid_record" });
  }
}
