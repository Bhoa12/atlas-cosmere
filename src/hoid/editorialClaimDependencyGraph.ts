import {
  evaluateHoidEditorialClaimDrafts,
  validateHoidEditorialClaimDraftBatch,
  type HoidEditorialClaimDraft,
} from "./editorialClaimDrafts";
import { sha256Hex } from "./sha256";

const MAX_CLAIMS = 512;
const MAX_DEPENDENCIES_PER_CLAIM = 32;
const MAX_TOTAL_DEPENDENCIES = 4_096;
const ID_PATTERN = /^[a-z0-9]+(?:[.-][a-z0-9]+)*$/u;
const SHA_PATTERN = /^[a-f0-9]{64}$/u;

export type HoidEditorialClaimDependencyEntry = Readonly<{
  claimId: string;
  claimSha256: string;
  dependsOnClaimIds: readonly string[];
}>;

/**
 * Staging-only dependency metadata. It is deliberately marked pending-review:
 * validating this manifest never approves a claim or grants answer authority.
 */
export type HoidEditorialClaimDependencyManifest = Readonly<{
  schemaVersion: 1;
  entries: readonly HoidEditorialClaimDependencyEntry[];
  review: Readonly<{ status: "pending-review" }>;
}>;

export type HoidEditorialClaimDependencyNode = HoidEditorialClaimDependencyEntry;

export type HoidEditorialClaimDependencyGraph = Readonly<{
  schemaVersion: 1;
  fingerprint: string;
  nodes: readonly HoidEditorialClaimDependencyNode[];
  /** Deterministic order with every prerequisite before its dependants. */
  topologicalClaimIds: readonly string[];
  reviewStatus: "pending-review";
}>;

export type HoidEditorialClaimDependencyGraphValidation =
  | Readonly<{
      status: "valid";
      graph: HoidEditorialClaimDependencyGraph;
    }>
  | Readonly<{
      status: "invalid";
      reason:
        | "invalid-claims"
        | "invalid-manifest"
        | "claim-set-mismatch"
        | "unknown-claim"
        | "duplicate-claim"
        | "claim-digest-mismatch"
        | "invalid-dependency"
        | "duplicate-dependency"
        | "self-dependency"
        | "unknown-dependency"
        | "dependency-limit-exceeded"
        | "cycle";
    }>;

export type HoidEditorialClaimDependencySpec = Readonly<{
  claimId: string;
  dependsOnClaimIds: readonly string[];
}>;

export type HoidEditorialClaimDependencyManifestCreation =
  | Readonly<{
      status: "ready-for-review";
      manifest: HoidEditorialClaimDependencyManifest;
      graph: HoidEditorialClaimDependencyGraph;
    }>
  | Extract<HoidEditorialClaimDependencyGraphValidation, { status: "invalid" }>;

export type HoidEditorialClaimDependencyEvaluation = Readonly<{
  claimId: string;
  status: "eligible-for-review" | "withheld";
  /** Requirements belonging to this claim itself. */
  directMissingRequirements: readonly Readonly<{ bookId: string; chapter: number }>[];
  /** Union of this claim's and all transitively required claims' missing units. */
  missingRequirements: readonly Readonly<{ bookId: string; chapter: number }>[];
  /** All transitive prerequisite claims that are not currently eligible. */
  blockedByClaimIds: readonly string[];
}>;

export type HoidEditorialClaimDependencyEvaluationResult =
  | Readonly<{
      status: "ready";
      graphFingerprint: string;
      evaluations: readonly HoidEditorialClaimDependencyEvaluation[];
      promotionAllowed: false;
      productionWritePerformed: false;
    }>
  | Readonly<{
      status: "unavailable";
      reason: "invalid-graph" | "invalid-claims" | "invalid-progress";
      promotionAllowed: false;
      productionWritePerformed: false;
    }>;

const VALIDATED_GRAPHS = new WeakSet<object>();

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

function denseArray(value: unknown, minimum: number, maximum: number): readonly unknown[] | null {
  try {
    if (!Array.isArray(value) || value.length < minimum || value.length > maximum ||
        Object.getPrototypeOf(value) !== Array.prototype) return null;
    const keys = Reflect.ownKeys(value);
    if (keys.length !== value.length + 1 || !keys.includes("length")) return null;

    const result: unknown[] = [];
    for (let index = 0; index < value.length; index += 1) {
      const descriptor = Object.getOwnPropertyDescriptor(value, String(index));
      if (!descriptor ||
          !Object.prototype.hasOwnProperty.call(descriptor, "value") ||
          descriptor.enumerable !== true) return null;
      result.push(descriptor.value);
    }
    for (const key of keys) {
      if (key === "length") continue;
      if (typeof key !== "string" || !/^(0|[1-9][0-9]*)$/u.test(key) ||
          Number(key) >= value.length) return null;
    }
    return Object.freeze(result);
  } catch {
    return null;
  }
}

