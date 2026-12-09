const STATES = new Set(["catalog_only", "package_unverified", "package_verified", "navigation_verified", "content_located"]);

const ownData = (value, key) => {
  const descriptor = Object.getOwnPropertyDescriptor(value, key);
  return descriptor && Object.hasOwn(descriptor, "value") ? descriptor.value : undefined;
};

/**
 * Resolve source readiness without treating catalog membership as access.
 * This is metadata-only: it does not open files or verify their contents.
 */
export function assessSourceReadiness(record) {
  if (!record || typeof record !== "object" || Array.isArray(record)) {
    return { status: "unverified", usableAsEvidence: false, reason: "invalid_record" };
  }

  const sourceId = ownData(record, "sourceId");
  const status = ownData(record, "status");
  const editionId = ownData(record, "editionId");
  const locator = ownData(record, "locator");

  if (typeof sourceId !== "string" || !sourceId.trim() || !STATES.has(status)) {
    return { status: "unverified", usableAsEvidence: false, reason: "invalid_metadata" };
  }

  if (status !== "content_located") {
    return { status, usableAsEvidence: false, reason: "content_not_located" };
  }

  if (typeof editionId !== "string" || !editionId.trim() ||
      !locator || typeof locator !== "object" || Array.isArray(locator) ||
      typeof ownData(locator, "resourceId") !== "string" ||
      !ownData(locator, "resourceId").trim() ||
      typeof ownData(locator, "fragment") !== "string" ||
      !ownData(locator, "fragment").trim()) {
    return { status: "unverified", usableAsEvidence: false, reason: "incomplete_locator" };
  }

  return {
    status: "content_located",
    usableAsEvidence: true,
    sourceId,
    editionId,
    locator: {
      resourceId: ownData(locator, "resourceId"),
      fragment: ownData(locator, "fragment")
    }
  };
}
