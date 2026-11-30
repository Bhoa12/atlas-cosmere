import {
  isHoidNarrativeKnowledgeGraphProjection,
  type HoidNarrativeKnowledgeGraphProjection,
  type HoidNarrativeKnowledgeGraphProviderView,
} from "./narrativeKnowledgeGraph";
import { HoidUnitProgressCoordinator } from "./unitProgressCoordinator";
import { validateHoidUnitProgressSnapshot } from "./unitProgressLedger";
import { isHoidKnowledgeKind } from "./knowledgeKinds";
import { sha256Hex } from "./sha256";

type DataRecord = Record<string, unknown>;
type NodeKind = "evidence" | "claim";
type Relation = "supports-claim" | "references-entity";

type ValidatedNode = Readonly<{
  id: string;
  kind: NodeKind;
  referencedAsEntity: boolean;
}>;

type ValidatedEdge = Readonly<{
  id: string;
  from: string;
  to: string;
  relation: Relation;
}>;

type ValidatedGraph = Readonly<{
  nodes: ReadonlyMap<string, ValidatedNode>;
  outgoing: ReadonlyMap<string, readonly ValidatedEdge[]>;
}>;

type CanonicalQuery = Readonly<{
  fromEvidenceAlias: string;
  toEvidenceAlias: string;
  maxDepth: number;
  maxPaths: number;
}>;

export type HoidNarrativeGraphQueryPath = Readonly<{
  nodeAliases: readonly string[];
  claimAliases: readonly string[];
}>;

export type HoidNarrativeGraphQueryResult =
  | Readonly<{
      status: "ready";
      progressRevision: number;
      progressFingerprint: string;
      projectionFingerprint: string;
      paths: readonly HoidNarrativeGraphQueryPath[];
      truncated: boolean;
      productionWritePerformed: false;
    }>
  | Readonly<{
      status: "no-path";
      progressRevision: number;
      progressFingerprint: string;
      projectionFingerprint: string;
      productionWritePerformed: false;
    }>
  | Readonly<{
      status: "withheld";
      reason: "stale-projection" | "progress-changed";
      productionWritePerformed: false;
    }>
  | Readonly<{
      status: "blocked";
      reason:
        | "invalid-input"
        | "progress-unavailable"
        | "invalid-progress"
        | "invalid-query"
        | "invalid-graph"
        | "query-budget-exceeded"
        | "projection-alias-mismatch"
        | "internal-error";
      productionWritePerformed: false;
    }>;

export type HoidNarrativeGraphProviderViewValidation =
  | Readonly<{ status: "valid" }>
  | Readonly<{ status: "invalid" }>;

const INPUT_KEYS = ["projection", "coordinator", "query"] as const;
const QUERY_KEYS = ["fromEvidenceAlias", "toEvidenceAlias", "maxDepth", "maxPaths"] as const;
const ROOT_KEYS = ["schemaVersion", "kind", "nodes", "edges"] as const;
const EVIDENCE_KEYS = [
  "id", "kind", "evidenceKind", "aliases", "summary", "referencedAsEntity",
] as const;
const CLAIM_KEYS = ["id", "kind", "text", "intent", "assertionKind"] as const;
const CLAIM_REQUIRED_KEYS = ["id", "kind", "text", "intent"] as const;
const EDGE_KEYS = ["id", "from", "to", "relation"] as const;

const MAX_NODES = 8_192;
const MAX_EDGES = 16_384;
const MAX_ALIASES_PER_EVIDENCE = 64;
const MAX_QUERY_EXPANSIONS = 4_096;
const MAX_DEPTH = 4;
const DEFAULT_DEPTH = 3;
const MAX_PATHS = 5;
const DEFAULT_PATHS = 3;

const EVIDENCE_ALIAS_PATTERN = /^e(?:0|[1-9][0-9]{0,4})$/u;
const CLAIM_ALIAS_PATTERN = /^c(?:0|[1-9][0-9]{0,4})$/u;
const EDGE_ID_PATTERN = /^r(?:0|[1-9][0-9]{0,5})$/u;
const SHA256_PATTERN = /^[a-f0-9]{64}$/u;

