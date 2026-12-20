/**
 * Monotonic, edition-bound reader progress transition contract.
 *
 * This pure contract validates a proposed server-side progress transition.
 * Persistence adapters MUST still perform an atomic compare-and-swap
 * (UPDATE ... WHERE version = expectedVersion) and require exactly one row.
 * Progress resets require a separate audited administrative operation.
 */

const fail = (code) => Object.freeze({ ok: false, code });
const isPlainRecord = (value) => {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
};
const readData = (record, key) => {
  const descriptor = Object.getOwnPropertyDescriptor(record, key);
  return descriptor && Object.hasOwn(descriptor, "value") ? descriptor.value : undefined;
};
const isId = (value) =>
  typeof value === "string" && /^[a-z0-9][a-z0-9._:-]{0,127}$/.test(value);
const isCounter = (value) => Number.isSafeInteger(value) && value >= 0;

const FIELDS = new Set([
  "subjectId", "workId", "editionId", "revision", "version", "completedUnit", "unitCount"
]);

/** Validate a trusted server-loaded progress snapshot. */
export function validateProgressSnapshot(input) {
  if (!isPlainRecord(input)) return fail("invalid_snapshot");
  for (const key of Reflect.ownKeys(input)) {
    if (typeof key !== "string" || !FIELDS.has(key)) return fail("unknown_snapshot_field");
    const descriptor = Object.getOwnPropertyDescriptor(input, key);
    if (!descriptor || !Object.hasOwn(descriptor, "value")) return fail("accessor_not_allowed");
  }

  const subjectId = readData(input, "subjectId");
  const workId = readData(input, "workId");
  const editionId = readData(input, "editionId");
  const revision = readData(input, "revision");
  const version = readData(input, "version");
  const completedUnit = readData(input, "completedUnit");
  const unitCount = readData(input, "unitCount");

  if (![subjectId, workId, editionId, revision].every(isId)) return fail("invalid_identity");
  if (!isCounter(version)) return fail("invalid_version");
  if (!isCounter(completedUnit) || !Number.isSafeInteger(unitCount) ||
      unitCount < 1 || completedUnit > unitCount) return fail("invalid_progress");

  return Object.freeze({
    ok: true,
    snapshot: Object.freeze({
      subjectId, workId, editionId, revision, version, completedUnit, unitCount
    })
  });
}

/**
 * Validate a single forward transition. A valid result is necessary but not
 * sufficient for persistence: callers must commit it with an atomic CAS.
 */
export function validateProgressTransition(currentInput, nextInput) {
  const currentResult = validateProgressSnapshot(currentInput);
  const nextResult = validateProgressSnapshot(nextInput);
  if (!currentResult.ok || !nextResult.ok) return fail("invalid_transition_snapshot");

  const current = currentResult.snapshot;
  const next = nextResult.snapshot;

  if (next.subjectId !== current.subjectId) return fail("subject_changed");
  if (next.workId !== current.workId) return fail("work_changed");
  if (next.editionId !== current.editionId) return fail("edition_changed");
  if (next.unitCount !== current.unitCount) return fail("edition_structure_changed");
  if (next.version !== current.version + 1) return fail("version_not_sequential");
  if (next.revision === current.revision) return fail("revision_not_rotated");
  if (next.completedUnit < current.completedUnit) return fail("progress_regression");

  return Object.freeze({
    ok: true,
    transition: Object.freeze({
      subjectId: current.subjectId,
      workId: current.workId,
      editionId: current.editionId,
      expectedVersion: current.version,
      nextVersion: next.version,
      fromUnit: current.completedUnit,
      toUnit: next.completedUnit,
      revision: next.revision
    })
  });
}
