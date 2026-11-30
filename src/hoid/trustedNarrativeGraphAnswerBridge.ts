import {
  isHoidTrustedNarrativeKnowledgeGraphPreview,
  type HoidTrustedNarrativeKnowledgeGraphPreviewResult,
} from "./trustedNarrativeKnowledgeGraphPreview";
import {
  queryHoidNarrativeKnowledgeGraphProjection,
  validateHoidNarrativeKnowledgeGraphProviderView,
  type HoidNarrativeGraphQueryPath,
} from "./narrativeKnowledgeGraphQueryV2";
import type {
  HoidNarrativeGraphClaimNode,
  HoidNarrativeKnowledgeGraphProjection,
  HoidNarrativeKnowledgeGraphProviderView,
} from "./narrativeKnowledgeGraph";
import { HoidUnitProgressCoordinator } from "./unitProgressCoordinator";
import { isHoidExplanationDepth } from "./explanationDepth";
import type {
  HoidExactClaimSelectionRequest,
  HoidExactClaimSelector,
  HoidExactEvidenceAnswer,
  HoidExactRuntimeCallOptions,
} from "./exactUnitEvidenceRuntime";
import { HoidTrustedExactUnitAnswerHost } from "./trustedExactUnitAnswerHost";
import type {
  HoidPreparedExactUnitAnswer,
  HoidTrustedAnswerBlockReason,
  HoidTrustedAnswerPrepareResult,
  HoidTrustedAnswerPresentationResult,
  HoidTrustedPresentationPermit,
  HoidTrustedScreenAnswerPort,
} from "./trustedExactUnitAnswerHost";

type DataRecord = Record<string, unknown>;
type TrustedPreview = Extract<
  HoidTrustedNarrativeKnowledgeGraphPreviewResult,
  { status: "review-authorized-preview" }
>;

export type HoidTrustedNarrativeGraphPathOption = Readonly<{
  index: number;
  nodeAliases: readonly string[];
  claimAliases: readonly string[];
}>;

export type HoidTrustedNarrativeGraphProviderContext = Readonly<{
  schemaVersion: 1;
  kind: "hoid-trusted-narrative-graph-answer-context";
  graph: HoidNarrativeKnowledgeGraphProviderView;
  paths: readonly HoidTrustedNarrativeGraphPathOption[];
  truncated: boolean;
}>;

export interface HoidNarrativeGraphReviewSink {
  /** Reviewer-only destination. This is deliberately not the production screen port. */
  presentReviewOnly(answer: HoidExactEvidenceAnswer, permit: HoidTrustedPresentationPermit): void;
  clear(reason: HoidTrustedAnswerBlockReason): void;
}

export interface HoidNarrativeGraphAnswerHostPort {
  prepareWithSelector(
    request: unknown,
    selector: HoidExactClaimSelector,
    options?: HoidExactRuntimeCallOptions,
  ): Promise<HoidTrustedAnswerPrepareResult>;
  present(
    prepared: HoidPreparedExactUnitAnswer,
    sink: HoidTrustedScreenAnswerPort,
  ): Promise<HoidTrustedAnswerPresentationResult>;
  cancel?(prepared: HoidPreparedExactUnitAnswer): void;
}

export type HoidTrustedNarrativeGraphAnswerPathResult =
  | Readonly<{
      status: "review-presented";
      pathIndex: number;
      registryRevision: number;
      progressRevision: number;
      productionActivation: "not-activated";
      productionWritePerformed: false;
    }>
  | Readonly<{ status: "withheld"; reason: "stale-projection" | "progress-changed" | "path-changed" }>
  | Readonly<{
      status: "blocked";
      reason: HoidTrustedAnswerBlockReason |
        "invalid-session" | "invalid-path" | "invalid-request" |
        "invalid-host" | "invalid-review-sink" | "query-unavailable" |
        "projection-alias-mismatch" | "internal-error";
    }>;

export type HoidTrustedNarrativeGraphAnswerSession = Readonly<{
  kind: "hoid-trusted-narrative-graph-answer-session";
  providerContext: HoidTrustedNarrativeGraphProviderContext;
  answerReviewPath(
    pathIndex: unknown,
    host: unknown,
    request: unknown,
    sink: unknown,
    options?: HoidExactRuntimeCallOptions,
  ): Promise<HoidTrustedNarrativeGraphAnswerPathResult>;
}>;

