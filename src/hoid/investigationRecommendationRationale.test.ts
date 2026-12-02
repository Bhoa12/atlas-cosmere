import { describe, expect, it, vi } from "vitest";
const testRegistry = vi.hoisted(() => ({
  assignments: [] as unknown[],
  runtime: null as unknown,
  trustedRuntimes: new WeakSet<object>(),
}));

vi.mock("./editorialRegistry", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./editorialRegistry")>();
  return {
    ...actual,
    getHoidEditorialRegistryStatus: () => {
      const runtime = testRegistry.runtime;
      return runtime !== null && typeof runtime === "object" &&
        testRegistry.trustedRuntimes.has(runtime as object) ? "ready" : "empty";
    },
    createHoidEditorialRuntime: () => {
      const runtime = testRegistry.runtime;
      return runtime !== null && typeof runtime === "object" &&
        testRegistry.trustedRuntimes.has(runtime as object) ? runtime : null;
    },
  };
});

vi.mock("./investigationRecommendationRegistry", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./investigationRecommendationRegistry")>();
  return {
    ...actual,
    HOID_INVESTIGATION_RECOMMENDATION_ASSIGNMENTS: testRegistry.assignments,
    getHoidInvestigationRecommendationRegistryStatus: () =>
      testRegistry.assignments.length > 0 ? "ready" : "empty",
  };
});

import { HOID_SOURCE_BIBLIOGRAPHY } from "./bibliography";
import { resolveHoidChapterIdentityInManifest } from "./chapterIdentity";
import {
  createHoidReadingCursor,
  getHoidReadingManifest,
} from "./readingManifest";
import {
  projectHoidCursorProgressSnapshot,
  type HoidCursorProgressProjection,
} from "./cursorEvidenceRuntime";
import { fingerprintHoidCursorProgressProjection } from "./cursorProgressFingerprint";
import { createHoidInvestigationSession } from "./investigationSession";
import { planHoidInvestigationCoverage } from "./investigationCoverage";
import { planHoidInvestigationGapPriorities } from "./investigationPrioritization";
import {
  createHoidInvestigationRecommendationAssignment,
} from "./investigationRecommendationAssignment";
import {
  renderHoidInvestigationRecommendations,
} from "./investigationRecommendationBridge";
import { createHoidEvidenceRuntime } from "./evidenceRuntime";
import { createHoidApprovedClaimAttestation } from "./approvedClaimIntegrity";
import type { HoidKnowledgeEntry } from "./catalog";
import type { HoidAnswerBookScope } from "./answerScope";
import type { HoidEvidenceCitation } from "./evidenceScope";
import type { HoidInvestigationDomain, HoidInvestigationTopic } from "./investigationDomainTopics";
import {
  buildHoidInvestigationRecommendationRationales,
  isHoidInvestigationRecommendationRationale,
} from "./investigationRecommendationRationale";

const SUBJECT = "Personaje Alfa";
const REVIEWER = Object.freeze({
  reviewerId: "editorial-reviewer",
  reviewedAt: "2026-12-01T20:00:00.000Z",
});
const SCOPE: HoidAnswerBookScope = Object.freeze({
  mode: "single-work",
  bookIds: Object.freeze(["twok"]),
});

function progress(revision = 7): Extract<HoidCursorProgressProjection, { status: "ready" }> {
  const cursor = createHoidReadingCursor("twok", 3);
  if (cursor.status !== "ready") throw new Error("Synthetic cursor unavailable");
  const result = projectHoidCursorProgressSnapshot({
    schemaVersion: 2,
    revision,
    positions: [Object.freeze({ bookId: "twok", cursor: cursor.cursor })],
    updatedAt: "2026-12-01T20:00:00.000Z",
  });
  if (result.status !== "ready") throw new Error("Synthetic progress projection unavailable");
  return result;
}

function sourceMetadata() {
  const work = HOID_SOURCE_BIBLIOGRAPHY.find(item => item.id === "twok");
  const manifest = getHoidReadingManifest("twok");
  if (!work || manifest.status !== "ready") throw new Error("Synthetic manifest unavailable");
  const unit = manifest.manifest.units.find(item =>
    item.chapterNumber === 1 && typeof item.locatorId === "string"
  );
  if (!unit?.locatorId) throw new Error("Synthetic chapter locator unavailable");
  const identity = resolveHoidChapterIdentityInManifest(manifest.manifest, {
    chapterNumber: 1,
    unitId: unit.id,
    locatorId: unit.locatorId,
  });
  if (identity.status !== "resolved") throw new Error("Synthetic chapter identity unavailable");
  return {
    displayCitation: Object.freeze({
      sourceBookId: "twok",
      title: work.title,
      chapter: 1,
      chapterOrdinal: identity.identity.ordinal,
      chapterLabelAmbiguous: manifest.manifest.ambiguousChapterNumbers.includes(1),
    }),
    evidenceCitation: Object.freeze({
      evidenceId: "evidence-alpha",
      sourceBookId: "twok",
      sourceChapter: 1,
      locatorId: unit.locatorId,
      unlockBookId: "twok",
      unlockChapter: 2,
    }) satisfies HoidEvidenceCitation,
  };
}

