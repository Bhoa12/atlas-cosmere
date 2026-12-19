const isRecord = value => value !== null && typeof value === "object" && !Array.isArray(value) && (Object.getPrototypeOf(value) === Object.prototype || Object.getPrototypeOf(value) === null);
const own = (obj, key) => Object.prototype.hasOwnProperty.call(obj, key);
function safeRecord(value, required) {
  if (!isRecord(value)) return false;
  const descriptors = Object.getOwnPropertyDescriptors(value);
  return required.every(key => own(descriptors, key) && "value" in descriptors[key]);
}

/** Final fail-closed check. Both snapshots must come from trusted server state. */
export function validateAnswerRelease({ before, after, answer, scope }) {
  try {
    if (!safeRecord(before, ["revision", "workId", "editionId", "maxUnitOrder", "authorized"]) ||
        !safeRecord(after, ["revision", "workId", "editionId", "maxUnitOrder", "authorized"]) ||
        !safeRecord(answer, ["citations"]) || !safeRecord(scope, ["workId", "editionId"])) {
      return Object.freeze({ allowed: false, reason: "invalid-shape" });
    }
    if (before.authorized !== true || after.authorized !== true)
      return Object.freeze({ allowed: false, reason: "authorization-denied" });
    if (before.revision !== after.revision || before.workId !== after.workId ||
        before.editionId !== after.editionId || before.maxUnitOrder !== after.maxUnitOrder)
      return Object.freeze({ allowed: false, reason: "snapshot-changed" });
    if (scope.workId !== before.workId || scope.editionId !== before.editionId)
      return Object.freeze({ allowed: false, reason: "scope-mismatch" });
    if (!Number.isSafeInteger(before.maxUnitOrder) || before.maxUnitOrder < 0 ||
        !Array.isArray(answer.citations) || answer.citations.length === 0)
      return Object.freeze({ allowed: false, reason: "invalid-citations" });
    const seen = new Set();
    for (const citation of answer.citations) {
      if (!safeRecord(citation, ["evidenceId", "workId", "editionId", "unitOrder"]))
        return Object.freeze({ allowed: false, reason: "invalid-citation" });
      if (typeof citation.evidenceId !== "string" || !citation.evidenceId ||
          seen.has(citation.evidenceId) || citation.workId !== before.workId ||
          citation.editionId !== before.editionId || !Number.isSafeInteger(citation.unitOrder) ||
          citation.unitOrder < 0 || citation.unitOrder > before.maxUnitOrder)
        return Object.freeze({ allowed: false, reason: "citation-outside-boundary" });
      seen.add(citation.evidenceId);
    }
    return Object.freeze({ allowed: true, reason: "revalidated" });
  } catch {
    return Object.freeze({ allowed: false, reason: "invalid-input" });
  }
}
