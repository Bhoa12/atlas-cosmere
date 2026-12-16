const fail = (code) => ({ ok: false, code });
const isRecord = (v) => v !== null && typeof v === "object" && (Object.getPrototypeOf(v) === Object.prototype || Object.getPrototypeOf(v) === null);
const cleanString = (v, max = 512) => typeof v === "string" && v.length > 0 && v.length <= max && !/[\\u0000-\\u001f]/u.test(v);
const safeHref = (v) => cleanString(v) && !v.startsWith("/") && !v.includes("\\\\") && !v.split("/").some((p) => p === ".." || p === ".");

export function validateEpubStructure(input) {
  if (!isRecord(input)) return fail("INVALID_STRUCTURE");
  const { identifier, language, manifest, spine, navigation } = input;
  if (!cleanString(identifier) || !cleanString(language, 64)) return fail("INVALID_PACKAGE_METADATA");
  if (!Array.isArray(manifest) || manifest.length < 1 || manifest.length > 10000) return fail("INVALID_MANIFEST");
  if (!Array.isArray(spine) || spine.length < 1 || spine.length > 10000) return fail("INVALID_SPINE");
  if (!Array.isArray(navigation) || navigation.length > 20000) return fail("INVALID_NAVIGATION");

  const ids = new Set();
  const hrefs = new Set();
  for (const item of manifest) {
    if (!isRecord(item) || !cleanString(item.id) || !safeHref(item.href) || !cleanString(item.mediaType, 128)) return fail("INVALID_MANIFEST_ITEM");
    if (ids.has(item.id) || hrefs.has(item.href)) return fail("DUPLICATE_MANIFEST_ENTRY");
    ids.add(item.id); hrefs.add(item.href);
  }

  const spineIds = new Set();
  for (const id of spine) {
    if (!cleanString(id) || !ids.has(id) || spineIds.has(id)) return fail("INVALID_SPINE_REFERENCE");
    spineIds.add(id);
  }

  const navIds = new Set();
  for (const entry of navigation) {
    if (!isRecord(entry) || !cleanString(entry.id) || !cleanString(entry.label, 256) || !cleanString(entry.href) || !safeHref(entry.href)) return fail("INVALID_NAVIGATION_ENTRY");
    if (navIds.has(entry.id)) return fail("DUPLICATE_NAVIGATION_ID");
    navIds.add(entry.id);
    const target = entry.href.split("#", 1)[0];
    const manifestItem = manifest.find((x) => x.href === target);
    if (!manifestItem || !spineIds.has(manifestItem.id)) return fail("NAVIGATION_TARGET_NOT_IN_SPINE");
    if (entry.fragment !== undefined && !cleanString(entry.fragment, 256)) return fail("INVALID_NAVIGATION_FRAGMENT");
    if (entry.level !== undefined && (!Number.isInteger(entry.level) || entry.level < 1 || entry.level > 32)) return fail("INVALID_NAVIGATION_LEVEL");
  }

  // Return a metadata-only detached value; never accept or return XHTML/HTML/text payloads.
  return { ok: true, value: Object.freeze({
    identifier, language,
    manifest: Object.freeze(manifest.map(({ id, href, mediaType }) => Object.freeze({ id, href, mediaType }))),
    spine: Object.freeze([...spine]),
    navigation: Object.freeze(navigation.map(({ id, label, href, fragment, level }) => Object.freeze({ id, label, href, ...(fragment === undefined ? {} : { fragment }), ...(level === undefined ? {} : { level }) })))
  }) };
}