export type HoidTrustedNarrativeGraphAnswerSessionResult =
  | Readonly<{ status: "ready"; session: HoidTrustedNarrativeGraphAnswerSession }>
  | Readonly<{ status: "no-path" }>
  | Readonly<{ status: "withheld"; reason: "stale-projection" | "progress-changed" }>
  | Readonly<{
      status: "blocked";
      reason: "invalid-input" | "untrusted-preview" | "invalid-query" |
        "invalid-provider-view" | "query-unavailable" | "internal-error";
    }>;

type CanonicalQuery = Readonly<{
  fromEvidenceAlias: string;
  toEvidenceAlias: string;
  maxDepth: number;
  maxPaths: number;
}>;

type ExpectedClaimBase = Readonly<{
  alias: string;
  text: string;
  intent: "explain";
  assertionKind?: string;
}>;

type ExpectedClaim = ExpectedClaimBase & Readonly<{
  claimId: string;
  evidenceIds: readonly string[];
  entityIds: readonly string[];
}>;

type PrivateSessionState = Readonly<{
  preview: TrustedPreview;
  projection: HoidNarrativeKnowledgeGraphProjection;
  coordinator: HoidUnitProgressCoordinator;
  query: CanonicalQuery;
  paths: readonly HoidNarrativeGraphQueryPath[];
  expectedClaimsByPath: readonly (readonly ExpectedClaim[])[];
}>;

const SESSION_STATE = new WeakMap<object, PrivateSessionState>();
const EVIDENCE_ALIAS_PATTERN = /^e(?:0|[1-9][0-9]{0,4})$/u;
const CLAIM_ALIAS_PATTERN = /^c(?:0|[1-9][0-9]{0,4})$/u;
const CLAIM_ID_PATTERN = /^[a-z0-9]+(?:[.-][a-z0-9]+)*$/u;
const REQUEST_KEYS = [
  "question", "intent", "depth", "entityIds", "bookScope", "chapterScope", "conversationContext",
] as const;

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
      if (!descriptor || !Object.prototype.hasOwnProperty.call(descriptor, "value") ||
        descriptor.enumerable !== true) return null;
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
    if (!Array.isArray(value) || value.length < minimum || value.length > maximum ||
      Object.getPrototypeOf(value) !== Array.prototype) return null;
    const keys = Reflect.ownKeys(value);
    if (keys.length !== value.length + 1 || !keys.includes("length")) return null;
    const result: unknown[] = [];
    for (let index = 0; index < value.length; index += 1) {
      const descriptor = Object.getOwnPropertyDescriptor(value, String(index));
      if (!descriptor || !Object.prototype.hasOwnProperty.call(descriptor, "value") ||
        descriptor.enumerable !== true) return null;
      result.push(descriptor.value);
    }
    for (const key of keys) {
      if (key === "length") continue;
      if (typeof key !== "string" || !/^(0|[1-9][0-9]*)$/u.test(key) || Number(key) >= value.length) return null;
    }
    return Object.freeze(result);
  } catch {
    return null;
  }
}

function canonicalQuery(value: unknown): CanonicalQuery | null {
  const record = exactRecord(
    value,
    ["fromEvidenceAlias", "toEvidenceAlias", "maxDepth", "maxPaths"],
    ["fromEvidenceAlias", "toEvidenceAlias"],
  );
  if (!record) return null;
  const from = record.fromEvidenceAlias;
  const to = record.toEvidenceAlias;
  const maxDepth = record.maxDepth === undefined ? 3 : record.maxDepth;
  const maxPaths = record.maxPaths === undefined ? 3 : record.maxPaths;
  if (typeof from !== "string" || !EVIDENCE_ALIAS_PATTERN.test(from) ||
    typeof to !== "string" || !EVIDENCE_ALIAS_PATTERN.test(to) || from === to ||
    typeof maxDepth !== "number" || !Number.isSafeInteger(maxDepth) || maxDepth < 1 || maxDepth > 4 ||
    typeof maxPaths !== "number" || !Number.isSafeInteger(maxPaths) || maxPaths < 1 || maxPaths > 5) return null;
  return Object.freeze({ fromEvidenceAlias: from, toEvidenceAlias: to, maxDepth, maxPaths });
}

