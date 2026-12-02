import { getHoidEditorialRegistryStatus } from "./editorialRegistry";
import { getHoidInvestigationRecommendationRegistryStatus } from "./investigationRecommendationRegistry";
import {
  renderHoidInvestigationRecommendations,
  type HoidInvestigationRecommendationResult,
} from "./investigationRecommendationBridge";
import {
  buildHoidInvestigationRecommendationRationales,
  type HoidInvestigationRecommendationRationaleResult,
} from "./investigationRecommendationRationale";

export type HoidProductionInvestigationRecommendationExecution =
  | Readonly<{
      status: "ready";
      stage: "evidence-authorized";
      recommendations: Extract<HoidInvestigationRecommendationResult, { status: "ready" }>;
      rationales: Extract<HoidInvestigationRecommendationRationaleResult, { status: "ready" }>;
    }>
  | Readonly<{
      status: "unavailable";
      reason: "invalid-request" | "recommendation-unavailable" | "rationale-unavailable";
      detail?: string;
    }>;

export interface HoidProductionInvestigationRecommendationService {
  /** Accepts only reader context; assignments and evidence renderers are never injectable. */
  recommend(input: unknown): HoidProductionInvestigationRecommendationExecution;
}

export type HoidProductionInvestigationRecommendationServiceFactoryResult =
  | Readonly<{
      status: "ready";
      service: HoidProductionInvestigationRecommendationService;
    }>
  | Readonly<{
      status: "unavailable";
      reason: "production-registry-incomplete";
    }>;

const TRUSTED_SERVICES = new WeakSet<object>();
const TRUSTED_EXECUTIONS = new WeakSet<object>();

function exactRecord(
  value: unknown,
  requiredKeys: readonly string[],
  optionalKeys: readonly string[] = [],
): Record<string, unknown> | null {
  try {
    if (value === null || typeof value !== "object" || Array.isArray(value)) return null;
    const prototype = Object.getPrototypeOf(value);
    if (prototype !== Object.prototype && prototype !== null) return null;
    const allowed = new Set([...requiredKeys, ...optionalKeys]);
    const keys = Reflect.ownKeys(value);
    if (
      keys.length < requiredKeys.length ||
      keys.length > allowed.size ||
      keys.some(key => typeof key !== "string" || !allowed.has(key))
    ) return null;

    const result = Object.create(null) as Record<string, unknown>;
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
    return requiredKeys.every(key => Object.prototype.hasOwnProperty.call(result, key))
      ? result
      : null;
  } catch {
    return null;
  }
}

/** Compose recommendations and structured rationales from code-owned registries. */
export function createHoidProductionInvestigationRecommendationService():
  HoidProductionInvestigationRecommendationServiceFactoryResult {
  if (
    getHoidEditorialRegistryStatus() !== "ready" ||
    getHoidInvestigationRecommendationRegistryStatus() !== "ready"
  ) {
    return Object.freeze({
      status: "unavailable" as const,
      reason: "production-registry-incomplete" as const,
    });
  }

  const service: HoidProductionInvestigationRecommendationService = Object.freeze({
    recommend(input: unknown): HoidProductionInvestigationRecommendationExecution {
      const request = exactRecord(
        input,
        ["coverage", "plan", "subjectLabel", "progressProjection", "bookScope"],
        ["limit"],
      );
      if (!request) {
        return Object.freeze({ status: "unavailable", reason: "invalid-request" });
      }

      const bridgeInput = {
        plan: request.plan,
        subjectLabel: request.subjectLabel,
        progressProjection: request.progressProjection,
        bookScope: request.bookScope,
        ...(request.limit === undefined ? {} : { limit: request.limit }),
      };
      const recommendations = renderHoidInvestigationRecommendations(bridgeInput);
      if (recommendations.status !== "ready") {
        return Object.freeze({
          status: "unavailable",
          reason: "recommendation-unavailable",
          detail: recommendations.reason,
        });
      }

      const rationales = buildHoidInvestigationRecommendationRationales({
        coverage: request.coverage,
        plan: request.plan,
        recommendations,
      });
      if (rationales.status !== "ready") {
        return Object.freeze({
          status: "unavailable",
          reason: "rationale-unavailable",
          detail: rationales.reason,
        });
      }

      const execution = Object.freeze({
        status: "ready" as const,
        stage: "evidence-authorized" as const,
        recommendations,
        rationales,
      });
      TRUSTED_EXECUTIONS.add(execution);
      return execution;
    },
  });
  TRUSTED_SERVICES.add(service as object);
  return Object.freeze({ status: "ready" as const, service });
}

export function isHoidProductionInvestigationRecommendationService(
  value: unknown,
): value is HoidProductionInvestigationRecommendationService {
  return value !== null && typeof value === "object" && TRUSTED_SERVICES.has(value as object);
}

export function isHoidProductionInvestigationRecommendationExecution(
  value: unknown,
): value is Extract<HoidProductionInvestigationRecommendationExecution, { status: "ready" }> {
  return value !== null && typeof value === "object" && TRUSTED_EXECUTIONS.has(value as object);
}
