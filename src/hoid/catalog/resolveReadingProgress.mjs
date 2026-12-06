/**
 * Resolve a reader position against a verified, edition-specific manifest.
 * No I/O and no provider dependency. Trust is delegated to an injected verifier.
 */
export function resolveReadingProgress({ manifest, progress, verifyManifest }) {
  const abstain = (reason) => ({ ok: false, reason });
  try {
    if (typeof verifyManifest !== "function" || verifyManifest(manifest) !== true) {
      return abstain("manifest-unverified");
    }
    if (!manifest || !progress ||
        typeof manifest.workId !== "string" ||
        typeof manifest.editionId !== "string" ||
        typeof manifest.revision !== "string" ||
        !Array.isArray(manifest.units)) return abstain("invalid-manifest");
    const { workId, editionId, revision, unitId, ordinal, confirmed } = progress;
    if (confirmed !== true) return abstain("progress-unconfirmed");
    if (workId !== manifest.workId || editionId !== manifest.editionId ||
        revision !== manifest.revision) return abstain("progress-manifest-mismatch");
    if (typeof unitId !== "string" || !Number.isSafeInteger(ordinal) || ordinal < 1) {
      return abstain("invalid-position");
    }
    const units = manifest.units;
    if (units.some(u => !u || typeof u.unitId !== "string" ||
        !Number.isSafeInteger(u.ordinal) || u.ordinal < 1)) return abstain("invalid-manifest");
    const ids = new Set(units.map(u => u.unitId));
    const ordinals = new Set(units.map(u => u.ordinal));
    if (ids.size !== units.length || ordinals.size !== units.length) return abstain("invalid-manifest");
    const unit = units.find(u => u.unitId === unitId);
    if (!unit || unit.ordinal !== ordinal) return abstain("position-not-in-manifest");
    return { ok: true, workId, editionId, revision, unitId, ordinal };
  } catch {
    return abstain("verification-error");
  }
}