function exactRecord(
  value: unknown,
  allowedKeys: readonly string[],
  requiredKeys: readonly string[] = allowedKeys,
): DataRecord | null {
  try {
    if (value === null || typeof value !== "object" || Array.isArray(value)) return null;
    const prototype = Object.getPrototypeOf(value);
    if (prototype !== Object.prototype && prototype !== null) return null;

    const keys = Reflect.ownKeys(value);
    if (keys.some(key => typeof key !== "string" || !allowedKeys.includes(key))) return null;

    const result = Object.create(null) as DataRecord;
    for (const key of keys) {
      if (typeof key !== "string") return null;
      const descriptor = Object.getOwnPropertyDescriptor(value, key);
      if (
        !descriptor ||
        !Object.prototype.hasOwnProperty.call(descriptor, "value") ||
        descriptor.enumerable !== true
      ) return null;
      result[key] = descriptor.value;
    }
    if (requiredKeys.some(key => !Object.prototype.hasOwnProperty.call(result, key))) return null;
    return result;
  } catch {
    return null;
  }
}

function denseArray(value: unknown, maximum: number, minimum = 0): readonly unknown[] | null {
  try {
    if (
      !Array.isArray(value) ||
      value.length < minimum ||
      value.length > maximum ||
      Object.getPrototypeOf(value) !== Array.prototype
    ) return null;

    const keys = Reflect.ownKeys(value);
    if (keys.length !== value.length + 1 || !keys.includes("length")) return null;

    const result: unknown[] = [];
    for (let index = 0; index < value.length; index += 1) {
      const descriptor = Object.getOwnPropertyDescriptor(value, String(index));
      if (
        !descriptor ||
        !Object.prototype.hasOwnProperty.call(descriptor, "value") ||
        descriptor.enumerable !== true
      ) return null;
      result.push(descriptor.value);
    }
    for (const key of keys) {
      if (key === "length") continue;
      if (
        typeof key !== "string" ||
        !/^(0|[1-9][0-9]*)$/u.test(key) ||
        Number(key) >= value.length
      ) return null;
    }
    return Object.freeze(result);
  } catch {
    return null;
  }
}

function validText(value: unknown, maximum: number): value is string {
  return typeof value === "string" && value.trim().length > 0 && value.length <= maximum;
}

function canonicalQuery(value: unknown): CanonicalQuery | null {
  const record = exactRecord(value, QUERY_KEYS, ["fromEvidenceAlias", "toEvidenceAlias"]);
  if (!record) return null;

  const from = record.fromEvidenceAlias;
  const to = record.toEvidenceAlias;
  const maxDepth = record.maxDepth === undefined ? DEFAULT_DEPTH : record.maxDepth;
  const maxPaths = record.maxPaths === undefined ? DEFAULT_PATHS : record.maxPaths;

  if (
    typeof from !== "string" ||
    !EVIDENCE_ALIAS_PATTERN.test(from) ||
    typeof to !== "string" ||
    !EVIDENCE_ALIAS_PATTERN.test(to) ||
    from === to ||
    typeof maxDepth !== "number" ||
    !Number.isSafeInteger(maxDepth) ||
    maxDepth < 1 ||
    maxDepth > MAX_DEPTH ||
    typeof maxPaths !== "number" ||
    !Number.isSafeInteger(maxPaths) ||
    maxPaths < 1 ||
    maxPaths > MAX_PATHS
  ) return null;

  return Object.freeze({
    fromEvidenceAlias: from,
    toEvidenceAlias: to,
    maxDepth,
    maxPaths,
  });
}