function scenario(
  topic: HoidInvestigationTopic = "relationship",
  revision = 7,
  abstain = false,
  targetDomain: HoidInvestigationDomain = "character-evolution",
  priorDomain: HoidInvestigationDomain = targetDomain,
  priorTopic: HoidInvestigationTopic = "knowledge",
  subjectLabel = SUBJECT,
) {
  const projection = progress(revision);
  const progressFingerprint = fingerprintHoidCursorProgressProjection(projection);
  const sources = sourceMetadata();
  const session = createHoidInvestigationSession();
  const ticket = session.begin();

  const recorded = session.recordCompleted(ticket, {
    subjectLabel,
    domain: priorDomain,
    topic: priorTopic,
    progressRevision: revision,
    progressFingerprint,
    bookScope: SCOPE,
    answerCitations: [sources.displayCitation],
  });
  if (!recorded) throw new Error("Synthetic prior investigation rejected");

  const coverage = planHoidInvestigationCoverage({
    subjectLabel,
    history: session.getHistory(),
    progressRevision: revision,
    progressFingerprint,
    bookScope: SCOPE,
  });
  if (coverage.status !== "ready") throw new Error("Synthetic coverage unavailable");

  const plan = planHoidInvestigationGapPriorities({
    subjectLabel,
    coverage,
    interests: [{ domain: targetDomain, topic, weight: 5 }],
  });
  if (plan.status !== "ready") throw new Error("Synthetic priority plan unavailable");

  const subjectFingerprint = plan.subjectFingerprint;
  const assignment = createHoidInvestigationRecommendationAssignment({
    schemaVersion: 1,
    subjectFingerprint,
    domain: targetDomain,
    topic,
    claimId: "claim-alpha",
  }, REVIEWER);
  if (!assignment) throw new Error("Synthetic assignment unavailable");

  const evidenceCitation = Object.freeze({
    ...sources.evidenceCitation,
    ...(abstain ? { unlockChapter: 4 } : {}),
  });
  const knowledge: HoidKnowledgeEntry[] = [{
    id: evidenceCitation.evidenceId,
    aliases: ["Personaje Alfa"],
    kind: "character",
    firstSafeAppearance: {
      bookId: evidenceCitation.sourceBookId,
      chapter: evidenceCitation.sourceChapter,
    },
    evidenceSource: {
      bookId: evidenceCitation.sourceBookId,
      chapter: evidenceCitation.sourceChapter,
      locatorId: evidenceCitation.locatorId,
    },
    evidenceUnlock: {
      bookId: evidenceCitation.unlockBookId,
      chapter: evidenceCitation.unlockChapter,
    },
    provenance: "verified",
    summary: "Resumen editorial sintético de prueba.",
  }];
  const core = Object.freeze({
    id: "claim-alpha",
    text: "Resumen original editorial aprobado.",
    intent: "recommend" as const,
    evidenceIds: Object.freeze([evidenceCitation.evidenceId]),
  });
  const attestation = createHoidApprovedClaimAttestation(core, knowledge, REVIEWER);
  if (attestation.status !== "valid") {
    throw new Error("Synthetic recommendation claim could not be attested: " + attestation.reason);
  }
  const runtime = createHoidEvidenceRuntime({
    knowledge,
    claims: [Object.freeze({
      ...core,
      integrity: attestation.integrity,
      review: attestation.review,
    })],
    selector: null,
  });
  if (!runtime) throw new Error("Synthetic evidence runtime unavailable");
  testRegistry.runtime = runtime;
  testRegistry.trustedRuntimes.add(runtime as object);
  testRegistry.assignments.splice(0, testRegistry.assignments.length, assignment);
  const recommendations = renderHoidInvestigationRecommendations({
    plan,
    subjectLabel,
    progressProjection: projection,
    bookScope: SCOPE,
  });
  if (recommendations.status !== "ready") throw new Error("Synthetic recommendations unavailable");

  return { coverage, plan, recommendations };
}