function canonicalId(value: unknown): value is string {
  return typeof value === "string" &&
    value.length > 0 &&
    value.length <= 128 &&
    value === value.trim() &&
    ID_PATTERN.test(value);
}

function canonicalDependencyIds(
  value: unknown,
): Readonly<{ status: "valid"; ids: readonly string[] }> |
  Readonly<{ status: "invalid"; reason: "invalid-dependency" | "duplicate-dependency" }> {
  const raw = denseArray(value, 0, MAX_DEPENDENCIES_PER_CLAIM);
  if (!raw) return Object.freeze({ status: "invalid", reason: "invalid-dependency" });
  const ids: string[] = [];
  const seen = new Set<string>();
  for (const item of raw) {
    if (!canonicalId(item)) {
      return Object.freeze({ status: "invalid", reason: "invalid-dependency" });
    }
    if (seen.has(item)) {
      return Object.freeze({ status: "invalid", reason: "duplicate-dependency" });
    }
    seen.add(item);
    ids.push(item);
  }
  ids.sort();
  return Object.freeze({ status: "valid", ids: Object.freeze(ids) });
}

function invalid(
  reason: Extract<HoidEditorialClaimDependencyGraphValidation, { status: "invalid" }>["reason"],
): Extract<HoidEditorialClaimDependencyGraphValidation, { status: "invalid" }> {
  return Object.freeze({ status: "invalid", reason });
}

function topologicalOrder(
  entries: readonly HoidEditorialClaimDependencyEntry[],
): readonly string[] | null {
  const indegree = new Map<string, number>();
  const dependants = new Map<string, string[]>();

  for (const entry of entries) {
    indegree.set(entry.claimId, entry.dependsOnClaimIds.length);
    dependants.set(entry.claimId, []);
  }
  for (const entry of entries) {
    for (const dependencyId of entry.dependsOnClaimIds) {
      const list = dependants.get(dependencyId);
      if (!list) return null;
      list.push(entry.claimId);
    }
  }
  for (const list of dependants.values()) list.sort();

  const ready = [...indegree.entries()]
    .filter(([, count]) => count === 0)
    .map(([claimId]) => claimId)
    .sort();
  const ordered: string[] = [];

  while (ready.length > 0) {
    const claimId = ready.shift();
    if (!claimId) return null;
    ordered.push(claimId);
    for (const dependantId of dependants.get(claimId) ?? []) {
      const next = (indegree.get(dependantId) ?? 0) - 1;
      indegree.set(dependantId, next);
      if (next === 0) {
        ready.push(dependantId);
        ready.sort();
      }
    }
  }

  return ordered.length === entries.length ? Object.freeze(ordered) : null;
}

function graphFingerprint(entries: readonly HoidEditorialClaimDependencyEntry[]): string {
  return sha256Hex(JSON.stringify([
    "hoid-editorial-claim-dependency-graph-v1",
    entries.map(entry => [
      entry.claimId,
      entry.claimSha256,
      entry.dependsOnClaimIds,
    ]),
  ]));
}

/**
 * Validate a pending-review graph against the exact, integrity-checked claim
 * drafts. Every edge is mandatory (logical AND); missing nodes, digest drift,
 * self-edges and cycles fail closed.
 */
