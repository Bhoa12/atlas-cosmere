import { createHash } from "node:crypto";

const fail = (code) => ({ ok: false, code });
const hash = (value) => createHash("sha256").update(value).digest("hex");

function plainObject(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

/**
 * Builds a metadata-only reading manifest from a normalized EPUB package.
 * ZIP/XML decoding is deliberately an adapter concern; this core never stores
 * XHTML body text or copies copyrighted passages.
 */
export function buildEpubReadingManifest(input) {
  if (!plainObject(input)) return fail("INVALID_INPUT");
  const { workId, editionId, packageDocument } = input;
  if (typeof workId !== "string" || !workId.trim() ||
      typeof editionId !== "string" || !editionId.trim()) return fail("IDENTITY_REQUIRED");
  if (!plainObject(packageDocument)) return fail("INVALID_PACKAGE");

  const { metadata, manifest, spine, navigation } = packageDocument;
  if (!plainObject(metadata) || !Array.isArray(manifest) ||
      !Array.isArray(spine) || !Array.isArray(navigation)) return fail("PACKAGE_SHAPE_INVALID");
  if (!metadata.title || !metadata.language || !metadata.identifier) return fail("METADATA_INCOMPLETE");
  if (!manifest.length || !spine.length) return fail("READING_ORDER_MISSING");

  const byId = new Map();
  for (const item of manifest) {
    if (!plainObject(item) || typeof item.id !== "string" ||
        typeof item.href !== "string" || !item.id || !item.href ||
        byId.has(item.id)) return fail("MANIFEST_ITEM_INVALID");
    if (item.href.startsWith("/") || item.href.includes("..") || /^[a-z]+:/i.test(item.href))
      return fail("UNSAFE_MANIFEST_HREF");
    byId.set(item.id, item);
  }

  const spineItems = [];
  const seen = new Set();
  for (let index = 0; index < spine.length; index++) {
    const ref = spine[index];
    if (typeof ref !== "string" || !byId.has(ref) || seen.has(ref))
      return fail("SPINE_REFERENCE_INVALID");
    seen.add(ref);
    const item = byId.get(ref);
    if (item.mediaType && item.mediaType !== "application/xhtml+xml" &&
        item.mediaType !== "text/html") continue;
    spineItems.push({ id: ref, href: item.href, order: spineItems.length });
  }
  if (!spineItems.length) return fail("NO_READABLE_SPINE_ITEMS");

  const spineIndex = new Map(spineItems.map((item, index) => [item.href, index]));
  const units = [];
  const navIds = new Set();
  for (const entry of navigation) {
    if (!plainObject(entry) || typeof entry.label !== "string" ||
        typeof entry.href !== "string" || !entry.label.trim() ||
        navIds.has(entry.href)) return fail("NAVIGATION_ENTRY_INVALID");
    navIds.add(entry.href);
    const cleanHref = entry.href.split("#")[0];
    const index = spineIndex.get(cleanHref);
    if (index === undefined) return fail("NAVIGATION_TARGET_NOT_IN_SPINE");
    const kind = entry.kind ?? "section";
    if (!["chapter", "part", "frontmatter", "section"].includes(kind))
      return fail("NAVIGATION_KIND_INVALID");
    const locator = hash([workId, editionId, cleanHref, entry.href, kind].join("|")).slice(0, 24);
    units.push({ id: locator, label: entry.label.trim(), kind, spineIndex: index, href: cleanHref });
  }
  if (!units.length) return fail("NAVIGATION_EMPTY");

  const revisionInput = JSON.stringify({
    workId, editionId, metadata: {
      title: metadata.title, language: metadata.language, identifier: metadata.identifier
    }, spine: spineItems, units
  });
  return {
    ok: true,
    manifest: {
      schemaVersion: 1,
      workId,
      editionId,
      sourceFormat: "epub",
      title: metadata.title,
      language: metadata.language,
      sourceIdentifier: metadata.identifier,
      spine: spineItems,
      readingUnits: units,
      revision: hash(revisionInput),
      storedFullText: false
    }
  };
}
