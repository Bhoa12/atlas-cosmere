import { runAtomicHoidAnswer } from "./atomic-answer-pipeline.mjs";

const PORT_NAMES = Object.freeze([
  "authenticateSession",
  "getAuthenticatedProgress",
  "retrieveCandidates",
  "generateDraft",
  "validateDraft",
  "publishIfProgressUnchanged",
]);
const deny = (code) => Object.freeze({ status: "abstained", code });

function ownDataRecord(value, required, allowed = required) {
  try {
    if (!value || typeof value !== "object" || Array.isArray(value)) return null;
    const proto = Object.getPrototypeOf(value);
    if (proto !== Object.prototype && proto !== null) return null;
    const keys = Reflect.ownKeys(value);
    if (keys.some(k => typeof k !== "string" || !allowed.includes(k)) ||
        required.some(k => !keys.includes(k))) return null;
    const copy = Object.create(null);
    for (const key of keys) {
      const descriptor = Object.getOwnPropertyDescriptor(value, key);
      if (!descriptor || !("value" in descriptor) || !descriptor.enumerable) return null;
      copy[key] = descriptor.value;
    }
    return copy;
  } catch {
    return null;
  }
}

/**
 * Compose the answer use case with trusted server-side ports.
 * The returned request handler never accepts ports from a caller or model.
 */
export function createHoidAnswerService(trustedPorts) {
  const ports = ownDataRecord(trustedPorts, PORT_NAMES);
  if (!ports || PORT_NAMES.some(name => typeof ports[name] !== "function")) {
    return async () => deny("MISSING_RUNTIME_PORT");
  }
  const capturedPorts = Object.freeze(Object.fromEntries(
    PORT_NAMES.map(name => [name, ports[name]])
  ));

  return async function runHoidAnswerRequest(args) {
    const request = ownDataRecord(args, ["sessionHandle", "question"]);
    if (!request || typeof request.sessionHandle !== "string" ||
        request.sessionHandle.length === 0 || request.sessionHandle.length > 4096 ||
        typeof request.question !== "string" || request.question.trim().length === 0 ||
        request.question.length > 12000) return deny("INVALID_REQUEST");
    return runAtomicHoidAnswer({
      sessionHandle: request.sessionHandle,
      question: request.question,
      ports: capturedPorts,
    });
  };
}
