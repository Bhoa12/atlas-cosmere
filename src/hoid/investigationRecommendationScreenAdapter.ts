import {
  isHoidProductionInvestigationRecommendationExecution,
  type HoidProductionInvestigationRecommendationExecution,
} from "./investigationRecommendationComposition";
import { isHoidInvestigationRecommendationResult } from "./investigationRecommendationBridge";
import { isHoidInvestigationRecommendationRationale } from "./investigationRecommendationRationale";

export type HoidScreenInvestigationRecommendation = Readonly<{
  key: string;
  domain: string;
  topic: string;
  approvedText: string;
}>;

export type HoidScreenInvestigationRecommendationView = Readonly<{
  status: "ready";
  progressRevision: number;
  scopeFingerprint: string;
  items: readonly HoidScreenInvestigationRecommendation[];
}>;

export type HoidScreenRecommendationProjectionResult =
  | Readonly<{ status: "ready"; view: HoidScreenInvestigationRecommendationView }>
  | Readonly<{ status: "unavailable"; reason: "untrusted-execution" | "invalid-result" }>;

const TRUSTED_VIEWS = new WeakSet<object>();

/** Unambiguous tuple encoding: delimiter concatenation can collide when labels contain delimiters. */
export function hoidRecommendationPairKey(domain: string, topic: string): string {
  return JSON.stringify([domain, topic]);
}

/** Project only locally branded, evidence-authorized executions. */
export function projectHoidInvestigationRecommendationsForScreen(
  executionInput: unknown,
): HoidScreenRecommendationProjectionResult {
  if (!isHoidProductionInvestigationRecommendationExecution(executionInput)) {
    return Object.freeze({ status: "unavailable", reason: "untrusted-execution" });
  }
  const execution = executionInput as Extract<
    HoidProductionInvestigationRecommendationExecution,
    { status: "ready" }
  >;
  if (
    execution.status !== "ready" ||
    !isHoidInvestigationRecommendationResult(execution.recommendations) ||
    !isHoidInvestigationRecommendationRationale(execution.rationales) ||
    execution.recommendations.progressRevision !== execution.rationales.progressRevision ||
    execution.recommendations.scopeFingerprint !== execution.rationales.scopeFingerprint ||
    execution.recommendations.items.length !== execution.rationales.items.length
  ) {
    return Object.freeze({ status: "unavailable", reason: "invalid-result" });
  }

  const rationaleByTopic = new Map(
    execution.rationales.items.map(item => [hoidRecommendationPairKey(item.domain, item.topic), item]),
  );
  const items: HoidScreenInvestigationRecommendation[] = [];
  const seen = new Set<string>();
  for (const recommendation of execution.recommendations.items) {
    const pairKey = hoidRecommendationPairKey(recommendation.domain, recommendation.topic);
    const rationale = rationaleByTopic.get(pairKey);
    if (!rationale || rationale.evidence.claimId !== recommendation.claimId || seen.has(pairKey)) {
      return Object.freeze({ status: "unavailable", reason: "invalid-result" });
    }
    seen.add(pairKey);
    items.push(Object.freeze({
      key: pairKey,
      domain: recommendation.domain,
      topic: recommendation.topic,
      approvedText: recommendation.text,
    }));
  }

  const view: HoidScreenInvestigationRecommendationView = Object.freeze({
    status: "ready",
    progressRevision: execution.recommendations.progressRevision,
    scopeFingerprint: execution.recommendations.scopeFingerprint,
    items: Object.freeze(items),
  });
  TRUSTED_VIEWS.add(view);
  return Object.freeze({ status: "ready", view });
}

/** Freshness only; live values must come from the host's authoritative reader state. */
export function isHoidScreenInvestigationRecommendationViewCurrent(
  view: unknown,
  liveProgressRevision: number,
  liveScopeFingerprint: string,
): view is HoidScreenInvestigationRecommendationView {
  if (view === null || typeof view !== "object" || !TRUSTED_VIEWS.has(view as object)) return false;
  const candidate = view as HoidScreenInvestigationRecommendationView;
  return Number.isSafeInteger(liveProgressRevision) &&
    liveProgressRevision >= 0 &&
    typeof liveScopeFingerprint === "string" &&
    candidate.progressRevision === liveProgressRevision &&
    candidate.scopeFingerprint === liveScopeFingerprint;
}
