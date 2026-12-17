const CURSOR_KEYS = ["workId", "editionId", "manifestRevision", "unitOrdinal"];
const GRANT_KEYS = ["workId", "editionId", "manifestRevision", "maxUnitOrdinal"];
const EVIDENCE_KEYS = ["evidenceId", ...CURSOR_KEYS];

function record(value, label, keys) {
  if (value === null || typeof value !== "object" || Array.isArray(value)) {
    throw new TypeError(`${label} must be a plain record`);
  }
  const proto = Object.getPrototypeOf(value);
  if (proto !== Object.prototype && proto !== null) {
    throw new TypeError(`${label} must be a plain record`);
  }
  const descriptors = Object.getOwnPropertyDescriptors(value);
  for (const key of Reflect.ownKeys(descriptors)) {
    if (typeof key !== "string" || !keys.includes(key)) {
      throw new TypeError(`${label} contains an unsupported field`);
    }
    const descriptor = descriptors[key];
    if (!("value" in descriptor)) {
      throw new TypeError(`${label} must not contain accessors`);
    }
  }
  return Object.fromEntries(keys.filter((key) => Object.hasOwn(descriptors, key))
    .map((key) => [key, descriptors[key].value]));
}

function identifier(value, label) {
  if (typeof value !== "string" || value.length === 0 || value.length > 200) {
    throw new TypeError(`${label} must be a non-empty string`);
  }
  return value;
}

function ordinal(value, label) {
  if (!Number.isSafeInteger(value) || value < 0) {
    throw new TypeError(`${label} must be a non-negative safe integer`);
  }
  return value;
}

function normalizeCursor(input, label, ordinalKey) {
  const item = record(input, label, ordinalKey === "unitOrdinal" ? CURSOR_KEYS : GRANT_KEYS);
  return Object.freeze({
    workId: identifier(item.workId, `${label}.workId`),
    editionId: identifier(item.editionId, `${label}.editionId`),
    manifestRevision: identifier(item.manifestRevision, `${label}.manifestRevision`),
    [ordinalKey]: ordinal(item[ordinalKey], `${label}.${ordinalKey}`),
  });
}

/**
 * Fail-closed reading frontier. Cross-work evidence is never inferred from
 * publication order: it requires an explicit, edition-bound grant.
 */
export function evaluateReadingFrontier({ readerCursor, crossWorkGrants = [], evidence }) {
  const cursor = normalizeCursor(readerCursor, "readerCursor", "unitOrdinal");
  if (!Array.isArray(crossWorkGrants) || !Array.isArray(evidence)) {
    throw new TypeError("crossWorkGrants and evidence must be arrays");
  }
  const grants = crossWorkGrants.map((grant, index) =>
    normalizeCursor(grant, `crossWorkGrants[${index}]`, "maxUnitOrdinal"));
  const decisions = evidence.map((item, index) => {
    const normalized = record(item, `evidence[${index}]`, EVIDENCE_KEYS);
    const evidenceId = identifier(normalized.evidenceId, `evidence[${index}].evidenceId`);
    const { evidenceId: ignoredEvidenceId, ...scopeInput } = normalized;
    const scope = normalizeCursor(scopeInput, `evidence[${index}]`, "unitOrdinal");
    let allowed = false;
    let reason = "NO_AUTHORIZED_FRONTIER";
    if (scope.workId === cursor.workId) {
      if (scope.editionId === cursor.editionId &&
          scope.manifestRevision === cursor.manifestRevision &&
          scope.unitOrdinal <= cursor.unitOrdinal) {
        allowed = true;
        reason = "WITHIN_READER_FRONTIER";
      } else {
        reason = "WORK_VERSION_MISMATCH_OR_FUTURE_UNIT";
      }
    } else {
      const grant = grants.find((candidate) =>
        candidate.workId === scope.workId &&
        candidate.editionId === scope.editionId &&
        candidate.manifestRevision === scope.manifestRevision);
      if (grant && scope.unitOrdinal <= grant.maxUnitOrdinal) {
        allowed = true;
        reason = "WITHIN_EXPLICIT_CROSS_WORK_GRANT";
      } else {
        reason = "CROSS_WORK_GRANT_REQUIRED_OR_EXCEEDED";
      }
    }
    return Object.freeze({ evidenceId, allowed, reason });
  });
  const frozen = Object.freeze(decisions);
  return Object.freeze({
    allowed: frozen.every((decision) => decision.allowed),
    decisions: frozen,
    publishable: frozen.length > 0 && frozen.every((decision) => decision.allowed),
  });
}
