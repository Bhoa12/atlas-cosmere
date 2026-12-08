/**
 * Normalize metadata extracted by a trusted EPUB container adapter.
 * This module never opens archives and never accepts or stores publication text.
 */
const ownData = (value, key) => {
  if (value === null || typeof value !== "object") return undefined;
  const descriptor = Object.getOwnPropertyDescriptor(value, key);
  return descriptor && Object.hasOwn(descriptor, "value") ? descriptor.value : undefined;
};

const clean = value => typeof value === "string" && value.trim() ? value.trim() : null;

export function normalizeEpubMetadata(input) {
  const format = ownData(input, "format");
  const sourceId = clean(ownData(input, "sourceId"));
  const packageId = clean(ownData(input, "packageId"));
  const title = clean(ownData(input, "title"));
  const language = clean(ownData(input, "language"));
  const identifiers = ownData(input, "identifiers");
  const nav = ownData(input, "navigation");

  if (format !== "epub-metadata-v1" || !sourceId || !packageId || !title) {
    return { status: "unverified", reason: "metadata-incomplete" };
  }
  if (!Array.isArray(identifiers) || !Array.isArray(nav)) {
    return { status: "unverified", reason: "metadata-shape-invalid" };
  }

  const safeIdentifiers = identifiers.map(item => ({
    scheme: clean(ownData(item, "scheme")),
    value: clean(ownData(item, "value"))
  })).filter(item => item.scheme && item.value);

  const safeNavigation = nav.map(item => ({
    id: clean(ownData(item, "id")),
    label: clean(ownData(item, "label")),
    href: clean(ownData(item, "href")),
    kind: clean(ownData(item, "kind"))
  })).filter(item => item.id && item.label && item.href);

  if (safeNavigation.length !== nav.length || safeIdentifiers.length !== identifiers.length) {
    return { status: "unverified", reason: "metadata-entry-invalid" };
  }

  return {
    status: "metadata-only",
    sourceId,
    packageId,
    title,
    language,
    identifiers: safeIdentifiers,
    navigation: safeNavigation,
    contentIndexed: false,
    evidenceAuthorized: false
  };
}