function callableMethod(value: unknown, name: string): ((...args: never[]) => unknown) | null {
  try {
    if (value === null || typeof value !== "object" || Array.isArray(value)) return null;
    let current: object | null = value;
    for (let depth = 0; current && current !== Object.prototype && depth < 6; depth += 1) {
      const descriptor = Object.getOwnPropertyDescriptor(current, name);
      if (descriptor) {
        if (!Object.prototype.hasOwnProperty.call(descriptor, "value") || typeof descriptor.value !== "function") return null;
        return (descriptor.value as (...args: never[]) => unknown).bind(value);
      }
      current = Object.getPrototypeOf(current) as object | null;
    }
    return null;
  } catch {
    return null;
  }
}

function canonicalPath(
  path: HoidNarrativeGraphQueryPath,
  index: number,
): HoidTrustedNarrativeGraphPathOption | null {
  const nodeAliases = denseArray(path.nodeAliases, 9, 3);
  const claimAliases = denseArray(path.claimAliases, 4, 1);
  if (!nodeAliases || !claimAliases || nodeAliases.length !== claimAliases.length * 2 + 1) return null;
  const seen = new Set<string>();
  for (let i = 0; i < nodeAliases.length; i += 1) {
    const alias = nodeAliases[i];
    const expected = i % 2 === 0 ? EVIDENCE_ALIAS_PATTERN : CLAIM_ALIAS_PATTERN;
    if (typeof alias !== "string" || !expected.test(alias) || seen.has(alias)) return null;
    seen.add(alias);
  }
  for (let i = 0; i < claimAliases.length; i += 1) {
    if (claimAliases[i] !== nodeAliases[(i * 2) + 1]) return null;
  }
  return Object.freeze({
    index,
    nodeAliases: Object.freeze(nodeAliases as string[]),
    claimAliases: Object.freeze(claimAliases as string[]),
  });
}

function buildProviderContext(
  view: HoidNarrativeKnowledgeGraphProviderView,
  paths: readonly HoidNarrativeGraphQueryPath[],
  truncated: boolean,
): Readonly<{
  context: HoidTrustedNarrativeGraphProviderContext;
  expectedClaimsByPath: readonly (readonly ExpectedClaimBase[])[];
}> | null {
  if (validateHoidNarrativeKnowledgeGraphProviderView(view).status !== "valid" ||
    paths.length < 1 || paths.length > 5) return null;

  const nodesById = new Map(view.nodes.map(node => [node.id, node] as const));
  const edgesByPair = new Map(view.edges.map(edge => [
    edge.from + "\u0000" + edge.to + "\u0000" + edge.relation,
    edge,
  ] as const));
  const selectedNodes: HoidNarrativeKnowledgeGraphProviderView["nodes"][number][] = [];
  const selectedEdges: HoidNarrativeKnowledgeGraphProviderView["edges"][number][] = [];
  const selectedNodeIds = new Set<string>();
  const selectedEdgeIds = new Set<string>();
  const pathOptions: HoidTrustedNarrativeGraphPathOption[] = [];
  const expectedClaimsByPath: ExpectedClaimBase[][] = [];

  for (let pathIndex = 0; pathIndex < paths.length; pathIndex += 1) {
    const option = canonicalPath(paths[pathIndex], pathIndex);
    if (!option) return null;
    const pathClaims: ExpectedClaimBase[] = [];

    for (let nodeIndex = 0; nodeIndex < option.nodeAliases.length; nodeIndex += 1) {
      const alias = option.nodeAliases[nodeIndex];
      const node = nodesById.get(alias);
      if (!node) return null;
      if (nodeIndex % 2 === 0) {
        if (node.kind !== "evidence") return null;
        if ((nodeIndex === 0 || nodeIndex === option.nodeAliases.length - 1) && !node.referencedAsEntity) return null;
      } else {
        if (node.kind !== "claim" || node.intent !== "explain") return null;
        const claim = node as HoidNarrativeGraphClaimNode;
        pathClaims.push(Object.freeze({
          alias: claim.id,
          text: claim.text,
          intent: "explain" as const,
          ...(claim.assertionKind !== undefined ? { assertionKind: claim.assertionKind } : {}),
        }));
      }
      if (!selectedNodeIds.has(alias)) {
        selectedNodeIds.add(alias);
        selectedNodes.push(node);
      }
    }

    for (let edgeIndex = 0; edgeIndex < option.nodeAliases.length - 1; edgeIndex += 1) {
      const from = option.nodeAliases[edgeIndex];
      const to = option.nodeAliases[edgeIndex + 1];
      const relation = edgeIndex % 2 === 0 ? "supports-claim" : "references-entity";
      const edge = edgesByPair.get(from + "\u0000" + to + "\u0000" + relation);
      if (!edge) return null;
      if (!selectedEdgeIds.has(edge.id)) {
        selectedEdgeIds.add(edge.id);
        selectedEdges.push(edge);
      }
    }
    pathOptions.push(option);
    expectedClaimsByPath.push(pathClaims);
  }

  const graph: HoidNarrativeKnowledgeGraphProviderView = Object.freeze({
    schemaVersion: 1,
    kind: "hoid-narrative-knowledge-graph-view",
    nodes: Object.freeze(selectedNodes),
    edges: Object.freeze(selectedEdges),
  });
  return Object.freeze({
    context: Object.freeze({
      schemaVersion: 1,
      kind: "hoid-trusted-narrative-graph-answer-context",
      graph,
      paths: Object.freeze(pathOptions),
      truncated,
    }),
    expectedClaimsByPath: Object.freeze(expectedClaimsByPath.map(items => Object.freeze(items))),
  });
}

