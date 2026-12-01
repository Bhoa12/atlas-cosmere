import {
  createHoidNarrativeExplanationReviewSink,
  type HoidNarrativeExplanationReviewPort,
} from "./narrativeExplanationReviewSink";
import type { HoidNarrativeExplanationDocument } from "./narrativeExplanationDocument";
import {
  isHoidAdaptiveReadingRecommendationDisplayProjection,
  isHoidAdaptiveReadingRecommendationDisplayProjectionForProgressBinding,
  isHoidTrustedAdaptiveReadingRecommendationScreenPort,
  type HoidAdaptiveReadingRecommendationDisplayProjection,
  type HoidTrustedAdaptiveReadingRecommendationScreenResult,
} from "./trustedAdaptiveReadingRecommendationScreenPort";
import type { HoidNarrativeGraphReviewSink } from "./trustedNarrativeGraphAnswerBridge";
import type {
  HoidTrustedAnswerBlockReason,
  HoidTrustedPresentationPermit,
} from "./trustedExactUnitAnswerHost";

export type HoidTrustedReaderTurnReviewDocument = Readonly<{
  schemaVersion: 1;
  kind: "hoid-trusted-reader-turn-review-document";
  mode: "review-only";
  productionActivation: "not-activated";
  productionWritePerformed: false;
  explanation: HoidNarrativeExplanationDocument;
  recommendations: HoidAdaptiveReadingRecommendationDisplayProjection;
}>;

/** One UI port receives an explanation and recommendations bound to one exact progress snapshot. */
export interface HoidTrustedReaderTurnReviewPort {
  present(turnId: string, document: HoidTrustedReaderTurnReviewDocument): void;
  clear(turnId: string, reason: HoidTrustedAnswerBlockReason): void;
}

export type HoidTrustedReaderTurnPreparation =
  | Readonly<{
      status: "ready";
      turnId: string;
      recommendationStatus: "ready" | "empty";
      sink: HoidNarrativeGraphReviewSink;
    }>
  | Readonly<{
      status: "withheld";
      turnId: string;
      reason:
        | "cancelled"
        | "disposed"
        | "preparation-in-progress"
        | "progress-unavailable"
        | "progress-changed"
        | "invalid-progress"
        | "invalid-projection"
        | "recommendations-unavailable";
    }>;

export type HoidTrustedReaderTurnComposition = Readonly<{
  /**
   * Read recommendations first and return a sink bound to their hidden
   * progress revision/fingerprint. Pass this sink only to a real
   * HoidTrustedNarrativeGraphAnswerSession.answerReviewPath() call.
   */
  prepare(signal?: AbortSignal): Promise<HoidTrustedReaderTurnPreparation>;
  dispose(): void;
}>;

export type HoidTrustedReaderTurnCompositionCreation =
  | Readonly<{ status: "ready"; composition: HoidTrustedReaderTurnComposition }>
  | Readonly<{ status: "unavailable"; reason: "invalid-config" }>;

type CapturedPort = Readonly<{
  present: (turnId: string, document: HoidTrustedReaderTurnReviewDocument) => unknown;
  clear: (turnId: string, reason: HoidTrustedAnswerBlockReason) => unknown;
}>;

type RecommendationMethods = Readonly<{
  present: (signal?: AbortSignal) => Promise<HoidTrustedAdaptiveReadingRecommendationScreenResult>;
  dispose: () => unknown;
}>;

const COMPOSITIONS = new WeakSet<object>();
let compositionSequence = 0;

function exactRecord(value: unknown, keys: readonly string[]): Record<string, unknown> | null {
  try {
    if (value === null || typeof value !== "object" || Array.isArray(value)) return null;
    const prototype = Object.getPrototypeOf(value);
    if (prototype !== Object.prototype && prototype !== null) return null;
    const ownKeys = Reflect.ownKeys(value);
    if (ownKeys.length !== keys.length ||
      ownKeys.some(key => typeof key !== "string" || !keys.includes(key))) return null;

    const result = Object.create(null) as Record<string, unknown>;
    for (const key of ownKeys) {
      if (typeof key !== "string") return null;
      const descriptor = Object.getOwnPropertyDescriptor(value, key);
      if (!descriptor ||
        !Object.prototype.hasOwnProperty.call(descriptor, "value") ||
        descriptor.enumerable !== true) return null;
      result[key] = descriptor.value;
    }
    if (keys.some(key => !Object.prototype.hasOwnProperty.call(result, key))) return null;
    return result;
  } catch {
    return null;
  }
}

