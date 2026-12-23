const fail = code => ({ ok: false, code });

function hasControl(value) {
  return /[\u0000-\u001f\u007f]/.test(value);
}

function decodeSegment(segment) {
  try {
    const value = decodeURIComponent(segment);
    if (!value || value === "." || value === ".." ||
        value.includes("/") || value.includes("\\") ||
        hasControl(value) || value.includes(":")) return null;
    return value;
  } catch { return null; }
}

function decodePath(path) {
  if (typeof path !== "string" || !path || path.startsWith("/") ||
      path.includes("\\") || hasControl(path) || path.includes("?") ||
      /^[a-z][a-z0-9+.-]*:/i.test(path)) return null;
  const raw = path.split("/");
  if (raw.some(part => !part)) return null;
  const parts = raw.map(decodeSegment);
  return parts.some(part => part === null) ? null : parts;
}

/**
 * Resolve an EPUB URI reference against the directory containing its OPF.
 * Returns a decoded archive path and optional decoded fragment only; never
 * accesses archive content. Query strings, schemes and traversal are denied.
 */
export function resolveEpubReference(opfPath, href) {
  const base = decodePath(opfPath);
  if (!base) return fail("OPF_PATH_INVALID");
  if (typeof href !== "string" || !href || hasControl(href) ||
      href.includes("\\") || href.includes("?")) return fail("REFERENCE_INVALID");

  const hashAt = href.indexOf("#");
  if (hashAt !== -1 && href.indexOf("#", hashAt + 1) !== -1) return fail("FRAGMENT_INVALID");
  const rawPath = hashAt === -1 ? href : href.slice(0, hashAt);
  const rawFragment = hashAt === -1 ? null : href.slice(hashAt + 1);
  if (rawFragment === "") return fail("FRAGMENT_INVALID");

  const target = rawPath === "" ? [] : decodePath(rawPath);
  if (target === null || (rawPath && /^[a-z][a-z0-9+.-]*:/i.test(rawPath)))
    return fail("REFERENCE_PATH_UNSAFE");

  const resolved = rawPath === "" ? base : base.slice(0, -1).concat(target);
  const fragment = rawFragment === null ? null : (() => {
    try {
      const decoded = decodeURIComponent(rawFragment);
      return decoded && !hasControl(decoded) ? decoded : null;
    } catch { return null; }
  })();
  if (rawFragment !== null && fragment === null) return fail("FRAGMENT_INVALID");
  return { ok: true, path: resolved.join("/"), fragment };
}