/** Build a deterministic selector that can choose only the supplied signed claim IDs. */
export function createHoidExactClaimSetSelector(claimIdsInput: unknown): HoidExactClaimSelector | null {
  const ids = denseArray(claimIdsInput, 12, 1);
  if (!ids || ids.some(id => typeof id !== "string" || !CLAIM_ID_PATTERN.test(id)) ||
    new Set(ids).size !== ids.length) return null;
  const selectedIds = Object.freeze(ids as string[]);
  return Object.freeze({
    async selectClaims(
      request: HoidExactClaimSelectionRequest,
      context: Readonly<{ signal: AbortSignal }>,
    ): Promise<unknown> {
      if (context.signal.aborted || request.intent !== "explain" ||
        selectedIds.length > request.selectionBudget.maxClaims ||
        !selectedIds.every(id => request.candidates.some(candidate => candidate.id === id))) return null;
      return Object.freeze({
        schemaVersion: request.schemaVersion,
        requestFingerprint: request.requestFingerprint,
        claimIds: selectedIds,
      });
    },
  });
}

/** Pure minimizer for already-authorized provider views; it cannot authorize new evidence. */
export function createHoidTrustedNarrativeGraphProviderContext(
  view: HoidNarrativeKnowledgeGraphProviderView,
  paths: readonly HoidNarrativeGraphQueryPath[],
  truncated = false,
): HoidTrustedNarrativeGraphProviderContext | null {
  return buildProviderContext(view, paths, truncated)?.context ?? null;
}

