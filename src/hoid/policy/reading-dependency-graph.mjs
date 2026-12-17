const GRAPH_KEYS = ["schemaVersion", "graphId", "revision", "nodes", "dependencies"];
const NODE_KEYS = ["id", "workId", "editionId", "manifestRevision", "unitId"];
const EDGE_KEYS = ["from", "to"];
const GRANT_KEYS = ["workId", "editionId", "manifestRevision", "unitId"];

function record(value, keys, label) {
  if (value === null || typeof value !== "object" || Array.isArray(value) ||
      (Object.getPrototypeOf(value) !== Object.prototype && Object.getPrototypeOf(value) !== null)) {
    throw new TypeError(label + " must be a plain record");
  }
  const descriptors = Object.getOwnPropertyDescriptors(value);
  for (const key of Reflect.ownKeys(descriptors)) {
    if (typeof key !== "string" || !keys.includes(key)) throw new TypeError(label + " has an unknown property");
    const descriptor = descriptors[key];
    if (!Object.hasOwn(descriptor, "value") || descriptor.get || descriptor.set) {
      throw new TypeError(label + " must contain data properties only");
    }
  }
  for (const key of keys) {
    if (!Object.hasOwn(descriptors, key)) throw new TypeError(label + " is missing " + key);
  }
  return value;
}

function denseArray(value, label, max = 10000) {
  if (!Array.isArray(value) || value.length > max) throw new TypeError(label + " must be a bounded array");
  const descriptors = Object.getOwnPropertyDescriptors(value);
  for (let i = 0; i < value.length; i++) {
    const d = descriptors[String(i)];
    if (!d || !Object.hasOwn(d, "value") || d.get || d.set) {
      throw new TypeError(label + " must be dense and contain data elements");
    }
  }
  for (const key of Reflect.ownKeys(descriptors)) {
    if (key === "length") continue;
    if (typeof key !== "string" || !/^(0|[1-9]\\d*)$/.test(key) || Number(key) >= value.length) {
      throw new TypeError(label + " has extra properties");
    }
  }
  return value;
}

function identifier(value, label) {
  if (typeof value !== "string" || value.length < 1 || value.length > 200 || value.trim() !== value) {
    throw new TypeError(label + " must be a non-empty bounded string");
  }
  return value;
}

function scopeKey(scope) {
  return JSON.stringify([scope.workId, scope.editionId, scope.manifestRevision, scope.unitId]);
}

export function validateReadingDependencyGraph(input) {
  record(input, GRAPH_KEYS, "graph");
  if (input.schemaVersion !== 1) throw new TypeError("Unsupported graph schemaVersion");
  identifier(input.graphId, "graphId");
  identifier(input.revision, "revision");
  const nodes = denseArray(input.nodes, "nodes");
  const edges = denseArray(input.dependencies, "dependencies");
  if (nodes.length === 0) throw new TypeError("graph must contain nodes");

  const byId = new Map();
  const byScope = new Set();
  for (const raw of nodes) {
    record(raw, NODE_KEYS, "node");
    for (const key of NODE_KEYS) identifier(raw[key], "node." + key);
    if (byId.has(raw.id)) throw new TypeError("duplicate node id");
    const sk = scopeKey(raw);
    if (byScope.has(sk)) throw new TypeError("duplicate reading scope");
    byScope.add(sk);
    byId.set(raw.id, Object.freeze({ ...raw }));
  }

  const adjacency = new Map([...byId.keys()].map(id => [id, []]));
  const edgeKeys = new Set();
  for (const raw of edges) {
    record(raw, EDGE_KEYS, "dependency");
    identifier(raw.from, "dependency.from");
    identifier(raw.to, "dependency.to");
    if (!byId.has(raw.from) || !byId.has(raw.to)) throw new TypeError("dependency references unknown node");
    if (raw.from === raw.to) throw new TypeError("self dependency is forbidden");
    const key = raw.from + "\\u0000" + raw.to;
    if (edgeKeys.has(key)) throw new TypeError("duplicate dependency");
    edgeKeys.add(key);
    adjacency.get(raw.from).push(raw.to);
  }

  const visiting = new Set();
  const visited = new Set();
  function visit(id) {
    if (visiting.has(id)) throw new TypeError("dependency cycle detected");
    if (visited.has(id)) return;
    visiting.add(id);
    for (const next of adjacency.get(id)) visit(next);
    visiting.delete(id);
    visited.add(id);
  }
  for (const id of byId.keys()) visit(id);

  return Object.freeze({
    schemaVersion: 1,
    graphId: input.graphId,
    revision: input.revision,
    nodes: byId,
    adjacency
  });
}

export function authorizeReadingEvidence(graph, evidenceNodeId, grants) {
  if (!graph || !(graph.nodes instanceof Map) || !(graph.adjacency instanceof Map)) {
    throw new TypeError("validated graph required");
  }
  identifier(evidenceNodeId, "evidenceNodeId");
  if (!graph.nodes.has(evidenceNodeId)) return Object.freeze({ allowed: false, reason: "unknown_evidence_node" });
  denseArray(grants, "grants", 1000);
  const grantKeys = new Set();
  for (const raw of grants) {
    record(raw, GRANT_KEYS, "grant");
    for (const key of GRANT_KEYS) identifier(raw[key], "grant." + key);
    const key = scopeKey(raw);
    if (grantKeys.has(key)) throw new TypeError("duplicate reading grant");
    grantKeys.add(key);
  }

  const required = new Set();
  function collect(id) {
    if (required.has(id)) return;
    required.add(id);
    for (const dependency of graph.adjacency.get(id)) collect(dependency);
  }
  collect(evidenceNodeId);

  for (const id of required) {
    const node = graph.nodes.get(id);
    if (!grantKeys.has(scopeKey(node))) {
      return Object.freeze({ allowed: false, reason: id === evidenceNodeId ? "evidence_not_authorized" : "dependency_not_authorized", blockedNodeId: id });
    }
  }
  return Object.freeze({ allowed: true, reason: "all_dependencies_authorized", graphId: graph.graphId, graphRevision: graph.revision });
}
