import type { HoidConversationProgressScope } from "./conversationHistoryPolicy";
import {
  isHoidTrustedCuratedPathRecommendationScreenPort,
  type HoidTrustedCuratedPathRecommendationScreenPort,
} from "./trustedCuratedPathRecommendationScreenPort";

/**
 * Private, ephemeral binding between a curated-path projection and the exact
 * host capability, progress identity and request generation that produced it.
 * The capability itself is held in a WeakMap and never enters React state.
 */
export type HoidCuratedPathProjectionBinding = Readonly<{
  status: "bound";
  progressScope: HoidConversationProgressScope;
  generation: number;
}>;

const BINDINGS = new WeakSet<object>();
const BINDING_PORTS = new WeakMap<object, HoidTrustedCuratedPathRecommendationScreenPort>();
const SHA256_PATTERN = /^[a-f0-9]{64}$/u;

function exactRecord(value: unknown, keys: readonly string[]): Record<string, unknown> | null {
  try {
    if (value === null || typeof value !== "object" || Array.isArray(value)) return null;
    const prototype = Object.getPrototypeOf(value);
    if (prototype !== Object.prototype && prototype !== null) return null;
    const ownKeys = Reflect.ownKeys(value);
    if (ownKeys.length !== keys.length) return null;
    const result = Object.create(null) as Record<string, unknown>;
    for (const key of ownKeys) {
      if (typeof key !== "string" || !keys.includes(key)) return null;
      const descriptor = Object.getOwnPropertyDescriptor(value, key);
      if (!descriptor ||
          !Object.prototype.hasOwnProperty.call(descriptor, "value") ||
          descriptor.enumerable !== true) return null;
      result[key] = descriptor.value;
    }
    return keys.every(key => Object.prototype.hasOwnProperty.call(result, key))
      ? result
      : null;
  } catch {
    return null;
  }
}

function canonicalProgressScope(value: unknown): HoidConversationProgressScope | null {
  const record = exactRecord(value, ["revision", "fingerprint"]);
  if (!record ||
      typeof record.revision !== "number" ||
      !Number.isSafeInteger(record.revision) ||
      record.revision < 0 ||
      typeof record.fingerprint !== "string" ||
      !SHA256_PATTERN.test(record.fingerprint)) return null;
  return Object.freeze({
    revision: record.revision,
    fingerprint: record.fingerprint,
  });
}

/** Create a binding only for the exact branded host port and current request generation. */
export function createHoidCuratedPathProjectionBinding(
  input: unknown,
): HoidCuratedPathProjectionBinding | null {
  const record = exactRecord(input, ["port", "progressScope", "generation"]);
  if (!record || !isHoidTrustedCuratedPathRecommendationScreenPort(record.port)) return null;
  const progressScope = canonicalProgressScope(record.progressScope);
  if (!progressScope ||
      typeof record.generation !== "number" ||
      !Number.isSafeInteger(record.generation) ||
      record.generation < 1) return null;

  const binding: HoidCuratedPathProjectionBinding = Object.freeze({
    status: "bound",
    progressScope,
    generation: record.generation,
  });
  BINDINGS.add(binding);
  BINDING_PORTS.set(binding, record.port);
  return binding;
}

/**
 * A projection is current only while its exact trusted port, progress revision,
 * fingerprint and request generation are still active.
 */
export function isHoidCuratedPathProjectionBindingCurrent(
  bindingInput: unknown,
  currentPort: unknown,
  currentProgressScope: unknown,
  currentGeneration: unknown,
): bindingInput is HoidCuratedPathProjectionBinding {
  try {
    if (bindingInput === null || typeof bindingInput !== "object" ||
        !BINDINGS.has(bindingInput as object) ||
        !isHoidTrustedCuratedPathRecommendationScreenPort(currentPort) ||
        BINDING_PORTS.get(bindingInput as object) !== currentPort ||
        typeof currentGeneration !== "number" ||
        !Number.isSafeInteger(currentGeneration)) return false;

    const binding = bindingInput as HoidCuratedPathProjectionBinding;
    const progressScope = canonicalProgressScope(currentProgressScope);
    return progressScope !== null &&
      binding.generation === currentGeneration &&
      binding.progressScope.revision === progressScope.revision &&
      binding.progressScope.fingerprint === progressScope.fingerprint;
  } catch {
    return false;
  }
}
