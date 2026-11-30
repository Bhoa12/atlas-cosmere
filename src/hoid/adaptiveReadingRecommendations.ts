import {
  isHoidCuratedPathRecommendationDisplayProjectionForProgress,
} from "./curatedPathRecommendationDisplayProjection";
import {
  rankHoidCuratedPathRecommendationsForReader,
  getDefaultHoidReaderRecommendationPreferences,
} from "./readerRecommendationPreferences";
import {
  buildHoidReadingRecommendationPlan,
  validateHoidReadingRecommendationPlan,
} from "./readingRecommendationPlanner";
import { sha256Hex } from "./sha256";

export type HoidAdaptiveResumeRecommendation = Readonly<{
  key: string;
  workId: string;
  workTitle: string;
  ordinal: number;
  chapterNumber: number | null;
  labelMode: "numbered-chapter" | "exact-unit";
  progressOrder: number | null;
  action: "resume-current-unit";
}>;

export type HoidAdaptiveNextWorkRecommendation = Readonly<{
  key: string;
  pathTitle: string;
  workId: string;
  workTitle: string;
  whyNow: string;
  rationaleAuthority: "signed-editorial-catalogue";
  action: "manual-reader-selection-required";
}>;

export type HoidAdaptiveCuratedPathState =
  | Readonly<{ status: "not-supplied" }>
  | Readonly<{
      status: "ready";
      eligibleItemCount: number;
      displayedItemCount: number;
      preferenceRevision: number;
      preferenceFingerprint: string;
    }>
  | Readonly<{
      status: "withheld";
      reason: "stale-progress" | "invalid-projection" | "invalid-preferences" | "source-withheld";
    }>;

type HoidAdaptiveReadingRecommendationCommon = Readonly<{
  schemaVersion: 1;
  kind: "adaptive-reading-recommendations";
  progressRevision: number;
  progressFingerprint: string;
  resumePlanFingerprint: string | null;
  resumeItems: readonly HoidAdaptiveResumeRecommendation[];
  nextWorkItems: readonly HoidAdaptiveNextWorkRecommendation[];
  curatedPath: HoidAdaptiveCuratedPathState;
  fingerprint: string;
}>;

export type HoidAdaptiveReadingRecommendationResult =
  | (HoidAdaptiveReadingRecommendationCommon & Readonly<{ status: "ready" }>)
  | (HoidAdaptiveReadingRecommendationCommon & Readonly<{
      status: "empty";
      reason: "no-active-work-and-no-approved-path";
    }>)
  | Readonly<{
      schemaVersion: 1;
      kind: "adaptive-reading-recommendations";
      status: "withheld";
      reason: "invalid-progress" | "invalid-limit" | "inconsistent-manifest" | "invalid-plan";
    }>;

const DEFAULT_MAX_RECOMMENDATIONS = 5;

function resumeItemsFromPlan(
  candidates: readonly Readonly<{
    workId: string;
    workTitle: string;
    ordinal: number;
    chapterNumber: number | null;
    labelMode: "numbered-chapter" | "exact-unit";
    progressOrder: number | null;
  }>[],
): readonly HoidAdaptiveResumeRecommendation[] {
  return Object.freeze(candidates.map(candidate => Object.freeze({
    key: "resume." + candidate.workId + "." + String(candidate.ordinal),
    workId: candidate.workId,
    workTitle: candidate.workTitle,
    ordinal: candidate.ordinal,
    chapterNumber: candidate.chapterNumber,
    labelMode: candidate.labelMode,
    progressOrder: candidate.progressOrder,
    action: "resume-current-unit" as const,
  })));
}

function resultFingerprint(input: Readonly<{
  progressRevision: number;
  progressFingerprint: string;
  resumePlanFingerprint: string | null;
  resumeItems: readonly HoidAdaptiveResumeRecommendation[];
  nextWorkItems: readonly HoidAdaptiveNextWorkRecommendation[];
  curatedPath: HoidAdaptiveCuratedPathState;
}>): string {
  return sha256Hex(JSON.stringify([
    "hoid-adaptive-reading-recommendations-v1",
    input.progressRevision,
    input.progressFingerprint,
    input.resumePlanFingerprint,
    input.resumeItems.map(item => [
      item.key, item.workId, item.ordinal, item.chapterNumber, item.labelMode, item.progressOrder,
    ]),
    input.nextWorkItems.map(item => [
      item.key, item.pathTitle, item.workId, item.workTitle, item.whyNow, item.action,
    ]),
    input.curatedPath,
  ]));
}