function answerMatchesExpectedPath(
  answerInput: unknown,
  expected: readonly ExpectedClaim[],
  resolvedClaimIds: readonly string[],
): boolean {
  const answer = exactRecord(
    answerInput,
    ["text", "claimIds", "evidenceIds", "entityIds", "sources", "segments", "layout"],
  );
  if (!answer || typeof answer.text !== "string" ||
    answer.layout !== (expected.length > 1 ? "grouped" : "plain") ||
    resolvedClaimIds.length !== expected.length) return false;
  const claimIds = denseArray(answer.claimIds, 12, 1);
  const segments = denseArray(answer.segments, 12, 1);
  if (!claimIds || !segments || claimIds.length !== expected.length || segments.length !== expected.length ||
    resolvedClaimIds.length !== expected.length) return false;
  if (expected.some((claim, index) => claim.claimId !== resolvedClaimIds[index])) return false;
  const canonicalExpected = [...expected].sort((left, right) =>
    left.claimId < right.claimId ? -1 : left.claimId > right.claimId ? 1 : 0
  );
  if (claimIds.some((id, index) => id !== canonicalExpected[index].claimId)) return false;
  if (answer.text !== canonicalExpected.map(claim => claim.text).join("\n\n")) return false;

  const expectedEvidenceIds = [...new Set(expected.flatMap(claim => claim.evidenceIds))].sort();
  const expectedEntityIds = [...new Set(expected.flatMap(claim => claim.entityIds))].sort();
  const answerEvidenceIds = denseArray(answer.evidenceIds, 16, 1);
  const answerEntityIds = denseArray(answer.entityIds, 16, 0);
  const answerSources = denseArray(answer.sources, 16, 1);
  if (!answerEvidenceIds || !answerEntityIds || !answerSources ||
    answerEvidenceIds.some((id, index) => id !== expectedEvidenceIds[index]) ||
    answerEvidenceIds.length !== expectedEvidenceIds.length ||
    answerEntityIds.some((id, index) => id !== expectedEntityIds[index]) ||
    answerEntityIds.length !== expectedEntityIds.length ||
    answerSources.length !== expectedEvidenceIds.length) return false;
  const globalSourceIds = answerSources.map(source => {
    const record = exactRecord(source, ["evidenceId", "source", "firstSafeAppearance", "unlock"]);
    return record?.evidenceId;
  }).sort();
  if (globalSourceIds.some((id, index) => id !== expectedEvidenceIds[index])) return false;

  for (let index = 0; index < canonicalExpected.length; index += 1) {
    const segment = exactRecord(
      segments[index],
      ["claimId", "text", "evidenceIds", "sources", "intent", "assertionKind"],
      ["claimId", "text", "evidenceIds", "sources", "intent"],
    );
    const claim = canonicalExpected[index];
    if (!segment || segment.claimId !== claim.claimId || segment.text !== claim.text ||
      segment.intent !== claim.intent || segment.assertionKind !== claim.assertionKind) return false;
    const evidenceIds = denseArray(segment.evidenceIds, 16, 1);
    const sources = denseArray(segment.sources, 16, 1);
    const expectedIds = [...claim.evidenceIds].sort();
    if (!evidenceIds || !sources || evidenceIds.length !== sources.length ||
      evidenceIds.length !== expectedIds.length ||
      evidenceIds.some((id, evidenceIndex) => id !== expectedIds[evidenceIndex])) return false;
    const sourceIds = sources.map(source => {
      const record = exactRecord(source, ["evidenceId", "source", "firstSafeAppearance", "unlock"]);
      return record?.evidenceId;
    }).sort();
    if (sourceIds.some((id, evidenceIndex) => id !== expectedIds[evidenceIndex])) return false;
  }
  return true;
}

function blocked(
  reason: Extract<HoidTrustedNarrativeGraphAnswerPathResult, { status: "blocked" }>["reason"],
): HoidTrustedNarrativeGraphAnswerPathResult {
  return Object.freeze({ status: "blocked", reason });
}

