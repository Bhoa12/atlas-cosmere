const own = (value, key) => {
  const descriptor = Object.getOwnPropertyDescriptor(value, key);
  return descriptor && Object.hasOwn(descriptor, "value") ? descriptor.value : undefined;
};
const plain = value => {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
};
const fail = code => Object.freeze({ ok: false, code, readyWorkIds: Object.freeze([]) });
const nonempty = value => typeof value === "string" && value.trim().length > 0;
const sha256 = value => typeof value === "string" && /^[a-f0-9]{64}$/i.test(value);

/**
 * Cross-check a redacted EPUB ingestion report against the approved metadata
 * catalog. This validates report claims only; it does not read EPUB bytes,
 * verify a digest against a file, or authorize narrative retrieval.
 */
export function validateIngestionReportAgainstCatalog(catalog, report) {
  if (!Array.isArray(catalog) || catalog.length === 0 || catalog.length > 100) return fail("invalid_catalog");
  if (!plain(report) || own(report, "schemaVersion") !== 1) return fail("invalid_report");
  const entries = own(report, "works");
  if (!Array.isArray(entries) || entries.length !== catalog.length) return fail("inventory_count_mismatch");

  const approved = new Map();
  for (let i = 0; i < catalog.length; i += 1) {
    const item = Object.getOwnPropertyDescriptor(catalog, String(i));
    if (!item || !Object.hasOwn(item, "value") || !plain(item.value)) return fail("invalid_catalog_entry");
    const id = own(item.value, "id"), title = own(item.value, "title");
    if (!nonempty(id) || !nonempty(title) || approved.has(id)) return fail("invalid_catalog_entry");
    approved.set(id, title);
  }

  const seenWorks = new Set(), seenSources = new Set(), seenUnits = new Set();
  const readyWorkIds = [];
  for (let i = 0; i < entries.length; i += 1) {
    const descriptor = Object.getOwnPropertyDescriptor(entries, String(i));
    if (!descriptor || !Object.hasOwn(descriptor, "value") || !plain(descriptor.value)) return fail("invalid_report_entry");
    const entry = descriptor.value;
    const workId = own(entry, "workId"), title = own(entry, "title");
    const sourceId = own(entry, "sourceId"), status = own(entry, "status");
    const edition = own(entry, "edition"), units = own(entry, "units");
    const warnings = own(entry, "warnings");
    if (!approved.has(workId) || approved.get(workId) !== title || seenWorks.has(workId)) return fail("catalog_identity_mismatch");
    if (!nonempty(sourceId) || seenSources.has(sourceId)) return fail("duplicate_or_missing_source_id");
    if (!["available", "unavailable", "needs_review"].includes(status)) return fail("invalid_source_status");
    if (!plain(edition) || !nonempty(own(edition, "editionId")) ||
        !sha256(own(edition, "sha256")) || !nonempty(own(edition, "manifestRevision"))) return fail("invalid_edition_attestation");
    if (!Array.isArray(units) || !Array.isArray(warnings)) return fail("invalid_report_collections");

    for (let j = 0; j < units.length; j += 1) {
      const unitDescriptor = Object.getOwnPropertyDescriptor(units, String(j));
      if (!unitDescriptor || !Object.hasOwn(unitDescriptor, "value") || !plain(unitDescriptor.value)) return fail("invalid_unit");
      const unitId = own(unitDescriptor.value, "unitId");
      if (!nonempty(unitId) || seenUnits.has(unitId)) return fail("duplicate_or_missing_unit_id");
      seenUnits.add(unitId);
    }
    if (status === "available" && units.length === 0) return fail("available_source_without_units");
    if (status !== "available" && units.length !== 0) return fail("unavailable_source_has_units");
    for (const warning of warnings) if (!nonempty(warning)) return fail("invalid_warning");

    seenWorks.add(workId);
    seenSources.add(sourceId);
    if (status === "available") readyWorkIds.push(workId);
  }
  if (seenWorks.size !== approved.size) return fail("catalog_coverage_mismatch");
  return Object.freeze({
    ok: true,
    code: "redacted_report_matches_catalog",
    readyWorkIds: Object.freeze(readyWorkIds.sort()),
    unavailableCount: entries.length - readyWorkIds.length,
    note: "Report claims are structurally consistent; source bytes and digests remain unverified by this function."
  });
}