function validateProviderView(value: unknown): ValidatedGraph | null {
  const root = exactRecord(value, ROOT_KEYS);
  if (
    !root ||
    root.schemaVersion !== 1 ||
    root.kind !== "hoid-narrative-knowledge-graph-view"
  ) return null;

  const rawNodes = denseArray(root.nodes, MAX_NODES);
  const rawEdges = denseArray(root.edges, MAX_EDGES);
  if (!rawNodes || !rawEdges) return null;

  const nodes = new Map<string, ValidatedNode>();
  for (const rawNode of rawNodes) {
    const common = exactRecord(
      rawNode,
      ["id", "kind", "evidenceKind", "aliases", "summary", "referencedAsEntity", "text", "intent", "assertionKind"],
      ["id", "kind"],
    );
    if (!common || typeof common.id !== "string") return null;

    if (common.kind === "evidence") {
      const evidence = exactRecord(rawNode, EVIDENCE_KEYS);
      if (
        !evidence ||
        typeof evidence.id !== "string" ||
        !EVIDENCE_ALIAS_PATTERN.test(evidence.id) ||
        !isHoidKnowledgeKind(evidence.evidenceKind) ||
        !validText(evidence.summary, 16_000) ||
        typeof evidence.referencedAsEntity !== "boolean"
      ) return null;

      const aliases = denseArray(evidence.aliases, MAX_ALIASES_PER_EVIDENCE);
      if (!aliases) return null;
      const seenAliases = new Set<string>();
      for (const alias of aliases) {
        if (typeof alias !== "string" || alias.length < 1 || alias.length > 128 || seenAliases.has(alias)) {
          return null;
        }
        seenAliases.add(alias);
      }
      if (nodes.has(evidence.id)) return null;
      nodes.set(evidence.id, Object.freeze({
        id: evidence.id,
        kind: "evidence",
        referencedAsEntity: evidence.referencedAsEntity,
      }));
      continue;
    }

    if (common.kind === "claim") {
      const claim = exactRecord(rawNode, CLAIM_KEYS, CLAIM_REQUIRED_KEYS);
      if (
        !claim ||
        typeof claim.id !== "string" ||
        !CLAIM_ALIAS_PATTERN.test(claim.id) ||
        !validText(claim.text, 16_000) ||
        (claim.intent !== "explain" && claim.intent !== "recommend" && claim.intent !== "context") ||
        (claim.assertionKind !== undefined &&
          (typeof claim.assertionKind !== "string" || claim.assertionKind.length < 1 || claim.assertionKind.length > 64))
      ) return null;
      if (nodes.has(claim.id)) return null;
      nodes.set(claim.id, Object.freeze({
        id: claim.id,
        kind: "claim",
        referencedAsEntity: false,
      }));
      continue;
    }
    return null;
  }

  const outgoing = new Map<string, ValidatedEdge[]>();
  const edgeIds = new Set<string>();
  const edgeKeys = new Set<string>();

  for (const rawEdge of rawEdges) {
    const edge = exactRecord(rawEdge, EDGE_KEYS);
    if (
      !edge ||
      typeof edge.id !== "string" ||
      !EDGE_ID_PATTERN.test(edge.id) ||
      typeof edge.from !== "string" ||
      typeof edge.to !== "string" ||
      typeof edge.relation !== "string" ||
      (edge.relation !== "supports-claim" && edge.relation !== "references-entity") ||
      edge.from === edge.to ||
      edgeIds.has(edge.id)
    ) return null;

    const from = nodes.get(edge.from);
    const to = nodes.get(edge.to);
    if (!from || !to) return null;

    const directionIsValid =
      (edge.relation === "supports-claim" && from.kind === "evidence" && to.kind === "claim") ||
      (edge.relation === "references-entity" && from.kind === "claim" && to.kind === "evidence");
    if (!directionIsValid) return null;

    const edgeKey = edge.from + "\u0000" + edge.to + "\u0000" + edge.relation;
    if (edgeKeys.has(edgeKey)) return null;
    edgeIds.add(edge.id);
    edgeKeys.add(edgeKey);

    const normalized: ValidatedEdge = Object.freeze({
      id: edge.id,
      from: edge.from,
      to: edge.to,
      relation: edge.relation,
    });
    const list = outgoing.get(edge.from) ?? [];
    list.push(normalized);
    outgoing.set(edge.from, list);
  }

  const frozenOutgoing = new Map<string, readonly ValidatedEdge[]>();
  for (const [nodeId, edges] of outgoing) {
    edges.sort((left, right) =>
      left.to < right.to ? -1 : left.to > right.to ? 1 :
      left.id < right.id ? -1 : left.id > right.id ? 1 : 0,
    );
    frozenOutgoing.set(nodeId, Object.freeze(edges.slice()));
  }

  return Object.freeze({ nodes, outgoing: frozenOutgoing });
}

