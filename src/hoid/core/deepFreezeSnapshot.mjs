/**
 * Deep-freeze a detached JSON-shaped request snapshot before exposing it to stages.
 * The snapshotter rejects cycles and exotic values; this helper freezes its tree.
 */
export function deepFreezeSnapshot(value) {
  if (value && typeof value === "object" && !Object.isFrozen(value)) {
    for (const key of Object.keys(value)) deepFreezeSnapshot(value[key]);
    Object.freeze(value);
  }
  return value;
}