function captureMethod(value: unknown, name: string): ((...args: unknown[]) => unknown) | null {
  try {
    if (value === null || typeof value !== "object" || Array.isArray(value)) return null;
    let current: object | null = value;
    for (let depth = 0; current && current !== Object.prototype && depth < 8; depth += 1) {
      const descriptor = Object.getOwnPropertyDescriptor(current, name);
      if (descriptor) {
        if (!Object.prototype.hasOwnProperty.call(descriptor, "value") ||
          typeof descriptor.value !== "function") return null;
        return (descriptor.value as (...args: unknown[]) => unknown).bind(value);
      }
      current = Object.getPrototypeOf(current) as object | null;
    }
    return null;
  } catch {
    return null;
  }
}

function capturePresentationPort(value: unknown): CapturedPort | null {
  const present = captureMethod(value, "present");
  const clear = captureMethod(value, "clear");
  if (!present || !clear) return null;
  return Object.freeze({
    present: present as CapturedPort["present"],
    clear: clear as CapturedPort["clear"],
  });
}

function captureRecommendationPort(value: unknown): RecommendationMethods | null {
  if (!isHoidTrustedAdaptiveReadingRecommendationScreenPort(value)) return null;
  const present = captureMethod(value, "present");
  const dispose = captureMethod(value, "dispose");
  if (!present || !dispose) return null;
  return Object.freeze({
    present: present as RecommendationMethods["present"],
    dispose,
  });
}

function mapRecommendationFailure(
  result: Extract<HoidTrustedAdaptiveReadingRecommendationScreenResult, { status: "withheld" }>,
): Extract<HoidTrustedReaderTurnPreparation, { status: "withheld" }>["reason"] {
  switch (result.reason) {
    case "cancelled": return "cancelled";
    case "port-disposed": return "disposed";
    case "progress-unavailable": return "progress-unavailable";
    case "progress-changed": return "progress-changed";
    case "invalid-progress": return "invalid-progress";
    case "invalid-composer-result": return "recommendations-unavailable";
  }
}

function clearPort(
  port: CapturedPort,
  turnId: string,
  reason: HoidTrustedAnswerBlockReason,
): void {
  try {
    port.clear(turnId, reason);
  } catch {
    // The exact-unit host still treats a failed presentation as failed.
  }
}

/**
 * Review-only composition. It does not authorize claims, select graph paths,
 * create prose, mutate progress or activate production knowledge.
 */
