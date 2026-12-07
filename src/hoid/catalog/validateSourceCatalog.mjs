const INDEX = new Set(["verified", "unverified", "unavailable"]);
const UNIT_MAP = new Set(["verified", "unverified", "absent"]);
const CONTENT = new Set(["available", "unavailable", "not_checked"]);

const isRecord = value => value !== null && typeof value === "object" &&
  (Object.getPrototypeOf(value) === Object.prototype || Object.getPrototypeOf(value) === null);
const nonBlank = value => typeof value === "string" && value.trim().length > 0;
const opaqueHandle = value => nonBlank(value) && !/[\\/]/.test(value) &&
  !/^[a-z][a-z0-9+.-]*:/i.test(value);

export function validateSourceCatalog(entries) {
  try {
    const errors = [];
    if (!Array.isArray(entries)) return { valid: false, errors: ["catalog:expected_array"] };
    const sourceIds = new Set();
    const containerIds = new Set();

    for (let index = 0; index < entries.length; index += 1) {
      const at = `entries[${index}]`;
      // Array iteration methods skip holes; catalog positions must be explicit.
      if (!Object.prototype.hasOwnProperty.call(entries, index)) {
        errors.push(`${at}:sparse_entry`);
        continue;
      }
      const entry = entries[index];
      if (!isRecord(entry)) { errors.push(`${at}:expected_record`); continue; }
      const allowed = new Set(["sourceId","containerId","workId","title","series","format","language","editionId","indexStatus","unitMapStatus","contentAccessStatus","contentDigest","rightsPolicy"]);
      for (const key of Object.keys(entry)) if (!allowed.has(key)) errors.push(`${at}:unknown_field:${key}`);
      for (const key of ["sourceId","workId","title"]) if (!nonBlank(entry[key])) errors.push(`${at}:invalid_${key}`);
      if (!opaqueHandle(entry.containerId)) errors.push(`${at}:invalid_containerId`);
      if (entry.format !== "epub") errors.push(`${at}:invalid_format`);
      if (!INDEX.has(entry.indexStatus)) errors.push(`${at}:invalid_indexStatus`);
      if (entry.unitMapStatus !== undefined && !UNIT_MAP.has(entry.unitMapStatus)) errors.push(`${at}:invalid_unitMapStatus`);
      if (entry.contentAccessStatus !== undefined && !CONTENT.has(entry.contentAccessStatus)) errors.push(`${at}:invalid_contentAccessStatus`);
      if (entry.rightsPolicy !== "metadata-and-original-summary-only") errors.push(`${at}:invalid_rightsPolicy`);
      for (const key of ["series","language","editionId","contentDigest"]) {
        if (entry[key] !== undefined && entry[key] !== null && typeof entry[key] !== "string") errors.push(`${at}:invalid_${key}`);
      }
      if (nonBlank(entry.sourceId)) {
        if (sourceIds.has(entry.sourceId)) errors.push(`${at}:duplicate_sourceId`);
        sourceIds.add(entry.sourceId);
      }
      if (nonBlank(entry.containerId)) {
        if (containerIds.has(entry.containerId)) errors.push(`${at}:duplicate_containerId`);
        containerIds.add(entry.containerId);
      }
    }
    return { valid: errors.length === 0, errors };
  } catch {
    // Hostile proxies/getters must not escape the catalog trust boundary.
    return { valid: false, errors: ["catalog:inspection_failed"] };
  }
}
