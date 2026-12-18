const MAX_ARCHIVE_BYTES = 100 * 1024 * 1024;
const MAX_ENTRIES = 20_000;
const MAX_XML_BYTES = 8 * 1024 * 1024;

function record(value, keys) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const proto = Object.getPrototypeOf(value);
  if (proto !== Object.prototype && proto !== null) return false;
  const descriptors = Object.getOwnPropertyDescriptors(value);
  return Object.keys(descriptors).every((key) =>
    keys.includes(key) && Object.hasOwn(descriptors[key], "value") &&
    descriptors[key].get === undefined && descriptors[key].set === undefined
  );
}
function fail(code) { return Object.freeze({ valid: false, code }); }
function safePath(path) {
  if (typeof path !== "string" || !path || path.startsWith("/") || path.includes("\\") ||
      path.split("/").some((part) => part === ".." || part === ".")) return false;
  return true;
}
function xmlDocument(text) {
  if (typeof text !== "string" || Buffer.byteLength(text, "utf8") > MAX_XML_BYTES ||
      /<!DOCTYPE|<!ENTITY|<\\?xml-stylesheet/i.test(text)) return null;
  if (!/^\\s*(?:<\\?xml[^?]*\\?>\\s*)?(?:<!--[\\s\\S]*?-->\\s*)*<([A-Za-z_][\\w:.-]*)(?:\\s|>)/.test(text)) return null;
  const tags = [...text.matchAll(/<\\/?([A-Za-z_][\\w:.-]*)(?:\\s[^<>]*?)?\\/?\s*>/g)];
  const stack = [];
  for (const match of tags) {
    const raw = match[0], name = match[1];
    if (raw.startsWith("</")) {
      if (stack.pop() !== name) return null;
    } else if (!raw.endsWith("/>")) stack.push(name);
  }
  return stack.length === 0 ? text : null;
}
function attr(tag, name) {
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = tag.match(new RegExp("(?:^|\\\\s)" + escaped + "\\\\s*=\\\\s*([\"'])(.*?)\\\\1", "i"));
  return match?.[2] ?? null;
}
function localName(name) { return name.split(":").at(-1).toLowerCase(); }
function tags(xml, wanted) {
  return [...xml.matchAll(/<([A-Za-z_][\\w:.-]*)(?:\\s[^<>]*?)?\\/?\s*>/g)]
    .filter((m) => localName(m[1]) === wanted).map((m) => m[0]);
}
function textOf(xml, wanted) {
  const match = xml.match(new RegExp("<(?:[\\w.-]+:)?" + wanted + "(?:\\s[^>]*)?>([\\s\\S]*?)</(?:[\\w.-]+:)?" + wanted + "\\s*>", "i"));
  return match?.[1]?.replace(/<[^>]*>/g, "").trim() ?? null;
}
function decodeXml(value) {
  return value.replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"').replace(/&apos;/g, "'");
}
function joinPath(base, target) {
  const path = target.split("#")[0].split("?")[0];
  const joined = path.startsWith("/") ? path.slice(1) : base + path;
  const parts = [];
  for (const part of joined.split("/")) {
    if (!part || part === ".") continue;
    if (part === "..") { if (!parts.length) return null; parts.pop(); }
    else parts.push(part);
  }
  return parts.join("/");
}
function classify(label, ordinal) {
  const value = (label ?? "").toLowerCase();
  if (/interludio|interlude/.test(value)) return "interlude";
  if (/ap[eé]ndice|appendix/.test(value)) return "appendix";
  if (/pr[oó]logo|preface|cover|copyright/.test(value)) return "front-matter";
  if (/cap[ií]tulo|chapter|parte|part/.test(value) || ordinal !== null) return "chapter";
  return "unnumbered";
}

/**
 * Inspect an EPUB through injected archive and digest ports.
 * archivePort.open(bytes) returns { list(): string[], readText(path): string }.
 * No extracted narrative body text is returned or retained.
 */
