/**
 * Cross-work spoiler authorization gate.
 *
 * Metadata-only and fail-closed. It checks each work independently and does
 * not infer chronology or determine whether evidence semantically contains a
 * spoiler. Source authenticity and atomic progress revalidation remain upstream
 * responsibilities.
 */
function plainRecord(value) {
  if (value === null || typeof value !== "object") return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

function ownData(record, key) {
  const descriptor = Object.getOwnPropertyDescriptor(record, key);
  return descriptor && Object.hasOwn(descriptor, "value") ? descriptor.value : undefined;
}

function nonEmptyString(value) {
  return typeof value === "string" && value.trim() !== "";
}

function decision(status, reason) {
  return Object.freeze({ status, reason });
}

/**
 * Authorize a batch of evidence against explicit per-work progress.
 *
 * progressByWork is keyed by exact workId. Each progress value must contain
 * workId, editionId, boundaryMapVersion, progressRevision, boundaryOrdinal.
 * Evidence requires evidenceId, workId, editionId, boundaryMapVersion,
 * sourceId, locatorId, startOrdinal, and endOrdinal.
 *
 * Returns only a generic decision; never echoes blocked evidence or claims.
 */
export function authorizeCrossWorkEvidence(progressByWork, evidenceItems) {
  try {
    if (!plainRecord(progressByWork) || !Array.isArray(evidenceItems) || evidenceItems.length === 0) {
      return decision("abstain", "invalid_input");
    }

    const seen = new Set();
    for (let index = 0; index < evidenceItems.length; index += 1) {
      if (!Object.hasOwn(evidenceItems, index)) return decision("abstain", "invalid_input");
      const evidence = evidenceItems[index];
      if (!plainRecord(evidence)) return decision("abstain", "invalid_evidence");

      const evidenceId = ownData(evidence, "evidenceId");
      const workId = ownData(evidence, "workId");
      const editionId = ownData(evidence, "editionId");
      const mapVersion = ownData(evidence, "boundaryMapVersion");
      const sourceId = ownData(evidence, "sourceId");
      const locatorId = ownData(evidence, "locatorId");
      const start = ownData(evidence, "startOrdinal");
      const end = ownData(evidence, "endOrdinal");

      if (![evidenceId, workId, editionId, mapVersion, sourceId, locatorId].every(nonEmptyString) ||
          !Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start < 0 || end < start) {
        return decision("deny_unverified", "invalid_evidence_scope");
      }
      if (seen.has(evidenceId)) return decision("deny_unverified", "duplicate_evidence");
      seen.add(evidenceId);

      // Exact own-property lookup: no inherited work authorization.
      if (!Object.hasOwn(progressByWork, workId)) {
        return decision("deny_spoiler", "work_not_opted_in");
      }
      const progress = ownData(progressByWork, workId);
      if (!plainRecord(progress)) return decision("deny_unverified", "invalid_work_progress");

      const pWork = ownData(progress, "workId");
      const pEdition = ownData(progress, "editionId");
      const pMap = ownData(progress, "boundaryMapVersion");
      const pRevision = ownData(progress, "progressRevision");
      const boundary = ownData(progress, "boundaryOrdinal");
      if (![pWork, pEdition, pMap, pRevision].every(nonEmptyString) ||
          !Number.isSafeInteger(boundary) || boundary < 0) {
        return decision("deny_unverified", "invalid_work_progress");
      }
      if (pWork !== workId || pEdition !== editionId || pMap !== mapVersion) {
        return decision("deny_unverified", "scope_mismatch");
      }
      if (end > boundary) return decision("deny_spoiler", "beyond_work_boundary");
    }
    return decision("allow", "all_evidence_within_explicit_work_boundaries");
  } catch {
    return decision("abstain", "invalid_input");
  }
}