async function answerPath(
  session: object,
  pathIndexInput: unknown,
  hostInput: unknown,
  requestInput: unknown,
  sinkInput: unknown,
  options: HoidExactRuntimeCallOptions = {},
): Promise<HoidTrustedNarrativeGraphAnswerPathResult> {
  const state = SESSION_STATE.get(session);
  if (!state || !isHoidTrustedNarrativeKnowledgeGraphPreview(state.preview)) return blocked("invalid-session");
  if (typeof pathIndexInput !== "number" || !Number.isSafeInteger(pathIndexInput) ||
    pathIndexInput < 0 || pathIndexInput >= state.paths.length) return blocked("invalid-path");

  const request = exactRecord(requestInput, REQUEST_KEYS, ["question", "intent", "depth"]);
  if (!request || typeof request.question !== "string" || request.question.trim().length < 1 ||
    request.question.length > 4_000 || request.intent !== "explain" || !isHoidExplanationDepth(request.depth)) {
    return blocked("invalid-request");
  }

  const prepare = callableMethod(hostInput, "prepareWithSelector");
  const present = callableMethod(hostInput, "present");
  const cancel = callableMethod(hostInput, "cancel");
  if (!(hostInput instanceof HoidTrustedExactUnitAnswerHost) || !prepare || !present) {
    return blocked("invalid-host");
  }
  const sinkPresent = callableMethod(sinkInput, "presentReviewOnly");
  const sinkClear = callableMethod(sinkInput, "clear");
  if (!sinkPresent || !sinkClear) return blocked("invalid-review-sink");

  let preparedToken: HoidPreparedExactUnitAnswer | null = null;
  try {
    const current = await queryHoidNarrativeKnowledgeGraphProjection({
      projection: state.projection,
      coordinator: state.coordinator,
      query: state.query,
    });
    if (current.status === "withheld") {
      return Object.freeze({ status: "withheld", reason: current.reason });
    }
    if (current.status !== "ready") return blocked("query-unavailable");
    if (JSON.stringify(current.paths) !== JSON.stringify(state.paths)) {
      return Object.freeze({ status: "withheld", reason: "path-changed" });
    }

    const option = state.paths[pathIndexInput];
    const expectedClaims = state.expectedClaimsByPath[pathIndexInput];
    const resolution = state.projection.resolveSelectedClaimAliases(option.claimAliases);
    if (resolution.status !== "resolved" || resolution.ids.length !== expectedClaims.length) {
      return blocked("projection-alias-mismatch");
    }
    const selector = createHoidExactClaimSetSelector(resolution.ids);
    if (!selector) return blocked("projection-alias-mismatch");

    const preparedResult = await (prepare as (request: unknown, selector: HoidExactClaimSelector, options?: HoidExactRuntimeCallOptions) => Promise<HoidTrustedAnswerPrepareResult>)(
      requestInput,
      selector,
      options,
    );
    if (preparedResult.status !== "prepared") {
      (sinkClear as (reason: HoidTrustedAnswerBlockReason) => unknown)(preparedResult.reason);
      return Object.freeze({ status: "blocked", reason: preparedResult.reason });
    }
    preparedToken = preparedResult.prepared;

    const guardedSink: HoidTrustedScreenAnswerPort = Object.freeze({
      present(answer: HoidExactEvidenceAnswer, permit: HoidTrustedPresentationPermit) {
        if (!answerMatchesExpectedPath(answer, expectedClaims, resolution.ids)) {
          throw new Error("Exact-unit answer does not match the reviewed graph path");
        }
        (sinkPresent as (answer: HoidExactEvidenceAnswer, permit: HoidTrustedPresentationPermit) => unknown)(answer, permit);
      },
      clear(reason: HoidTrustedAnswerBlockReason) {
        (sinkClear as (reason: HoidTrustedAnswerBlockReason) => unknown)(reason);
      },
    });

    const presentation = await (present as (prepared: HoidPreparedExactUnitAnswer, sink: HoidTrustedScreenAnswerPort) => Promise<HoidTrustedAnswerPresentationResult>)(
      preparedToken,
      guardedSink,
    );
    if (presentation.status !== "presented") {
      return Object.freeze({ status: "blocked", reason: presentation.reason });
    }
    return Object.freeze({
      status: "review-presented",
      pathIndex: pathIndexInput,
      registryRevision: presentation.registryRevision,
      progressRevision: presentation.progressRevision,
      productionActivation: "not-activated",
      productionWritePerformed: false,
    });
  } catch {
    if (preparedToken && cancel) {
      try { (cancel as (prepared: HoidPreparedExactUnitAnswer) => unknown)(preparedToken); } catch { /* fail closed */ }
    }
    try { (sinkClear as (reason: HoidTrustedAnswerBlockReason) => unknown)( "invalid-prepared-answer"); } catch { /* fail closed */ }
    return blocked("internal-error");
  }
}

/**
 * Compose a reviewer-authorized preview with a path-scoped provider context.
 * Only the preview's visible path nodes leave the host; answerPath later
 * rechecks progress and sends the selected claim IDs through the trusted
 * exact-unit answer host. This is a review tool, never a production screen.
 */
