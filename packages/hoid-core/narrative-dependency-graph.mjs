const WORK_ID = /^[a-z0-9][a-z0-9._-]{1,95}$/;
const EDGE_ID = /^[a-z0-9][a-z0-9._-]{1,127}$/;
const trustedIndexes = new WeakSet();

function isRecord(value) {
  if (value === null || typeof value !== "object" || Array.isArray(value)) return false;
  try {
    const proto = Object.getPrototypeOf(value);
    if (proto !== Object.prototype && proto !== null) return false;
    for (const key of Reflect.ownKeys(value)) {
      if (typeof key !== "string") return false;
      const d = Object.getOwnPropertyDescriptor(value, key);
      if (!d || !("value" in d) || !d.enumerable || !d.configurable) return false;
    }
    return true;
  } catch { return false; }
}
function exactKeys(value, expected) {
  if (!isRecord(value)) return false;
  const keys = Reflect.ownKeys(value);
  return keys.length === expected.length && expected.every(key => keys.includes(key));
}
function validGate(gate) {
  return exactKeys(gate, ["workId", "editionId", "throughUnit"]) &&
    typeof gate.workId === "string" && WORK_ID.test(gate.workId) &&
    typeof gate.editionId === "string" && WORK_ID.test(gate.editionId) &&
    Number.isSafeInteger(gate.throughUnit) && gate.throughUnit >= 1;
}
function validEdge(edge) {
  return exactKeys(edge, ["edgeId", "fromWorkId", "toWorkId", "relation", "gates", "evidenceIds", "status"]) &&
    typeof edge.edgeId === "string" && EDGE_ID.test(edge.edgeId) &&
    typeof edge.fromWorkId === "string" && WORK_ID.test(edge.fromWorkId) &&
    typeof edge.toWorkId === "string" && WORK_ID.test(edge.toWorkId) &&
    edge.fromWorkId !== edge.toWorkId &&
    ["character", "world", "magic", "historical", "thematic", "authorial"].includes(edge.relation) &&
    Array.isArray(edge.gates) && edge.gates.length >= 2 && edge.gates.every(validGate) &&
    edge.gates.some(g => g.workId === edge.fromWorkId) &&
    edge.gates.some(g => g.workId === edge.toWorkId) &&
    Array.isArray(edge.evidenceIds) && edge.evidenceIds.length > 0 &&
    edge.evidenceIds.every(id => typeof id === "string" && EDGE_ID.test(id)) &&
    ["draft", "verified", "quarantined"].includes(edge.status);
}

/** True only for an index minted by this module in the current process. */
export function isTrustedNarrativeDependencyIndex(index) {
  return index !== null && typeof index === "object" && trustedIndexes.has(index);
}

/** Immutable provider-neutral index; contains no narrative passages. */
export function createNarrativeDependencyIndex({ knownEditions, edges }) {
  if (!Array.isArray(knownEditions) || !Array.isArray(edges)) throw new TypeError("knownEditions and edges must be arrays");
  const editions = new Set();
  for (const item of knownEditions) {
    if (!exactKeys(item, ["workId", "editionId"]) || typeof item.workId !== "string" ||
        !WORK_ID.test(item.workId) || typeof item.editionId !== "string" || !WORK_ID.test(item.editionId)) {
      throw new TypeError("invalid known edition");
    }
    const key = item.workId + "::" + item.editionId;
    if (editions.has(key)) throw new TypeError("duplicate known edition");
    editions.add(key);
  }
  const ids = new Set();
  const normalized = edges.map(edge => {
    if (!validEdge(edge)) throw new TypeError("invalid narrative edge");
    if (ids.has(edge.edgeId)) throw new TypeError("duplicate edgeId");
    ids.add(edge.edgeId);
    for (const gate of edge.gates) {
      if (!editions.has(gate.workId + "::" + gate.editionId)) throw new TypeError("gate edition is not in catalog");
    }
    return Object.freeze({ ...edge,
      gates: Object.freeze(edge.gates.map(g => Object.freeze({ ...g }))),
      evidenceIds: Object.freeze([...edge.evidenceIds])
    });
  });
  const index = Object.freeze({ edges: Object.freeze(normalized) });
  trustedIndexes.add(index);
  return index;
}

/**
 * Every gate is conjunctive. currentRevisions must come from the authoritative
 * progress repository in the same request; mismatches deny disclosure.
 */
export function evaluateNarrativeDisclosure(index, edgeId, progressByEdition, currentRevisions) {
  if (!isTrustedNarrativeDependencyIndex(index) || typeof edgeId !== "string" ||
      !(progressByEdition instanceof Map) || !(currentRevisions instanceof Map)) {
    return Object.freeze({ allowed: false, reason: "invalid_input" });
  }
  const edge = index.edges.find(item => item.edgeId === edgeId);
  if (!edge) return Object.freeze({ allowed: false, reason: "unknown_edge" });
  if (edge.status !== "verified") return Object.freeze({ allowed: false, reason: "edge_not_verified" });
  const safeMapGet = (map, key) => {
    try { return Map.prototype.get.call(map, key); }
    catch { return undefined; }
  };
  for (const gate of edge.gates) {
    const key = gate.workId + "::" + gate.editionId;
    // Use the built-in Map operation, not an overridable instance method.
    // Proxies and incompatible Map-like objects fail closed.
    const progress = safeMapGet(progressByEdition, key);
    const currentRevision = safeMapGet(currentRevisions, key);
    if (!exactKeys(progress, ["completedThrough", "revision"]) ||
        !Number.isSafeInteger(progress.completedThrough) || progress.completedThrough < 0 ||
        !Number.isSafeInteger(progress.revision) || progress.revision < 1 ||
        !Number.isSafeInteger(currentRevision) || currentRevision < 1) {
      return Object.freeze({ allowed: false, reason: "progress_unavailable" });
    }
    if (progress.revision !== currentRevision) return Object.freeze({ allowed: false, reason: "stale_progress_revision" });
    if (progress.completedThrough < gate.throughUnit) {
      return Object.freeze({ allowed: false, reason: "reading_boundary_not_reached" });
    }
  }
  return Object.freeze({ allowed: true, reason: "all_gates_satisfied", evidenceIds: edge.evidenceIds });
}
