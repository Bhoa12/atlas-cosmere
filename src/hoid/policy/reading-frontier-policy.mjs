const CURSOR_KEYS = ["workId", "editionId", "manifestRevision", "unitOrdinal"];
const GRANT_KEYS = ["workId", "editionId", "manifestRevision", "maxUnitOrdinal"];
const EVIDENCE_KEYS = ["evidenceId", ...CURSOR_KEYS];
const ENVELOPE_KEYS = ["readerCursor", "crossWorkGrants", "evidence"];
const MAX_ITEMS = 1000;

function record(value, label, keys) {
  if (value === null || typeof value !== "object" || Array.isArray(value)) throw new TypeError(`${label} must be a plain record`);
  const proto = Object.getPrototypeOf(value);
  if (proto !== Object.prototype && proto !== null) throw new TypeError(`${label} must be a plain record`);
  const descriptors = Object.getOwnPropertyDescriptors(value);
  for (const key of Reflect.ownKeys(descriptors)) {
    if (typeof key !== "string" || !keys.includes(key)) throw new TypeError(`${label} contains an unsupported field`);
    if (!( "value" in descriptors[key])) throw new TypeError(`${label} must not contain accessors`);
  }
  return Object.fromEntries(keys.filter((key) => Object.hasOwn(descriptors, key)).map((key) => [key, descriptors[key].value]));
}

function denseArray(value, label) {
  if (!Array.isArray(value) || value.length > MAX_ITEMS) throw new TypeError(`${label} must be a bounded array`);
  const descriptors = Object.getOwnPropertyDescriptors(value);
  for (let i = 0; i < value.length; i += 1) {
    const descriptor = descriptors[String(i)];
    if (!descriptor || !("value" in descriptor)) throw new TypeError(`${label} must be dense data`);
  }
  for (const key of Reflect.ownKeys(descriptors)) {
    if (key === "length") continue;
    if (typeof key !== "string" || !/^(0|[1-9]\\d*)$/.test(key) || Number(key) >= value.length) {
      throw new TypeError(`${label} contains unsupported properties`);
    }
  }
  return Array.from({ length: value.length }, (_, i) => descriptors[String(i)].value);
}

function identifier(value, label) {
  if (typeof value !== "string" || value.length === 0 || value.length > 200) throw new TypeError(`${label} must be a non-empty string`);
  return value;
}
function ordinal(value, label) {
  if (!Number.isSafeInteger(value) || value < 0) throw new TypeError(`${label} must be a non-negative safe integer`);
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
function scopeKey(scope) {
  return JSON.stringify([scope.workId, scope.editionId, scope.manifestRevision]);
}

/** Fail-closed policy. Grants are explicit and edition/revision bound. */
export function evaluateReadingFrontier(input) {
  const envelope = record(input, "input", ENVELOPE_KEYS);
  const cursor = normalizeCursor(envelope.readerCursor, "readerCursor", "unitOrdinal");
  const rawGrants = denseArray(envelope.crossWorkGrants ?? [], "crossWorkGrants");
  const rawEvidence = denseArray(envelope.evidence, "evidence");
  const grants = rawGrants.map((grant, index) => normalizeCursor(grant, `crossWorkGrants[${index}]`, "maxUnitOrdinal"));
  const grantKeys = new Set();
  for (const grant of grants) {
    const key = scopeKey(grant);
    if (grantKeys.has(key)) throw new TypeError("duplicate or ambiguous cross-work grant");
    grantKeys.add(key);
  }
  const seenEvidence = new Set();
  const decisions = rawEvidence.map((item, index) => {
    const normalized = record(item, `evidence[${index}]`, EVIDENCE_KEYS);
    const evidenceId = identifier(normalized.evidenceId, `evidence[${index}].evidenceId`);
    if (seenEvidence.has(evidenceId)) throw new TypeError("duplicate evidenceId");
    seenEvidence.add(evidenceId);
    const { evidenceId: ignored, ...scopeInput } = normalized;
    const scope = normalizeCursor(scopeInput, `evidence[${index}]`, "unitOrdinal");
    let allowed = false;
    let reason = "NO_AUTHORIZED_FRONTIER";
    if (scope.workId === cursor.workId) {
      if (scope.editionId === cursor.editionId && scope.manifestRevision === cursor.manifestRevision && scope.unitOrdinal <= cursor.unitOrdinal) {
        allowed = true; reason = "WITHIN_READER_FRONTIER";
      } else reason = "WORK_VERSION_MISMATCH_OR_FUTURE_UNIT";
    } else {
      const grant = grants.find((candidate) => scopeKey(candidate) === scopeKey(scope));
      if (grant && scope.unitOrdinal <= grant.maxUnitOrdinal) {
        allowed = true; reason = "WITHIN_EXPLICIT_CROSS_WORK_GRANT";
      } else reason = "CROSS_WORK_GRANT_REQUIRED_OR_EXCEEDED";
    }
    return Object.freeze({ evidenceId, allowed, reason });
  });
  const frozen = Object.freeze(decisions);
  return Object.freeze({ allowed: frozen.length > 0 && frozen.every((item) => item.allowed), decisions: frozen, publishable: frozen.length > 0 && frozen.every((item) => item.allowed) });
}
