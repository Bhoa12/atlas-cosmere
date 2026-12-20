/**
 * Edition-scoped reading boundary contract.
 *
 * A chapter/unit ordinal is meaningful only within one immutable edition.
 * This module validates trusted server snapshots; it does not authenticate
 * readers, inspect EPUB files, or authorize source retrieval by itself.
 */
const fail = (code) => Object.freeze({ ok: false, code });
const own = (value, key) => {
  const d = Object.getOwnPropertyDescriptor(value, key);
  return d && Object.hasOwn(d, "value") ? d.value : undefined;
};
const plain = (value) => {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const p = Object.getPrototypeOf(value);
  return p === Object.prototype || p === null;
};
const id = (v) => typeof v === "string" && /^[a-z0-9][a-z0-9._:-]{0,127}$/.test(v);
const nonNegative = (v) => Number.isSafeInteger(v) && v >= 0;

/**
 * Validate a server-loaded reading snapshot. Unknown fields are rejected so
 * client-supplied spoiler flags, chapter claims, or edition aliases cannot
 * silently become part of the authorization context.
 */
export function validateReadingBoundary(input) {
  if (!plain(input)) return fail("invalid_snapshot");
  const allowed = new Set(["subjectId", "workId", "editionId", "revision", "completedUnit", "unitCount"]);
  for (const key of Reflect.ownKeys(input)) {
    if (typeof key !== "string" || !allowed.has(key)) return fail("unknown_snapshot_field");
    const d = Object.getOwnPropertyDescriptor(input, key);
    if (!d || !Object.hasOwn(d, "value") || d.get || d.set) return fail("accessor_not_allowed");
  }
  const subjectId = own(input, "subjectId");
  const workId = own(input, "workId");
  const editionId = own(input, "editionId");
  const revision = own(input, "revision");
  const completedUnit = own(input, "completedUnit");
  const unitCount = own(input, "unitCount");
  if (![subjectId, workId, editionId, revision].every(id)) return fail("invalid_identity");
  if (!nonNegative(completedUnit) || !Number.isSafeInteger(unitCount) || unitCount < 1 ||
      completedUnit > unitCount) return fail("invalid_reading_boundary");
  return Object.freeze({
    ok: true,
    snapshot: Object.freeze({ subjectId, workId, editionId, revision, completedUnit, unitCount })
  });
}

/**
 * Compare two already validated snapshots. Any identity, edition, revision,
 * or progress change invalidates work generated against the earlier snapshot.
 */
export function sameReadingBoundary(before, after) {
  const a = validateReadingBoundary(before);
  const b = validateReadingBoundary(after);
  if (!a.ok || !b.ok) return false;
  const x = a.snapshot;
  const y = b.snapshot;
  return x.subjectId === y.subjectId &&
    x.workId === y.workId &&
    x.editionId === y.editionId &&
    x.revision === y.revision &&
    x.completedUnit === y.completedUnit &&
    x.unitCount === y.unitCount;
}

/**
 * Check a source locator against the exact edition and completed unit range.
 * The locator is metadata only; callers must separately run source lineage,
 * publication-state, quarantine, and claim-evidence checks.
 */
export function isLocatorWithinBoundary(locator, boundary) {
  const checked = validateReadingBoundary(boundary);
  if (!checked.ok || !plain(locator)) return false;
  const workId = own(locator, "workId");
  const editionId = own(locator, "editionId");
  const unit = own(locator, "unit");
  return workId === checked.snapshot.workId &&
    editionId === checked.snapshot.editionId &&
    nonNegative(unit) &&
    unit <= checked.snapshot.completedUnit;
}
