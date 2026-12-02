import {
  isHoidProductionInvestigationRecommendationExecution,
  type HoidProductionInvestigationRecommendationExecution,
} from "./investigationRecommendationComposition";
import {
  isHoidInvestigationRecommendationResult,
} from "./investigationRecommendationBridge";
import {
  isHoidInvestigationRecommendationRationale,
} from "./investigationRecommendationRationale";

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

/**
 * Projects only local, evidence-authorized recommendation executions into a
 * narrow screen model. It deliberately omits claim/evidence IDs, source
 * locators, reviewer metadata and navigation actions. No reader route is
 * currently available, so this adapter emits no "open chapter" action.
 */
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
    execution.rationales.items.map(item => [item.domain + "\n" + item.topic, item]),
  );
  const items: HoidScreenInvestigationRecommendation[] = [];
  for (const recommendation of execution.recommendations.items) {
    const rationale = rationaleByTopic.get(recommendation.domain + "\n" + recommendation.topic);
    if (!rationale || rationale.evidence.claimId !== recommendation.claimId) {
      return Object.freeze({ status: "unavailable", reason: "invalid-result" });
    }
    items.push(Object.freeze({
      key: recommendation.domain + ":" + recommendation.topic,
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

/** Freshness comparison only; the host must obtain these values from its live authoritative reader state. */
export function isHoidScreenInvestigationRecommendationViewCurrent(
  view: unknown,
  liveProgressRevision: number,
  liveScopeFingerprint: string,
): view is HoidScreenInvestigationRecommendationView {
  return view !== null &&
    typeof view === "object" &&
    TRUSTED_VIEWS.has(view as object) &&
    Number.isSafeInteger(liveProgressRevision) &&
    liveProgressRevision >= 0 &&
    typeof liveScopeFingerprint === "string" &&
    view.progressRevision === liveProgressRevision &&
    view.scopeFingerprint === liveScopeFingerprint;
}
