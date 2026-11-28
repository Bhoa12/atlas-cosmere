import { describe, expect, it } from "vitest";
import { HOID_SOURCE_BIBLIOGRAPHY } from "./bibliography";
import { createHoidReadingCursor, getHoidReadingManifest } from "./readingManifest";
import { HOID_TOPIC_TAXONOMY } from "./topicTaxonomy";
import { createHoidNarrativeAnswerEnvelope } from "./narrativeAnswerEnvelope";
import { createHoidConversationTurnEnvelope } from "./conversationTurnEnvelope";
import {
  createHoidConversationContinuitySnapshot,
  isHoidConversationContinuitySnapshot,
} from "./conversationContinuitySnapshot";
import {
  createHoidResumeReadingRecommendationEnvelope,
  createHoidTopicInterestRecommendationEnvelope,
  isHoidNarrativeRecommendationEnvelope,
} from "./recommendationEnvelope";
import {
  projectHoidEditionRecommendationsForDisplay,
  projectHoidTopicRecommendationsForDisplay,
} from "./recommendationDisplayProjection";

const progressScope: Readonly<{ revision: number; fingerprint: string }> = Object.freeze({
  revision: 7,
  fingerprint: "a".repeat(64),
});

function firstManifestWork(exceptId?: string) {
  const work = HOID_SOURCE_BIBLIOGRAPHY.find(candidate => {
    if (candidate.id === exceptId) return false;
    const manifest = getHoidReadingManifest(candidate.id);
    return manifest.status === "ready" && manifest.manifest.units.length > 0;
  });
  if (!work) throw new Error("A manifest-backed work is required");
  const manifest = getHoidReadingManifest(work.id);
  if (manifest.status !== "ready") throw new Error("Manifest unavailable");
  const unit = manifest.manifest.units[0];
  if (!unit) throw new Error("Manifest chapter unavailable");
  return { work, manifest: manifest.manifest, unit };
}

function turnAt(scope = progressScope) {
  const { work, manifest, unit } = firstManifestWork();
  const citation = Object.freeze({
    sourceBookId: work.id,
    title: work.title,
    chapter: unit.chapterNumber,
    chapterOrdinal: unit.ordinal,
    chapterLabelAmbiguous: manifest.units.filter(item =>
      item.chapterNumber === unit.chapterNumber,
    ).length > 1 || manifest.ambiguousChapterNumbers.includes(unit.chapterNumber),
  });
  const answer = createHoidNarrativeAnswerEnvelope({
    domain: "character-evolution",
    progressScope: scope,
    bookScope: Object.freeze({
      mode: "single-work" as const,
      bookIds: Object.freeze([work.id]),
    }),
    displayText: "Explicación sintética para pruebas.",
    citations: [citation],
    segments: [{
      claimId: "synthetic-claim",
      text: "Afirmación sintética para pruebas.",
      citations: [citation],
      epistemicKind: "evidence-backed-assertion",
    }],
    layout: "plain",
  });
  if (!answer) throw new Error("Synthetic answer envelope unavailable");
  const turn = createHoidConversationTurnEnvelope({ answer });
  if (!turn) throw new Error("Synthetic turn envelope unavailable");
  return turn;
}

function resumeRecommendationAt(scope = progressScope) {
  const { work, manifest, unit } = firstManifestWork();
  const cursor = createHoidReadingCursor(work.id, unit.chapterNumber);
  if (cursor.status !== "ready") throw new Error("Synthetic cursor unavailable");
  const presentation = Object.freeze({
    status: "ready" as const,
    progressRevision: scope.revision,
    progressFingerprint: scope.fingerprint,
    items: Object.freeze([Object.freeze({
      sourceId: work.id,
      title: work.title,
      reason: "resume-current-work",
      explanationCode: "resume-current-cursor",
      heading: "Reanudar " + work.title,
      detail: "Cursor sintético validado contra el manifiesto.",
      target: Object.freeze({
        kind: "edition-cursor",
        cursor: cursor.cursor,
        editionId: manifest.editionId,
        navigationSha256: manifest.navigationSha256,
        locatorStatus: unit.locatorId ? "verified" : "cursor-only",
        ...(unit.locatorId ? { locatorId: unit.locatorId } : {}),
      }),
    })]),
  });
  const display = projectHoidEditionRecommendationsForDisplay(presentation);
  if (!display) throw new Error("Synthetic resume projection unavailable");
  const envelope = createHoidResumeReadingRecommendationEnvelope({ display, progressScope: scope });
  if (!envelope) throw new Error("Synthetic resume envelope unavailable");
  return envelope;
}