export function validateHoidEditorialClaimDependencyGraph(
  claimsInput: unknown,
  manifestInput: unknown,
): HoidEditorialClaimDependencyGraphValidation {
  const batch = validateHoidEditorialClaimDraftBatch(claimsInput);
  if (batch.status !== "valid" || batch.drafts.length < 1 || batch.drafts.length > MAX_CLAIMS) {
    return invalid("invalid-claims");
  }

  const manifest = exactRecord(manifestInput, ["schemaVersion", "entries", "review"]);
  const review = manifest ? exactRecord(manifest.review, ["status"]) : null;
  const rawEntries = manifest ? denseArray(manifest.entries, 1, MAX_CLAIMS) : null;
  if (!manifest || manifest.schemaVersion !== 1 ||
      !review || review.status !== "pending-review" || !rawEntries) {
    return invalid("invalid-manifest");
  }
  if (rawEntries.length !== batch.drafts.length) return invalid("claim-set-mismatch");

  const claimsById = new Map(batch.drafts.map(draft => [draft.id, draft] as const));
  const entries: HoidEditorialClaimDependencyEntry[] = [];
  const entryIds = new Set<string>();
  let totalDependencies = 0;

  for (const rawEntry of rawEntries) {
    const entry = exactRecord(rawEntry, ["claimId", "claimSha256", "dependsOnClaimIds"]);
    if (!entry || !canonicalId(entry.claimId) ||
        typeof entry.claimSha256 !== "string" || !SHA_PATTERN.test(entry.claimSha256)) {
      return invalid("invalid-manifest");
    }
    if (entryIds.has(entry.claimId)) return invalid("duplicate-claim");
    const claim = claimsById.get(entry.claimId);
    if (!claim) return invalid("unknown-claim");
    if (entry.claimSha256 !== claim.integrity.claimSha256) return invalid("claim-digest-mismatch");

    const dependencies = canonicalDependencyIds(entry.dependsOnClaimIds);
    if (dependencies.status !== "valid") return invalid(dependencies.reason);
    if (dependencies.ids.includes(entry.claimId)) return invalid("self-dependency");

    totalDependencies += dependencies.ids.length;
    if (totalDependencies > MAX_TOTAL_DEPENDENCIES) {
      return invalid("dependency-limit-exceeded");
    }
    entryIds.add(entry.claimId);
    entries.push(Object.freeze({
      claimId: entry.claimId,
      claimSha256: entry.claimSha256,
      dependsOnClaimIds: dependencies.ids,
    }));
  }

  if (entryIds.size !== claimsById.size ||
      [...claimsById.keys()].some(claimId => !entryIds.has(claimId))) {
    return invalid("claim-set-mismatch");
  }

  const knownIds = new Set(entryIds);
  for (const entry of entries) {
    if (entry.dependsOnClaimIds.some(dependencyId => !knownIds.has(dependencyId))) {
      return invalid("unknown-dependency");
    }
  }

  entries.sort((left, right) =>
    left.claimId < right.claimId ? -1 : left.claimId > right.claimId ? 1 : 0,
  );
  const ordered = topologicalOrder(entries);
  if (!ordered) return invalid("cycle");

  const graph: HoidEditorialClaimDependencyGraph = Object.freeze({
    schemaVersion: 1,
    fingerprint: graphFingerprint(entries),
    nodes: Object.freeze(entries),
    topologicalClaimIds: ordered,
    reviewStatus: "pending-review",
  });
  VALIDATED_GRAPHS.add(graph);
  return Object.freeze({ status: "valid", graph });
}

/**
 * Build a deterministic, unsigned dependency manifest from editor-supplied
 * edges. The resulting manifest remains pending-review and cannot be promoted.
 */
export function createHoidEditorialClaimDependencyManifest(
  claimsInput: unknown,
  dependencySpecsInput: unknown,
): HoidEditorialClaimDependencyManifestCreation {
  const batch = validateHoidEditorialClaimDraftBatch(claimsInput);
  if (batch.status !== "valid" || batch.drafts.length < 1 || batch.drafts.length > MAX_CLAIMS) {
    return invalid("invalid-claims");
  }
  const specs = denseArray(dependencySpecsInput, 1, MAX_CLAIMS);
  if (!specs) return invalid("invalid-manifest");

  const specsById = new Map<string, readonly string[]>();
  for (const rawSpec of specs) {
    const spec = exactRecord(rawSpec, ["claimId", "dependsOnClaimIds"]);
    if (!spec || !canonicalId(spec.claimId)) return invalid("invalid-manifest");
    if (specsById.has(spec.claimId)) return invalid("duplicate-claim");
    const dependencies = canonicalDependencyIds(spec.dependsOnClaimIds);
    if (dependencies.status !== "valid") return invalid(dependencies.reason);
    if (dependencies.ids.includes(spec.claimId)) return invalid("self-dependency");
    specsById.set(spec.claimId, dependencies.ids);
  }

  const claimsById = new Map(batch.drafts.map(draft => [draft.id, draft] as const));
  if (specsById.size !== claimsById.size ||
      [...claimsById.keys()].some(claimId => !specsById.has(claimId))) {
    return invalid("claim-set-mismatch");
  }

  const entries: HoidEditorialClaimDependencyEntry[] = [];
  for (const draft of batch.drafts) {
    const dependencies = specsById.get(draft.id);
    if (!dependencies) return invalid("claim-set-mismatch");
    entries.push(Object.freeze({
      claimId: draft.id,
      claimSha256: draft.integrity.claimSha256,
      dependsOnClaimIds: dependencies,
    }));
  }

  const manifest: HoidEditorialClaimDependencyManifest = Object.freeze({
    schemaVersion: 1,
    entries: Object.freeze(entries),
    review: Object.freeze({ status: "pending-review" }),
  });
  const validation = validateHoidEditorialClaimDependencyGraph(batch.drafts, manifest);
  if (validation.status !== "valid") return validation;
  return Object.freeze({
    status: "ready-for-review",
    manifest,
    graph: validation.graph,
  });
}

/** True only for a graph produced by the local validator in this runtime. */
export function isHoidEditorialClaimDependencyGraph(
  value: unknown,
): value is HoidEditorialClaimDependencyGraph {
  return value !== null && typeof value === "object" && VALIDATED_GRAPHS.has(value as object);
}