describe("Hoid investigation recommendation rationales", () => {
  it("explains a partial domain using the exact topics already explored and the remaining gap", () => {
    const input = scenario();
    const result = buildHoidInvestigationRecommendationRationales(input);
    expect(result.status).toBe("ready");
    if (result.status !== "ready") return;

    expect(result.stage).toBe("rationale-only");
    expect(result.items).toHaveLength(1);
    expect(result.items[0]).toMatchObject({
      domain: "character-evolution",
      topic: "relationship",
      selection: {
        interestWeight: 5,
        score: 500,
        reasonCodes: ["explicit-interest", "domain-partial"],
      },
      priorExploration: {
        status: "partial",
        recordedTopics: ["knowledge"],
        remainingTopics: [
          "perspective",
          "capability",
          "affiliation",
          "relationship",
          "status",
          "motivation",
          "cause",
        ],
        recordedCount: 1,
        remainingCount: 7,
        topicCount: 8,
      },
      evidence: {
        claimId: "claim-alpha",
        evidenceIds: ["evidence-alpha"],
      },
    });
    expect(result.items[0].evidence.sources[0].sourceBookId).toBe("twok");
    expect(isHoidInvestigationRecommendationRationale(result)).toBe(true);
  });

  it("marks a recommendation in an untouched domain as unexplored, without inventing prior exploration", () => {
    const input = scenario("cost", 7, false, "magic-system", "character-evolution", "knowledge");
    const result = buildHoidInvestigationRecommendationRationales(input);
    expect(result.status).toBe("ready");
    if (result.status !== "ready") return;
    expect(result.items).toHaveLength(1);
    expect(result.items[0]).toMatchObject({
      domain: "magic-system",
      topic: "cost",
      selection: {
        interestWeight: 5,
        score: 520,
        reasonCodes: ["explicit-interest", "domain-unexplored"],
      },
      priorExploration: {
        status: "unexplored",
        recordedTopics: [],
        recordedCount: 0,
        remainingCount: 7,
        topicCount: 7,
      },
    });
  });

  it("rejects cloned and serialized coverage, plans, and evidence-authorized recommendation results", () => {
    const input = scenario();
    expect(buildHoidInvestigationRecommendationRationales({
      ...input,
      coverage: { ...input.coverage },
    })).toEqual({ status: "unavailable", reason: "invalid-coverage" });
    expect(buildHoidInvestigationRecommendationRationales({
      ...input,
      plan: JSON.parse(JSON.stringify(input.plan)),
    })).toEqual({ status: "unavailable", reason: "invalid-plan" });
    expect(buildHoidInvestigationRecommendationRationales({
      ...input,
      recommendations: JSON.parse(JSON.stringify(input.recommendations)),
    })).toEqual({ status: "unavailable", reason: "invalid-recommendations" });
  });

  it("rejects a recommendation generated for a different subject even when topic and progress match", () => {
    const expected = scenario("relationship");
    const otherSubject = scenario(
      "relationship",
      7,
      false,
      "character-evolution",
      "character-evolution",
      "knowledge",
      "Personaje Beta",
    );
    expect(buildHoidInvestigationRecommendationRationales({
      coverage: expected.coverage,
      plan: expected.plan,
      recommendations: otherSubject.recommendations,
    })).toEqual({
      status: "unavailable",
      reason: "subject-mismatch",
    });
  });

  it("rejects a recommendation generated for a different priority topic", () => {
    const expected = scenario("relationship");
    const otherTopic = scenario("capability");
    expect(buildHoidInvestigationRecommendationRationales({
      coverage: expected.coverage,
      plan: expected.plan,
      recommendations: otherTopic.recommendations,
    })).toEqual({
      status: "unavailable",
      reason: "recommendation-plan-mismatch",
    });
  });

  it("rejects coverage, plan, and recommendation results from different progress revisions", () => {
    const current = scenario("relationship", 7);
    const stale = scenario("relationship", 8);
    expect(buildHoidInvestigationRecommendationRationales({
      coverage: current.coverage,
      plan: current.plan,
      recommendations: stale.recommendations,
    })).toEqual({ status: "unavailable", reason: "stale-context" });
  });

  it("produces structured reasons and evidence references without copying recommendation prose", () => {
    const input = scenario();
    const result = buildHoidInvestigationRecommendationRationales(input);
    expect(result.status).toBe("ready");
    if (result.status !== "ready") return;
    const serialized = JSON.stringify(result);
    expect(serialized).not.toContain(SUBJECT);
    expect(serialized).not.toContain("Resumen original editorial aprobado.");
    expect(result.items[0]).not.toHaveProperty("text");
    expect(result.items[0].selection.reasonCodes).toEqual([
      "explicit-interest",
      "domain-partial",
    ]);
  });

  it("returns an empty rationale list when the evidence runtime abstains", () => {
    const input = scenario("relationship", 7, true);
    const result = buildHoidInvestigationRecommendationRationales(input);
    expect(result).toMatchObject({
      status: "ready",
      stage: "rationale-only",
      items: [],
    });
  });

  it("rejects malformed top-level requests and missing evidence authorization", () => {
    const input = scenario();
    expect(buildHoidInvestigationRecommendationRationales(null)).toEqual({
      status: "unavailable",
      reason: "invalid-request",
    });
    expect(buildHoidInvestigationRecommendationRationales({
      coverage: input.coverage,
      plan: input.plan,
      recommendations: { status: "ready", stage: "priority-only", items: [] },
    })).toEqual({
      status: "unavailable",
      reason: "invalid-recommendations",
    });
  });
});