export async function createHoidTrustedNarrativeGraphAnswerSession(
  input: unknown,
): Promise<HoidTrustedNarrativeGraphAnswerSessionResult> {
  try {
    const record = exactRecord(input, ["preview", "coordinator", "query"]);
    if (!record || !(record.coordinator instanceof HoidUnitProgressCoordinator)) {
      return Object.freeze({ status: "blocked", reason: "invalid-input" });
    }
    if (!isHoidTrustedNarrativeKnowledgeGraphPreview(record.preview)) {
      return Object.freeze({ status: "blocked", reason: "untrusted-preview" });
    }
    const query = canonicalQuery(record.query);
    if (!query) return Object.freeze({ status: "blocked", reason: "invalid-query" });

    const preview = record.preview;
    const result = await queryHoidNarrativeKnowledgeGraphProjection({
      projection: preview.projection,
      coordinator: record.coordinator,
      query,
    });
    if (result.status === "withheld") {
      return Object.freeze({ status: "withheld", reason: result.reason });
    }
    if (result.status === "no-path") return Object.freeze({ status: "no-path" });
    if (result.status !== "ready") return Object.freeze({ status: "blocked", reason: "query-unavailable" });

    const view = preview.projection.toProviderView();
    if (validateHoidNarrativeKnowledgeGraphProviderView(view).status !== "valid") {
      return Object.freeze({ status: "blocked", reason: "invalid-provider-view" });
    }
    const built = buildProviderContext(view, result.paths, result.truncated);
    if (!built) return Object.freeze({ status: "blocked", reason: "invalid-provider-view" });
    const expectedClaimsByPath: ExpectedClaim[][] = [];
    for (let index = 0; index < result.paths.length; index += 1) {
      const aliases = result.paths[index].claimAliases;
      const claimResolution = preview.projection.resolveSelectedClaimAliases(aliases);
      const evidenceResolution = preview.projection.resolveSelectedClaimEvidence(aliases);
      const baseClaims = built.expectedClaimsByPath[index];
      if (claimResolution.status !== "resolved" || evidenceResolution.status !== "resolved" ||
        claimResolution.ids.length !== baseClaims.length || evidenceResolution.claims.length !== baseClaims.length) {
        return Object.freeze({ status: "blocked", reason: "invalid-provider-view" });
      }
      const resolved: ExpectedClaim[] = [];
      for (let claimIndex = 0; claimIndex < baseClaims.length; claimIndex += 1) {
        const evidenceClaim = evidenceResolution.claims[claimIndex];
        if (evidenceClaim.claimId !== claimResolution.ids[claimIndex]) {
          return Object.freeze({ status: "blocked", reason: "invalid-provider-view" });
        }
        resolved.push(Object.freeze({
          ...baseClaims[claimIndex],
          claimId: claimResolution.ids[claimIndex],
          evidenceIds: evidenceClaim.evidenceIds,
          entityIds: evidenceClaim.entityIds,
        }));
      }
      expectedClaimsByPath.push(resolved);
    }

    let session: HoidTrustedNarrativeGraphAnswerSession;
    session = Object.freeze({
      kind: "hoid-trusted-narrative-graph-answer-session",
      providerContext: built.context,
      answerReviewPath: (
        pathIndex: unknown,
        host: unknown,
        request: unknown,
        sink: unknown,
        options?: HoidExactRuntimeCallOptions,
      ) => answerPath(session as object, pathIndex, host, request, sink, options),
    });
    SESSION_STATE.set(session as object, Object.freeze({
      preview,
      projection: preview.projection,
      coordinator: record.coordinator,
      query,
      paths: result.paths,
      expectedClaimsByPath: Object.freeze(expectedClaimsByPath.map(items => Object.freeze(items))),
    }));
    return Object.freeze({ status: "ready", session });
  } catch {
    return Object.freeze({ status: "blocked", reason: "internal-error" });
  }
}

/** Runtime brand check for the reviewer-only query session. */
export function isHoidTrustedNarrativeGraphAnswerSession(
  value: unknown,
): value is HoidTrustedNarrativeGraphAnswerSession {
  try {
    return value !== null && typeof value === "object" && SESSION_STATE.has(value as object);
  } catch {
    return false;
  }
}
