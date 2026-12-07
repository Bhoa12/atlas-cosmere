/**
 * Canonical, provider-neutral invocation snapshot.
 * Accepts JSON-shaped data only; rejects cycles, accessors, exotic prototypes,
 * undefined, non-finite numbers and sparse arrays. Returns a detached deep-frozen copy.
 */
const isPlainObject = (value) => {
  if (value === null || typeof value !== "object") return false;
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
};

function cloneCanonical(value, seen = new WeakSet()) {
  if (value === null || typeof value === "string" || typeof value === "boolean") return value;
  if (typeof value === "number") {
    if (!Number.isFinite(value)) throw new TypeError("non_finite_number");
    return value;
  }
  if (typeof value !== "object") throw new TypeError("unsupported_value");
  if (seen.has(value)) throw new TypeError("cyclic_value");
  seen.add(value);

  let copy;
  if (Array.isArray(value)) {
    if (Object.keys(value).length !== value.length) throw new TypeError("sparse_or_extended_array");
    copy = value.map((item) => cloneCanonical(item, seen));
  } else {
    if (!isPlainObject(value)) throw new TypeError("non_plain_object");
    copy = Object.create(null);
    for (const key of Reflect.ownKeys(value)) {
      if (typeof key !== "string") throw new TypeError("symbol_key");
      const descriptor = Object.getOwnPropertyDescriptor(value, key);
      if (!descriptor || !("value" in descriptor)) throw new TypeError("accessor_property");
      copy[key] = cloneCanonical(descriptor.value, seen);
    }
  }
  seen.delete(value);
  return Object.freeze(copy);
}

/** Deep-copy and freeze one JSON-shaped value for use at async boundaries. */
export function snapshotCanonicalData(value) {
  return cloneCanonical(value);
}

export function createInvocationSnapshot({ request, progress }) {
  if (!isPlainObject(request) || !isPlainObject(progress)) {
    throw new TypeError("request_and_progress_must_be_plain_objects");
  }
  if (typeof request.requestId !== "string" || request.requestId.trim() === "") {
    throw new TypeError("invalid_request_id");
  }
  if (typeof progress.revision !== "string" || progress.revision.trim() === "") {
    throw new TypeError("invalid_progress_revision");
  }
  return Object.freeze({
    request: cloneCanonical(request),
    progress: cloneCanonical(progress),
    requestId: request.requestId,
    progressRevision: progress.revision
  });
}
