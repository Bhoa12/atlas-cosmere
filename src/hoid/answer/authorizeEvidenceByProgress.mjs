/**
 * Provider-neutral, fail-closed evidence gate based on per-work reading ceilings.
 * Ceilings must come from confirmed progress and explicit cross-work permissions.
 */
const isRecord = value => value !== null && typeof value === "object" &&
  (Object.getPrototypeOf(value) === Object.prototype || Object.getPrototypeOf(value) === null);
const nonBlank = value => typeof value === "string" && value.trim().length > 0;
const validOrdinal = value => Number.isSafeInteger(value) && value >= 0;

/**
 * progress: { workUnitCeilings: { [workId]: maxReadableUnitOrdinal } }
 * candidate: { evidenceId, workId, unitOrdinal, ... }
 * Ordinals must come from a verified, edition-specific structural map.
 */
export function authorizeEvidenceByProgress(progress, candidates) {
  try {
    if (!isRecord(progress) || !isRecord(progress.workUnitCeilings) ||
        !Array.isArray(candidates)) {
      return { valid: false, error: "progress-gate:invalid-input", allowed: [], denied: [] };
    }
    const ceilings = Object.create(null);
    for (const workId of Object.keys(progress.workUnitCeilings)) {
      const ceiling = progress.workUnitCeilings[workId];
      if (!nonBlank(workId) || !validOrdinal(ceiling)) {
        return { valid: false, error: "progress-gate:invalid-ceiling", allowed: [], denied: [] };
      }
      ceilings[workId] = ceiling;
    }
    const allowed = [], denied = [];
    for (let i = 0; i < candidates.length; i++) {
      if (!Object.prototype.hasOwnProperty.call(candidates, i)) {
        denied.push({ index: i, reason: "sparse-candidate" });
        continue;
      }
      const candidate = candidates[i];
      if (!isRecord(candidate) || !nonBlank(candidate.evidenceId) ||
          !nonBlank(candidate.workId) || !validOrdinal(candidate.unitOrdinal)) {
        denied.push({ index: i, reason: "invalid-evidence-locator" });
        continue;
      }
      if (!Object.prototype.hasOwnProperty.call(ceilings, candidate.workId)) {
        denied.push({ evidenceId: candidate.evidenceId, reason: "work-not-authorized" });
        continue;
      }
      if (candidate.unitOrdinal > ceilings[candidate.workId]) {
        denied.push({ evidenceId: candidate.evidenceId, reason: "beyond-reading-ceiling" });
        continue;
      }
      allowed.push(candidate);
    }
    return { valid: true, allowed, denied };
  } catch {
    return { valid: false, error: "progress-gate:inspection-failed", allowed: [], denied: [] };
  }
}