/**
 * Structural contract check for adapters and tests. This does not authorize
 * progress or make a provider view suitable for user-facing answers.
 */
export function validateHoidNarrativeKnowledgeGraphProviderView(
  value: unknown,
): HoidNarrativeGraphProviderViewValidation {
  return validateProviderView(value)
    ? Object.freeze({ status: "valid" })
    : Object.freeze({ status: "invalid" });
}

type SearchResult =
  | Readonly<{ status: "ready"; paths: readonly HoidNarrativeGraphQueryPath[]; truncated: boolean }>
  | Readonly<{ status: "no-path" }>
  | Readonly<{ status: "invalid-query" | "invalid-graph" | "query-budget-exceeded" }>;

function searchProviderView(view: unknown, rawQuery: unknown): SearchResult {
  const query = canonicalQuery(rawQuery);
  if (!query) return Object.freeze({ status: "invalid-query" });

  const graph = validateProviderView(view);
  if (!graph) return Object.freeze({ status: "invalid-graph" });

  const from = graph.nodes.get(query.fromEvidenceAlias);
  const to = graph.nodes.get(query.toEvidenceAlias);
  if (
    !from ||
    !to ||
    from.kind !== "evidence" ||
    to.kind !== "evidence" ||
    !from.referencedAsEntity ||
    !to.referencedAsEntity
  ) return Object.freeze({ status: "invalid-query" });

  const paths: HoidNarrativeGraphQueryPath[] = [];
  const visited = new Set<string>([query.fromEvidenceAlias]);
  let expansions = 0;
  let truncated = false;
  let budgetExceeded = false;
  let stopped = false;

  const walk = (
    currentId: string,
    nodeAliases: readonly string[],
    claimAliases: readonly string[],
  ): void => {
    if (stopped) return;
    if (currentId === query.toEvidenceAlias && claimAliases.length > 0) {
      if (paths.length >= query.maxPaths) {
        truncated = true;
        stopped = true;
        return;
      }
      paths.push(Object.freeze({
        nodeAliases: Object.freeze(nodeAliases.slice()),
        claimAliases: Object.freeze(claimAliases.slice()),
      }));
      return;
    }

    if (claimAliases.length >= query.maxDepth) return;
    const current = graph.nodes.get(currentId);
    if (!current) return;
    const expectedRelation: Relation = current.kind === "evidence"
      ? "supports-claim"
      : "references-entity";

    for (const edge of graph.outgoing.get(currentId) ?? []) {
      if (stopped) return;
      if (expansions >= MAX_QUERY_EXPANSIONS) {
        budgetExceeded = true;
        stopped = true;
        return;
      }
      expansions += 1;
      if (edge.relation !== expectedRelation || visited.has(edge.to)) continue;

      const next = graph.nodes.get(edge.to);
      if (!next) continue;
      const expectedKind: NodeKind = current.kind === "evidence" ? "claim" : "evidence";
      if (next.kind !== expectedKind) continue;

      visited.add(edge.to);
      const nextNodes = [...nodeAliases, edge.to];
      const nextClaims = current.kind === "evidence"
        ? [...claimAliases, edge.to]
        : claimAliases;
      walk(edge.to, nextNodes, nextClaims);
      visited.delete(edge.to);
    }
  };

  walk(query.fromEvidenceAlias, [query.fromEvidenceAlias], []);

  if (budgetExceeded) return Object.freeze({ status: "query-budget-exceeded" });
  if (paths.length === 0) return Object.freeze({ status: "no-path" });
  return Object.freeze({
    status: "ready",
    paths: Object.freeze(paths),
    truncated,
  });
}

function snapshotFingerprint(snapshot: unknown): string {
  return sha256Hex(JSON.stringify(snapshot));
}

