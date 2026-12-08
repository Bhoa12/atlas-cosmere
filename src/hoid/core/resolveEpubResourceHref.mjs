const fail = reason => ({ status: "unverified", reason });

function decodeSegment(segment) {
  try {
    return decodeURIComponent(segment);
  } catch {
    return null;
  }
}

function normalizeArchivePath(path, baseDirectory = []) {
  if (typeof path !== "string" || !path || path.startsWith("/") || path.startsWith("//")) return null;
  if (/[\\\\\u0000-\u001f\u007f]/.test(path)) return null;

  const stack = [...baseDirectory];
  for (const raw of path.split("/")) {
    if (!raw || raw === ".") continue;
    const segment = decodeSegment(raw);
    if (segment === null || segment.includes("/") || segment.includes("\\\\") ||
        /[\u0000-\u001f\u007f]/.test(segment)) return null;
    if (segment === ".") continue;
    if (segment === "..") {
      if (stack.length === 0) return null;
      stack.pop();
    } else {
      stack.push(segment);
    }
  }
  return stack.length ? stack.join("/") : null;
}

/**
 * Resolve an EPUB href against the archive-relative directory of its referring resource.
 * This validates a locator only; it does not read archive bytes or verify manifest membership.
 */
export function resolveEpubResourceHref(baseResource, href) {
  if (typeof baseResource !== "string" || typeof href !== "string" ||
      !baseResource.trim() || !href.trim()) return fail("href-invalid");

  if (/[\\\\\u0000-\u001f\u007f]/.test(baseResource) ||
      /[\\\\\u0000-\u001f\u007f]/.test(href) ||
      href.startsWith("/") || href.startsWith("//") ||
      /^[a-z][a-z0-9+.-]*:/i.test(href)) return fail("href-unsafe");

  const hashAt = href.indexOf("#");
  const fragment = hashAt >= 0 ? href.slice(hashAt + 1) : null;
  const beforeFragment = hashAt >= 0 ? href.slice(0, hashAt) : href;
  const queryAt = beforeFragment.indexOf("?");
  const pathPart = queryAt >= 0 ? beforeFragment.slice(0, queryAt) : beforeFragment;
  if (!pathPart) return fail("href-empty-path");

  const base = normalizeArchivePath(baseResource);
  if (!base) return fail("base-resource-invalid");
  const directory = base.split("/").slice(0, -1);
  const path = normalizeArchivePath(pathPart, directory);
  if (!path) return fail("href-outside-archive");

  let safeFragment = null;
  if (fragment !== null) {
    safeFragment = decodeSegment(fragment);
    if (safeFragment === null || /[\u0000-\u001f\u007f]/.test(safeFragment)) {
      return fail("fragment-invalid");
    }
  }

  return { status: "locator-only", path, fragment: safeFragment, contentRead: false, evidenceAuthorized: false };
}