function topicRecommendationAt(scope = progressScope) {
  const recommended = HOID_SOURCE_BIBLIOGRAPHY[0];
  if (!recommended) throw new Error("A recommendation work is required");
  const evidenceWork = HOID_SOURCE_BIBLIOGRAPHY.find(work => {
    if (work.id === recommended.id) return false;
    const manifest = getHoidReadingManifest(work.id);
    return manifest.status === "ready" &&
      manifest.manifest.units.some(candidate => Boolean(candidate.locatorId));
  });
  if (!evidenceWork) throw new Error("Locator-backed evidence work unavailable");
  const evidenceManifest = getHoidReadingManifest(evidenceWork.id);
  if (evidenceManifest.status !== "ready") throw new Error("Evidence manifest unavailable");
  const unit = evidenceManifest.manifest.units.find(candidate => Boolean(candidate.locatorId));
  if (!unit?.locatorId) throw new Error("Locator-backed evidence chapter unavailable");
  const topic = HOID_TOPIC_TAXONOMY[0];
  const dimension = topic?.dimensions[0];
  if (!topic || !dimension) throw new Error("Topic taxonomy unavailable");
  const raw = Object.freeze([Object.freeze({
    sourceId: recommended.id,
    title: recommended.title,
    reason: "reviewed-topic-match",
    matches: Object.freeze([Object.freeze({
      topicId: topic.id,
      topicLabel: topic.label,
      dimensionId: dimension.id,
      dimensionLabel: dimension.label,
      claimId: "synthetic-claim",
      reasonText: "Coincidencia sintética respaldada por una asociación revisada.",
      citations: Object.freeze([Object.freeze({
        evidenceId: "synthetic-evidence",
        sourceBookId: evidenceWork.id,
        title: evidenceWork.title,
        chapter: unit.chapterNumber,
        locatorId: unit.locatorId,
      })]),
    })]),
  })]);
  const display = projectHoidTopicRecommendationsForDisplay(raw, scope);
  if (!display) throw new Error("Synthetic topic projection unavailable");
  const envelope = createHoidTopicInterestRecommendationEnvelope({
    display,
    progressScope: scope,
    selectedTopicIds: [topic.id],
  });
  if (!envelope) throw new Error("Synthetic topic envelope unavailable");
  return envelope;
}

describe("Hoid progress-bound conversation continuity snapshot", () => {
  it("composes one current turn with resume and topic recommendations", () => {
    const turn = turnAt();
    const resume = resumeRecommendationAt();
    const topic = topicRecommendationAt();
    const snapshot = createHoidConversationContinuitySnapshot({
      progressScope,
      turn,
      recommendations: [resume, topic],
    });
    expect(snapshot).not.toBeNull();
    expect(isHoidConversationContinuitySnapshot(snapshot)).toBe(true);
    expect(snapshot?.turn).toBe(turn);
    expect(snapshot?.recommendations).toEqual([resume, topic]);
    expect(Object.isFrozen(snapshot)).toBe(true);
    expect(Object.isFrozen(snapshot?.recommendations)).toBe(true);
  });

  it("supports recommendation panels before a narrative turn exists", () => {
    const snapshot = createHoidConversationContinuitySnapshot({
      progressScope,
      recommendations: [resumeRecommendationAt()],
    });
    expect(snapshot?.turn).toBeUndefined();
    expect(snapshot?.recommendations).toHaveLength(1);
  });

  it("supports a turn before any recommendation is available", () => {
    const snapshot = createHoidConversationContinuitySnapshot({
      progressScope,
      turn: turnAt(),
    });
    expect(snapshot?.turn).toBeDefined();
    expect(snapshot?.recommendations).toBeUndefined();
  });

  it("rejects a recommendation generated for another progress revision", () => {
    const stale = resumeRecommendationAt({
      revision: progressScope.revision + 1,
      fingerprint: progressScope.fingerprint,
    });
    expect(createHoidConversationContinuitySnapshot({
      progressScope,
      recommendations: [stale],
    })).toBeNull();
  });

  it("rejects a turn generated for another progress fingerprint", () => {
    const stale = turnAt({
      revision: progressScope.revision,
      fingerprint: "b".repeat(64),
    });
    expect(createHoidConversationContinuitySnapshot({ progressScope, turn: stale })).toBeNull();
  });

  it("rejects duplicate recommendation kinds and empty snapshots", () => {
    expect(createHoidConversationContinuitySnapshot({
      progressScope,
      recommendations: [resumeRecommendationAt(), resumeRecommendationAt()],
    })).toBeNull();
    expect(createHoidConversationContinuitySnapshot({ progressScope })).toBeNull();
  });

  it("rejects JSON-restored turns and recommendations without local runtime brands", () => {
    const turn = turnAt();
    const recommendation = resumeRecommendationAt();
    const restoredTurn = JSON.parse(JSON.stringify(turn));
    const restoredRecommendation = JSON.parse(JSON.stringify(recommendation));
    expect(isHoidNarrativeRecommendationEnvelope(restoredRecommendation)).toBe(false);
    expect(createHoidConversationContinuitySnapshot({
      progressScope,
      turn: restoredTurn,
    })).toBeNull();
    expect(createHoidConversationContinuitySnapshot({
      progressScope,
      recommendations: [restoredRecommendation],
    })).toBeNull();
  });

  it("rejects unknown fields, sparse arrays and unbranded recommendations", () => {
    const recommendation = resumeRecommendationAt();
    expect(createHoidConversationContinuitySnapshot({
      progressScope,
      recommendations: [recommendation],
      provider: "untrusted",
    })).toBeNull();
    const sparse = new Array(1);
    expect(createHoidConversationContinuitySnapshot({
      progressScope,
      recommendations: sparse,
    })).toBeNull();
    expect(createHoidConversationContinuitySnapshot({
      progressScope,
      recommendations: [{}],
    })).toBeNull();
  });

  it("rejects accessor-backed scopes and snapshots", () => {
    const hostileScope = Object.defineProperty({}, "revision", {
      enumerable: true,
      get: () => progressScope.revision,
    });
    Object.defineProperty(hostileScope, "fingerprint", {
      enumerable: true,
      value: progressScope.fingerprint,
    });
    expect(createHoidConversationContinuitySnapshot({
      progressScope: hostileScope,
      turn: turnAt(),
    })).toBeNull();
  });

  it("does not treat a serialized continuity snapshot as trusted", () => {
    const snapshot = createHoidConversationContinuitySnapshot({
      progressScope,
      turn: turnAt(),
    });
    expect(snapshot).not.toBeNull();
    expect(isHoidConversationContinuitySnapshot(
      JSON.parse(JSON.stringify(snapshot)),
    )).toBe(false);
  });
});