export function createHoidTrustedReaderTurnComposition(
  configInput: unknown,
): HoidTrustedReaderTurnCompositionCreation {
  const config = exactRecord(configInput, ["recommendationPort", "presentationPort"]);
  if (!config) return Object.freeze({ status: "unavailable", reason: "invalid-config" });

  const recommendationPort = captureRecommendationPort(config.recommendationPort);
  const presentationPort = capturePresentationPort(config.presentationPort);
  if (!recommendationPort || !presentationPort) {
    return Object.freeze({ status: "unavailable", reason: "invalid-config" });
  }

  const compositionId = ++compositionSequence;
  let turnSequence = 0;
  let generation = 0;
  let busy = false;
  let disposed = false;
  const activeTurns = new Set<string>();

  const composition: HoidTrustedReaderTurnComposition = Object.freeze({
    async prepare(signal?: AbortSignal): Promise<HoidTrustedReaderTurnPreparation> {
      const turnId = "reader-turn-" + String(compositionId) + "-" + String(++turnSequence);
      const withheld = (
        reason: Extract<HoidTrustedReaderTurnPreparation, { status: "withheld" }>["reason"],
      ): HoidTrustedReaderTurnPreparation => Object.freeze({ status: "withheld", turnId, reason });

      if (disposed) return withheld("disposed");
      if (busy) return withheld("preparation-in-progress");
      if (signal?.aborted) return withheld("cancelled");

      busy = true;
      const currentGeneration = ++generation;
      const current = (): boolean => !disposed &&
        generation === currentGeneration &&
        !signal?.aborted;

      try {
        let recommendationResult: HoidTrustedAdaptiveReadingRecommendationScreenResult;
        try {
          recommendationResult = await recommendationPort.present(signal);
        } catch {
          return withheld(signal?.aborted ? "cancelled" : "recommendations-unavailable");
        }

        if (!current()) return withheld(disposed ? "disposed" : "cancelled");
        if (recommendationResult.status === "withheld") {
          return withheld(mapRecommendationFailure(recommendationResult));
        }

        const display = recommendationResult.display;
        if (!isHoidAdaptiveReadingRecommendationDisplayProjection(display) ||
          display.status !== recommendationResult.status) {
          return withheld("invalid-projection");
        }

        let progressBindingMismatch = false;
        let invalidationReason: HoidTrustedAnswerBlockReason | null = null;
        let turnPresented = false;
        const reviewPort: HoidNarrativeExplanationReviewPort = Object.freeze({
          present: (
            explanation: HoidNarrativeExplanationDocument,
            permit: HoidTrustedPresentationPermit,
          ): void => {
            if (disposed || generation !== currentGeneration || signal?.aborted || turnPresented) {
              invalidationReason = "context-reset";
              clearPort(presentationPort, turnId, "context-reset");
              throw new Error("Reader-turn preparation is no longer current");
            }
            if (!isHoidAdaptiveReadingRecommendationDisplayProjectionForProgressBinding(
              display,
              permit.progressRevision,
              permit.progressFingerprint,
            )) {
              progressBindingMismatch = true;
              invalidationReason = "progress-changed";
              clearPort(presentationPort, turnId, "progress-changed");
              throw new Error("Reader-turn recommendations and answer use different progress snapshots");
            }

            const document: HoidTrustedReaderTurnReviewDocument = Object.freeze({
              schemaVersion: 1,
              kind: "hoid-trusted-reader-turn-review-document",
              mode: "review-only",
              productionActivation: "not-activated",
              productionWritePerformed: false,
              explanation,
              recommendations: display,
            });

            activeTurns.add(turnId);
            try {
              presentationPort.present(turnId, document);
              turnPresented = true;
            } catch (error) {
              activeTurns.delete(turnId);
              clearPort(presentationPort, turnId, "presentation-sink-failed");
              throw error;
            }
          },
          clear: (reason: HoidTrustedAnswerBlockReason): void => {
            activeTurns.delete(turnId);
            clearPort(
              presentationPort,
              turnId,
              invalidationReason ?? (progressBindingMismatch ? "progress-changed" : reason),
            );
          },
        });

        const sink = createHoidNarrativeExplanationReviewSink(reviewPort);
        if (sink.status !== "ready") return withheld("invalid-projection");
        if (!current()) {
          sink.sink.clear("context-reset");
          return withheld(disposed ? "disposed" : "cancelled");
        }

        return Object.freeze({
          status: "ready",
          turnId,
          recommendationStatus: recommendationResult.status,
          sink: sink.sink,
        });
      } finally {
        busy = false;
      }
    },
    dispose(): void {
      if (disposed) return;
      disposed = true;
      generation += 1;
      for (const turnId of [...activeTurns]) {
        activeTurns.delete(turnId);
        clearPort(presentationPort, turnId, "context-reset");
      }
      try {
        recommendationPort.dispose();
      } catch {
        // Disposal is best-effort; no persistent state is changed here.
      }
    },
  });

  COMPOSITIONS.add(composition as object);
  return Object.freeze({ status: "ready", composition });
}

export function isHoidTrustedReaderTurnComposition(
  value: unknown,
): value is HoidTrustedReaderTurnComposition {
  try {
    return value !== null && typeof value === "object" && COMPOSITIONS.has(value as object);
  } catch {
    return false;
  }
}