/**
 * Compose reader-facing recommendations from two independently authorized
 * sources:
 *
 * 1. Exact-unit resume items derived from the authoritative v3 progress ledger.
 * 2. Cross-work next steps derived only from a signed, evidence-bounded curated
 *    path display capability that was projected for this exact progress
 *    fingerprint.
 *
 * The function is provider-free and metadata-only. It does not infer a
 * Cosmere-wide reading order, read EPUB content, mutate progress, create
 * navigation locators, or unlock narrative evidence. New works always require
 * an explicit reader selection.
 */
export function buildHoidAdaptiveReadingRecommendations(
  progressInput: unknown,
  curatedProjectionInput?: unknown,
  preferencesInput: unknown = getDefaultHoidReaderRecommendationPreferences(),
  optionsInput?: unknown,
): HoidAdaptiveReadingRecommendationResult {
  const built = buildHoidReadingRecommendationPlan(progressInput, optionsInput);
  if (built.status === "unavailable") {
    return Object.freeze({
      schemaVersion: 1,
      kind: "adaptive-reading-recommendations",
      status: "withheld",
      reason: built.reason,
    });
  }

  const progressRevision = built.status === "ready"
    ? built.plan.progressRevision
    : built.progressRevision;
  const progressFingerprint = built.status === "ready"
    ? built.plan.progressFingerprint
    : built.progressFingerprint;

  let resumeItems: readonly HoidAdaptiveResumeRecommendation[] = Object.freeze([]);
  let resumePlanFingerprint: string | null = null;
  if (built.status === "ready") {
    const revalidated = validateHoidReadingRecommendationPlan(built.plan, progressInput);
    if (revalidated.status !== "valid") {
      return Object.freeze({
        schemaVersion: 1,
        kind: "adaptive-reading-recommendations",
        status: "withheld",
        reason: "invalid-plan",
      });
    }
    resumePlanFingerprint = revalidated.plan.fingerprint;
    resumeItems = resumeItemsFromPlan(revalidated.plan.candidates);
  }

  let curatedPath: HoidAdaptiveCuratedPathState = Object.freeze({ status: "not-supplied" });
  let nextWorkItems: readonly HoidAdaptiveNextWorkRecommendation[] = Object.freeze([]);

  if (curatedProjectionInput !== undefined && curatedProjectionInput !== null) {
    if (!isHoidCuratedPathRecommendationDisplayProjectionForProgress(
      curatedProjectionInput,
      progressFingerprint,
    )) {
      curatedPath = Object.freeze({ status: "withheld", reason: "stale-progress" });
    } else {
      const ranked = rankHoidCuratedPathRecommendationsForReader(
        curatedProjectionInput,
        preferencesInput,
      );
      if (ranked.status === "withheld") {
        curatedPath = Object.freeze({ status: "withheld", reason: ranked.reason });
      } else {
        nextWorkItems = Object.freeze(ranked.items.map(item => Object.freeze({
          key: item.key,
          pathTitle: item.pathTitle,
          workId: item.workId,
          workTitle: item.workTitle,
          whyNow: item.whyNow,
          rationaleAuthority: "signed-editorial-catalogue" as const,
          action: "manual-reader-selection-required" as const,
        })));
        curatedPath = Object.freeze({
          status: "ready",
          eligibleItemCount: ranked.eligibleItemCount,
          displayedItemCount: ranked.displayedItemCount,
          preferenceRevision: ranked.preferenceRevision,
          preferenceFingerprint: ranked.preferenceFingerprint,
        });
      }
    }
  }

  const common = {
    schemaVersion: 1 as const,
    kind: "adaptive-reading-recommendations" as const,
    progressRevision,
    progressFingerprint,
    resumePlanFingerprint,
    resumeItems,
    nextWorkItems,
    curatedPath,
  };
  const fingerprint = resultFingerprint(common);
  if (resumeItems.length === 0 && nextWorkItems.length === 0) {
    return Object.freeze({
      ...common,
      status: "empty",
      reason: "no-active-work-and-no-approved-path",
      fingerprint,
    });
  }
  return Object.freeze({ ...common, status: "ready", fingerprint });
}