function graphMatchesClaims(
  graph: HoidEditorialClaimDependencyGraph,
  claims: readonly HoidEditorialClaimDraft[],
): boolean {
  if (graph.nodes.length !== claims.length) return false;
  const claimsById = new Map(claims.map(claim => [claim.id, claim.integrity.claimSha256] as const));
  return graph.nodes.every(node => claimsById.get(node.claimId) === node.claimSha256);
}

function requirementKey(requirement: Readonly<{ bookId: string; chapter: number }>): string {
  return requirement.bookId + ":" + String(requirement.chapter);
}

/**
 * Evaluate the full transitive prerequisite closure against the same validated
 * cursor snapshot used by the existing draft evaluator. This is review
 * eligibility only; final promotion must still refresh progress and repeat the
 * source-integrity and trusted-host checks.
 */
export function evaluateHoidEditorialClaimDependencyGraph(
  graphInput: unknown,
  claimsInput: unknown,
  cursorProgressSnapshot: unknown,
): HoidEditorialClaimDependencyEvaluationResult {
  if (!isHoidEditorialClaimDependencyGraph(graphInput)) {
    return Object.freeze({
      status: "unavailable",
      reason: "invalid-graph",
      promotionAllowed: false,
      productionWritePerformed: false,
    });
  }

  const batch = validateHoidEditorialClaimDraftBatch(claimsInput);
  if (batch.status !== "valid" || !graphMatchesClaims(graphInput, batch.drafts)) {
    return Object.freeze({
      status: "unavailable",
      reason: "invalid-claims",
      promotionAllowed: false,
      productionWritePerformed: false,
    });
  }

  const directResult = evaluateHoidEditorialClaimDrafts(batch.drafts, cursorProgressSnapshot);
  if (directResult.status !== "ready") {
    return Object.freeze({
      status: "unavailable",
      reason: directResult.reason === "invalid-progress" ? "invalid-progress" : "invalid-claims",
      promotionAllowed: false,
      productionWritePerformed: false,
    });
  }

  const directById = new Map(directResult.evaluations.map(item => [item.claimId, item] as const));
  const nodeById = new Map(graphInput.nodes.map(node => [node.claimId, node] as const));
  const resolved = new Map<string, HoidEditorialClaimDependencyEvaluation>();

  for (const claimId of graphInput.topologicalClaimIds) {
    const direct = directById.get(claimId);
    const node = nodeById.get(claimId);
    if (!direct || !node) {
      return Object.freeze({
        status: "unavailable",
        reason: "invalid-graph",
        promotionAllowed: false,
        productionWritePerformed: false,
      });
    }

    const blockedBy = new Set<string>();
    const missingByKey = new Map<string, Readonly<{ bookId: string; chapter: number }>>();
    const directMissing = direct.status === "withheld" ? direct.missingRequirements : [];
    for (const requirement of directMissing) {
      missingByKey.set(requirementKey(requirement), requirement);
    }

    for (const dependencyId of node.dependsOnClaimIds) {
      const dependency = resolved.get(dependencyId);
      if (!dependency) {
        return Object.freeze({
          status: "unavailable",
          reason: "invalid-graph",
          promotionAllowed: false,
          productionWritePerformed: false,
        });
      }
      if (dependency.status === "withheld") {
        blockedBy.add(dependencyId);
        for (const blockedId of dependency.blockedByClaimIds) blockedBy.add(blockedId);
      }
      for (const requirement of dependency.missingRequirements) {
        missingByKey.set(requirementKey(requirement), requirement);
      }
    }

    const blockedByClaimIds = Object.freeze([...blockedBy].sort());
    const missingRequirements = Object.freeze([...missingByKey.values()].sort((left, right) =>
      left.bookId.localeCompare(right.bookId) || left.chapter - right.chapter,
    ));
    const directMissingRequirements = Object.freeze([...directMissing].sort((left, right) =>
      left.bookId.localeCompare(right.bookId) || left.chapter - right.chapter,
    ));
    resolved.set(claimId, Object.freeze({
      claimId,
      status: direct.status === "eligible-for-review" && blockedByClaimIds.length === 0
        ? "eligible-for-review"
        : "withheld",
      directMissingRequirements,
      missingRequirements,
      blockedByClaimIds,
    }));
  }

  const evaluations = [...resolved.values()].sort((left, right) =>
    left.claimId < right.claimId ? -1 : left.claimId > right.claimId ? 1 : 0,
  );
  return Object.freeze({
    status: "ready",
    graphFingerprint: graphInput.fingerprint,
    evaluations: Object.freeze(evaluations),
    promotionAllowed: false,
    productionWritePerformed: false,
  });
}