export async function inspectEpub(input) {
  if (!record(input, ["bytes", "archivePort", "digestPort", "sourceId", "declaredTitle"])) return fail("INVALID_INPUT");
  const { bytes, archivePort, digestPort, sourceId, declaredTitle } = input;
  if (!(bytes instanceof Uint8Array) || bytes.byteLength < 4 || bytes.byteLength > MAX_ARCHIVE_BYTES ||
      typeof sourceId !== "string" || !/^[a-z0-9][a-z0-9._-]{2,99}$/.test(sourceId) ||
      typeof declaredTitle !== "string" || !declaredTitle.trim() ||
      !record(archivePort, ["open"]) || typeof archivePort.open !== "function" ||
      !record(digestPort, ["sha256"]) || typeof digestPort.sha256 !== "function") return fail("INVALID_INPUT");
  try {
    const archive = await archivePort.open(bytes);
    if (!record(archive, ["list", "readText"]) || typeof archive.list !== "function" ||
        typeof archive.readText !== "function") return fail("INVALID_ARCHIVE_PORT");
    const names = await archive.list();
    if (!Array.isArray(names) || names.length > MAX_ENTRIES || names.some((name) => !safePath(name)) ||
        new Set(names).size !== names.length) return fail("INVALID_ARCHIVE_ENTRIES");
    const container = await archive.readText("META-INF/container.xml");
    if (!xmlDocument(container)) return fail("INVALID_CONTAINER_XML");
    const rootfile = tags(container, "rootfile").map((tag) => attr(tag, "full-path")).find(Boolean);
    if (!safePath(rootfile) || !names.includes(rootfile)) return fail("PACKAGE_NOT_FOUND");
    const opf = await archive.readText(rootfile);
    if (!xmlDocument(opf)) return fail("INVALID_PACKAGE_XML");
    const title = textOf(opf, "title"), identifier = textOf(opf, "identifier");
    const language = textOf(opf, "language");
    if (!title || !identifier) return fail("MISSING_PACKAGE_IDENTITY");
    const manifest = new Map();
    for (const tag of tags(opf, "item")) {
      const id = attr(tag, "id"), href = attr(tag, "href"), properties = (attr(tag, "properties") ?? "").split(/\\s+/);
      if (!id || !href || manifest.has(id)) return fail("INVALID_MANIFEST_ITEM");
      const path = joinPath(rootfile.slice(0, rootfile.lastIndexOf("/") + 1), decodeXml(href));
      if (!path || !names.includes(path)) return fail("MISSING_MANIFEST_RESOURCE");
      manifest.set(id, { path, nav: properties.includes("nav") });
    }
    const spineIds = tags(opf, "itemref").map((tag) => attr(tag, "idref"));
    if (!spineIds.length || spineIds.some((id) => !manifest.has(id))) return fail("INVALID_SPINE");
    const navItem = [...manifest.values()].find((item) => item.nav);
    let navLabels = new Map();
    if (navItem) {
      const nav = await archive.readText(navItem.path);
      if (!xmlDocument(nav)) return fail("INVALID_NAV_XML");
      const anchors = [...nav.matchAll(/<a\\b([^>]*)>([\\s\\S]*?)<\\/a>/gi)];
      for (const match of anchors) {
        const href = attr("<a " + match[1] + ">", "href");
        const label = decodeXml(match[2].replace(/<[^>]*>/g, "").trim());
        if (href && label) {
          const path = joinPath(navItem.path.slice(0, navItem.path.lastIndexOf("/") + 1), decodeXml(href));
          if (path) navLabels.set(path, label.slice(0, 200));
        }
      }
    }
    const units = spineIds.map((id, spinePosition) => {
      const item = manifest.get(id), label = navLabels.get(item.path) ?? null;
      const ordinalMatch = label?.match(/(?:cap[ií]tulo|chapter)\\s+(\\d+)/i);
      const chapterOrdinal = ordinalMatch ? Number(ordinalMatch[1]) : null;
      return Object.freeze({
        unitId: "spine-" + String(spinePosition).padStart(5, "0"),
        kind: classify(label, chapterOrdinal),
        navigationLabel: label,
        chapterOrdinal,
        spinePosition
      });
    });
    const digest = await digestPort.sha256(bytes);
    if (typeof digest !== "string" || !/^[a-f0-9]{64}$/.test(digest)) return fail("INVALID_DIGEST");
    return Object.freeze({
      valid: true,
      sourceId,
      declaredTitle,
      detectedTitle: decodeXml(title),
      editionId: decodeXml(identifier),
      language: language ? decodeXml(language) : null,
      contentDigest: "sha256:" + digest,
      manifestRevision: "sha256:" + digest,
      units: Object.freeze(units),
      warnings: Object.freeze(navItem ? [] : ["NAVIGATION_MISSING"])
    });
  } catch {
    return fail("INSPECTION_FAILED");
  }
}