function blocked(
  reason: Extract<HoidNarrativeGraphQueryResult, { status: "blocked" }>["reason"],
): HoidNarrativeGraphQueryResult {
  return Object.freeze({ status: "blocked", reason, productionWritePerformed: false });
}

/**
 * Run a bounded directed query against an authentic, exact-unit projection.
 * The durable progress ledger is refreshed before and after the search. Only
 * opaque aliases are returned; selected claim aliases must still be resolved
 * inside the host and passed through the exact-unit answer runtime.
 */
export async function queryHoidNarrativeKnowledgeGraphProjection(
  input: unknown,
): Promise<HoidNarrativeGraphQueryResult> {
  try {
    const config = exactRecord(input, INPUT_KEYS);
    if (
      !config ||
      !isHoidNarrativeKnowledgeGraphProjection(config.projection) ||
      !(config.coordinator instanceof HoidUnitProgressCoordinator)
    ) return blocked("invalid-input");

    const projection = config.projection as HoidNarrativeKnowledgeGraphProjection;
    if (
      !Number.isSafeInteger(projection.progressRevision) ||
      projection.progressRevision < 0 ||
      !SHA256_PATTERN.test(projection.progressFingerprint) ||
      !SHA256_PATTERN.test(projection.fingerprint) ||
      !Number.isSafeInteger(projection.trustRegistryRevision) ||
      projection.trustRegistryRevision < 1
    ) return blocked("invalid-input");

    const before = await config.coordinator.refresh();
    if (before.status !== "ready") return blocked("progress-unavailable");
    const validatedBefore = validateHoidUnitProgressSnapshot(before.snapshot);
    if (validatedBefore.status !== "valid") return blocked("invalid-progress");
    const beforeSnapshot = validatedBefore.snapshot;
    const beforeFingerprint = snapshotFingerprint(beforeSnapshot);

    if (
      beforeSnapshot.revision !== projection.progressRevision ||
      beforeFingerprint !== projection.progressFingerprint
    ) {
      return Object.freeze({
        status: "withheld",
        reason: "stale-projection",
        productionWritePerformed: false,
      });
    }

    const providerView: HoidNarrativeKnowledgeGraphProviderView = projection.toProviderView();
    const search = searchProviderView(providerView, config.query);
    if (search.status === "invalid-query") return blocked("invalid-query");
    if (search.status === "invalid-graph") return blocked("invalid-graph");
    if (search.status === "query-budget-exceeded") return blocked("query-budget-exceeded");

    if (search.status === "ready") {
      for (const path of search.paths) {
        const resolution = projection.resolveSelectedClaimAliases(path.claimAliases);
        if (resolution.status !== "resolved") return blocked("projection-alias-mismatch");
      }
    }

    const after = await config.coordinator.refresh();
    if (after.status !== "ready") return blocked("progress-unavailable");
    const validatedAfter = validateHoidUnitProgressSnapshot(after.snapshot);
    if (validatedAfter.status !== "valid") return blocked("invalid-progress");
    const afterSnapshot = validatedAfter.snapshot;

    if (
      JSON.stringify(beforeSnapshot) !== JSON.stringify(afterSnapshot) ||
      snapshotFingerprint(afterSnapshot) !== projection.progressFingerprint
    ) {
      return Object.freeze({
        status: "withheld",
        reason: "progress-changed",
        productionWritePerformed: false,
      });
    }

    if (search.status === "no-path") {
      return Object.freeze({
        status: "no-path",
        progressRevision: projection.progressRevision,
        progressFingerprint: projection.progressFingerprint,
        projectionFingerprint: projection.fingerprint,
        productionWritePerformed: false,
      });
    }

    return Object.freeze({
      status: "ready",
      progressRevision: projection.progressRevision,
      progressFingerprint: projection.progressFingerprint,
      projectionFingerprint: projection.fingerprint,
      paths: search.paths,
      truncated: search.truncated,
      productionWritePerformed: false,
    });
  } catch {
    return blocked("internal-error");
  }
}
