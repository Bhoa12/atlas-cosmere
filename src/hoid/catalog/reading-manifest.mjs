const ID = /^[a-z0-9][a-z0-9._:-]{0,127}$/;
const UNIT_KINDS = new Set(["prologue", "chapter", "interlude", "epilogue", "appendix"]);

function record(value, allowedKeys) {
  if (value === null || typeof value !== "object" || Array.isArray(value)) return null;
  const proto = Object.getPrototypeOf(value);
  if (proto !== Object.prototype && proto !== null) return null;
  const descriptors = Object.getOwnPropertyDescriptors(value);
  const keys = Reflect.ownKeys(descriptors);
  if (keys.some(k => typeof k !== "string" || !allowedKeys.includes(k))) return null;
  for (const key of keys) {
    const d = descriptors[key];
    if (!Object.hasOwn(d, "value") || d.get || d.set || !d.enumerable) return null;
  }
  return Object.fromEntries(keys.map(k => [k, descriptors[k].value]));
}

function fail(code) { return Object.freeze({ ok: false, code }); }

/**
 * Validate an edition-specific ordered reading manifest.
 * No narrative text is accepted; this is metadata only.
 */
export function validateReadingManifest(input) {
  const m = record(input, ["workId", "editionId", "revision", "units"]);
  if (!m) return fail("INVALID_MANIFEST_RECORD");
  if (![m.workId, m.editionId, m.revision].every(v => typeof v === "string" && ID.test(v)))
    return fail("INVALID_MANIFEST_ID");
  if (!Array.isArray(m.units) || m.units.length < 1 || m.units.length > 2000)
    return fail("INVALID_MANIFEST_UNITS");

  const units = [];
  const seen = new Set();
  for (let i = 0; i < m.units.length; i++) {
    if (!Object.hasOwn(m.units, i)) return fail("SPARSE_MANIFEST_UNITS");
    const u = record(m.units[i], ["unitId", "kind", "label", "ordinal"]);
    if (!u || typeof u.unitId !== "string" || !ID.test(u.unitId) ||
        !UNIT_KINDS.has(u.kind) || typeof u.label !== "string" ||
        u.label.length < 1 || u.label.length > 120 ||
        !Number.isSafeInteger(u.ordinal) || u.ordinal !== i + 1 ||
        seen.has(u.unitId)) return fail("INVALID_MANIFEST_UNIT");
    seen.add(u.unitId);
    units.push(Object.freeze({ unitId: u.unitId, kind: u.kind, label: u.label, ordinal: u.ordinal }));
  }

  return Object.freeze({
    ok: true,
    value: Object.freeze({
      workId: m.workId,
      editionId: m.editionId,
      revision: m.revision,
      units: Object.freeze(units)
    })
  });
}

/**
 * Resolve a persisted cursor against the exact manifest revision.
 * A cursor from another edition/revision is never silently remapped.
 */
export function authorizeReadingCursor(manifestResult, cursor) {
  if (!manifestResult?.ok || !manifestResult.value) return fail("MANIFEST_NOT_VALIDATED");
  const c = record(cursor, ["workId", "editionId", "manifestRevision", "unitId"]);
  if (!c) return fail("INVALID_READING_CURSOR");
  const m = manifestResult.value;
  if (c.workId !== m.workId || c.editionId !== m.editionId ||
      c.manifestRevision !== m.revision) return fail("READING_CURSOR_MANIFEST_MISMATCH");
  const unit = m.units.find(x => x.unitId === c.unitId);
  if (!unit) return fail("READING_CURSOR_UNIT_UNKNOWN");
  return Object.freeze({ ok: true, value: Object.freeze({
    workId: m.workId, editionId: m.editionId,
    manifestRevision: m.revision, unitId: unit.unitId,
    authorizedThroughOrdinal: unit.ordinal
  }) });
}
