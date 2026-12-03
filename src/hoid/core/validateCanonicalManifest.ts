/** Provider-neutral validation for canonical reading manifests.
 * This validates structural integrity only; it does not establish source access
 * or authorize any narrative claim.
 */
export type ManifestInput = Readonly<{
  workId: string;
  manifestRevision: string;
  sectionIds: readonly string[];
}>;

export type ManifestValidation =
  | Readonly<{ valid: true; manifest: Readonly<ManifestInput> }>
  | Readonly<{ valid: false; reason:
      | "invalid-shape"
      | "empty-identifier"
      | "duplicate-section"
      | "empty-sections"
      | "invalid-section"
    }>;

/** Reject malformed manifests before they can define spoiler coordinates. */
export function validateCanonicalManifest(
  input: unknown,
): ManifestValidation {
  if (typeof input !== "object" || input === null || Array.isArray(input)) {
    return { valid: false, reason: "invalid-shape" };
  }

  const value = input as Record<string, unknown>;
  if (
    typeof value.workId !== "string" ||
    typeof value.manifestRevision !== "string" ||
    !Array.isArray(value.sectionIds)
  ) {
    return { valid: false, reason: "invalid-shape" };
  }

  if (!value.workId.trim() || !value.manifestRevision.trim()) {
    return { valid: false, reason: "empty-identifier" };
  }

  if (value.sectionIds.length === 0) {
    return { valid: false, reason: "empty-sections" };
  }

  const seen = new Set<string>();
  const sectionIds: string[] = [];
  for (const sectionId of value.sectionIds) {
    if (typeof sectionId !== "string" || !sectionId.trim()) {
      return { valid: false, reason: "invalid-section" };
    }
    if (seen.has(sectionId)) {
      return { valid: false, reason: "duplicate-section" };
    }
    seen.add(sectionId);
    sectionIds.push(sectionId);
  }

  return {
    valid: true,
    manifest: Object.freeze({
      workId: value.workId,
      manifestRevision: value.manifestRevision,
      sectionIds: Object.freeze(sectionIds),
    }),
  };
}
