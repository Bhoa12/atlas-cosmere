import { describe, expect, it, vi } from "vitest";
import { createHoidReadingCursor, getHoidReadingManifest } from "./readingManifest";
import { projectHoidCursorProgressSnapshot, type HoidCursorProgressProjection } from "./cursorEvidenceRuntime";
import { createHoidInvestigationSession } from "./investigationSession";
import { planHoidInvestigationCoverage } from "./investigationCoverage";
import { planHoidInvestigationGapPriorities } from "./investigationPrioritization";
import {
  fingerprintHoidInvestigationScope,
  fingerprintHoidInvestigationSubject,
} from "./investigationIdentity";
import { fingerprintHoidCursorProgressProjection } from "./cursorProgressFingerprint";
import {
  createHoidInvestigationRecommendationAssignment,
  isHoidInvestigationRecommendationAssignment,
} from "./investigationRecommendationAssignment";
import {
  renderHoidInvestigationRecommendations,
  type HoidApprovedRecommendationRenderer,
} from "./investigationRecommendationBridge";
import {
  getHoidInvestigationRecommendationRegistryStatus,
} from "./investigationRecommendationRegistry";
import type { HoidEvidenceAnswer } from "./evidenceRuntime";
import type { HoidAnswerBookScope } from "./answerScope";
import type { HoidEvidenceCitation } from "./evidenceScope";

const SUBJECT = "Personaje Alfa";
const REVIEWER = Object.freeze({
  reviewerId: "editorial-reviewer",
  reviewedAt: "2026-12-01T20:00:00.000Z",
});
const SINGLE_SCOPE: HoidAnswerBookScope = Object.freeze({
  mode: "single-work",
  bookIds: Object.freeze(["twok"]),
});
const CROSS_SCOPE: HoidAnswerBookScope = Object.freeze({
  mode: "cross-work",
  bookIds: Object.freeze(["twok", "edgedancer"]),
});

function progress(
  bookIds: readonly string[] = ["twok"],
  revision = 7,
  currentChapter = 3,
): Extract<HoidCursorProgressProjection, { status: "ready" }> {
  const positions = bookIds.map(bookId => {
    const created = createHoidReadingCursor(bookId, currentChapter);
    if (created.status !== "ready") throw new Error("Synthetic cursor fixture unavailable");
    return Object.freeze({ bookId, cursor: created.cursor });
  });
  const projection = projectHoidCursorProgressSnapshot({
    schemaVersion: 2,
    revision,
    positions,
    updatedAt: "2026-12-01T20:00:00.000Z",
  });
  if (projection.status !== "ready") throw new Error("Synthetic cursor projection unavailable");
  return projection;
}

function createPlan(
  subjectLabel = SUBJECT,
  scope: HoidAnswerBookScope = SINGLE_SCOPE,
  projection: Extract<HoidCursorProgressProjection, { status: "ready" }> = progress(scope.bookIds),
) {
  const progressFingerprint = fingerprintHoidCursorProgressProjection(projection);
  const session = createHoidInvestigationSession();
  session.begin();
  const coverage = planHoidInvestigationCoverage({
    subjectLabel,
    history: session.getHistory(),
    progressRevision: projection.revision,
    progressFingerprint,
    bookScope: scope,
  });
  return planHoidInvestigationGapPriorities({
    subjectLabel,
    coverage,
    interests: [{ domain: "character-evolution", topic: "relationship", weight: 5 }],
  });
}

function assignment(subjectLabel = SUBJECT, domain = "character-evolution", topic = "relationship", claimId = "claim-alpha") {
  const subjectFingerprint = fingerprintHoidInvestigationSubject(subjectLabel);
  if (!subjectFingerprint) throw new Error("Synthetic subject fingerprint unavailable");
  const result = createHoidInvestigationRecommendationAssignment({
    schemaVersion: 1,
    subjectFingerprint,
    domain,
    topic,
    claimId,
  }, REVIEWER);
  if (!result) throw new Error("Synthetic recommendation assignment unavailable");
  return result;
}

function citation(bookId = "twok", evidenceId = "evidence-alpha"): HoidEvidenceCitation {
  const manifestResult = getHoidReadingManifest(bookId);
  if (manifestResult.status !== "ready") throw new Error("Synthetic recommendation manifest unavailable");
  const unit = manifestResult.manifest.units.find(item =>
    item.chapterNumber === 1 && typeof item.locatorId === "string"
  );
  if (!unit?.locatorId) throw new Error("Synthetic recommendation locator unavailable");
  return Object.freeze({
    evidenceId,
    sourceBookId: bookId,
    sourceChapter: 1,
    locatorId: unit.locatorId,
    unlockBookId: bookId,
    unlockChapter: 2,
  });
}

function makeRenderer(
  sources: readonly HoidEvidenceCitation[],
  transform?: (answer: HoidEvidenceAnswer) => HoidEvidenceAnswer,
) {
  const evidenceIds = sources.map(source => source.evidenceId);
  const render = vi.fn((claimId: unknown, _reading: unknown): HoidEvidenceAnswer => {
    const answer: HoidEvidenceAnswer = Object.freeze({
      status: "authorized",
      text: "Resumen original editorial aprobado.",
      claimIds: Object.freeze([String(claimId)]),
      evidenceIds: Object.freeze([...evidenceIds]),
      sources: Object.freeze([...sources]),
      segments: Object.freeze([Object.freeze({
        claimId: String(claimId),
        text: "Resumen original editorial aprobado.",
        evidenceIds: Object.freeze([...evidenceIds]),
      })]),
      layout: "plain",
    });
    return transform ? transform(answer) : answer;
  });
  const renderer: HoidApprovedRecommendationRenderer = Object.freeze({
    renderApprovedClaimById: render,
  });
  return { renderer, render };
}

function request(
  plan: ReturnType<typeof createPlan>,
  renderer: HoidApprovedRecommendationRenderer,
  assignments: readonly unknown[] = [assignment()],
  scope: HoidAnswerBookScope = SINGLE_SCOPE,
  projection: unknown = progress(scope.bookIds),
) {
  return {
    plan,
    subjectLabel: SUBJECT,
    progressProjection: projection,
    bookScope: scope,
    assignments,
    renderer,
  };
}

describe("Hoid evidence-authorized investigation recommendations", () => {
  it("renders the reviewed claim using completed chapters only, excluding the currently open chapter", () => {
    const plan = createPlan();
    const source = citation();
    const { renderer, render } = makeRenderer([source]);
    const result = renderHoidInvestigationRecommendations(request(plan, renderer));

    expect(result.status).toBe("ready");
    if (result.status !== "ready") return;
    expect(result.stage).toBe("evidence-authorized");
    expect(result.items).toHaveLength(1);
    expect(result.items[0]).toMatchObject({
      domain: "character-evolution",
      topic: "relationship",
      claimId: "claim-alpha",
      text: "Resumen original editorial aprobado.",
      evidenceIds: ["evidence-alpha"],
    });
    expect(result.items[0].sources).toEqual([source]);
    expect(render).toHaveBeenCalledOnce();
    expect(render).toHaveBeenCalledWith("claim-alpha", [{ bookId: "twok", chapter: 2 }]);
  });

  it("does not authorize the currently open first chapter before it is completed", () => {
    const projection = progress(["twok"], 7, 1);
    const plan = createPlan(SUBJECT, SINGLE_SCOPE, projection);
    const render = vi.fn((_claimId: unknown, _reading: unknown): HoidEvidenceAnswer => Object.freeze({
      status: "abstain",
      reason: "no-authorized-evidence",
      text: "No autorizado.",
      claimIds: Object.freeze([]),
      evidenceIds: Object.freeze([]),
      sources: Object.freeze([]),
    }));
    const renderer: HoidApprovedRecommendationRenderer = Object.freeze({
      renderApprovedClaimById: render,
    });
    const result = renderHoidInvestigationRecommendations(request(
      plan,
      renderer,
      [assignment()],
      SINGLE_SCOPE,
      projection,
    ));
    expect(result).toMatchObject({ status: "ready", items: [] });
    expect(render).toHaveBeenCalledWith("claim-alpha", []);
  });

  it("rejects serialized priority plans even when their fields are unchanged", () => {
    const plan = createPlan();
    const source = citation();
    const { renderer } = makeRenderer([source]);
    const result = renderHoidInvestigationRecommendations(request(
      JSON.parse(JSON.stringify(plan)),
      renderer,
    ));
    expect(result).toEqual({ status: "unavailable", reason: "invalid-plan" });
  });

  it("rejects a stale progress revision before invoking the renderer", () => {
    const plan = createPlan();
    const { renderer, render } = makeRenderer([citation()]);
    const result = renderHoidInvestigationRecommendations(request(
      plan,
      renderer,
      [assignment()],
      SINGLE_SCOPE,
      progress(["twok"], 8),
    ));
    expect(result).toEqual({ status: "unavailable", reason: "stale-plan" });
    expect(render).not.toHaveBeenCalled();
  });

  it("rejects a changed book scope before rendering any claim", () => {
    const projection = progress(["twok", "edgedancer"]);
    const plan = createPlan(SUBJECT, SINGLE_SCOPE, projection);
    const { renderer, render } = makeRenderer([citation()]);
    const result = renderHoidInvestigationRecommendations(request(
      plan,
      renderer,
      [assignment()],
      CROSS_SCOPE,
      projection,
    ));
    expect(result).toEqual({ status: "unavailable", reason: "stale-plan" });
    expect(render).not.toHaveBeenCalled();
  });

  it("does not render a mapping assigned to a different subject", () => {
    const plan = createPlan();
    const { renderer, render } = makeRenderer([citation()]);
    const result = renderHoidInvestigationRecommendations(request(
      plan,
      renderer,
      [assignment("Personaje Beta")],
    ));
    expect(result).toMatchObject({ status: "ready", stage: "evidence-authorized", items: [] });
    expect(render).not.toHaveBeenCalled();
  });

  it("rejects cloned or serialized assignment objects", () => {
    const valid = assignment();
    expect(isHoidInvestigationRecommendationAssignment(valid)).toBe(true);
    expect(isHoidInvestigationRecommendationAssignment({ ...valid })).toBe(false);
    expect(isHoidInvestigationRecommendationAssignment(JSON.parse(JSON.stringify(valid)))).toBe(false);

    const plan = createPlan();
    const { renderer, render } = makeRenderer([citation()]);
    const result = renderHoidInvestigationRecommendations(request(plan, renderer, [{ ...valid }]));
    expect(result).toEqual({ status: "unavailable", reason: "invalid-assignments" });
    expect(render).not.toHaveBeenCalled();
  });

  it("rejects duplicate assignments for the same subject and topic", () => {
    const plan = createPlan();
    const { renderer } = makeRenderer([citation()]);
    expect(renderHoidInvestigationRecommendations(request(
      plan,
      renderer,
      [assignment(), assignment(SUBJECT, "character-evolution", "relationship", "claim-beta")],
    ))).toEqual({ status: "unavailable", reason: "invalid-assignments" });
  });

  it("fails closed when the renderer returns evidence outside the selected work", () => {
    const plan = createPlan();
    const { renderer, render } = makeRenderer([citation("edgedancer", "evidence-outside")]);
    const result = renderHoidInvestigationRecommendations(request(plan, renderer));
    expect(result).toEqual({ status: "unavailable", reason: "invalid-renderer-result" });
    expect(render).toHaveBeenCalledOnce();
  });

  it("fails closed when an evidence citation has an unverified locator", () => {
    const plan = createPlan();
    const invalid = Object.freeze({
      ...citation(),
      locatorId: "unverified-locator",
    });
    const { renderer } = makeRenderer([invalid]);
    expect(renderHoidInvestigationRecommendations(request(plan, renderer))).toEqual({
      status: "unavailable",
      reason: "invalid-renderer-result",
    });
  });

  it("requires a cross-work recommendation claim to cite every scoped work", () => {
    const projection = progress(["twok", "edgedancer"]);
    const plan = createPlan(SUBJECT, CROSS_SCOPE, projection);
    const { renderer } = makeRenderer([citation("twok", "evidence-twok")]);
    expect(renderHoidInvestigationRecommendations(request(
      plan,
      renderer,
      [assignment()],
      CROSS_SCOPE,
      projection,
    ))).toEqual({ status: "unavailable", reason: "invalid-renderer-result" });
  });

  it("accepts a cross-work claim only when every selected work is represented", () => {
    const projection = progress(["twok", "edgedancer"]);
    const plan = createPlan(SUBJECT, CROSS_SCOPE, projection);
    const sources = [
      citation("edgedancer", "evidence-edgedancer"),
      citation("twok", "evidence-twok"),
    ];
    const { renderer } = makeRenderer(sources);
    const result = renderHoidInvestigationRecommendations(request(
      plan,
      renderer,
      [assignment()],
      CROSS_SCOPE,
      projection,
    ));
    expect(result.status).toBe("ready");
    if (result.status !== "ready") return;
    expect(result.items).toHaveLength(1);
    expect(new Set(result.items[0].sources.map(item => item.sourceBookId))).toEqual(
      new Set(["twok", "edgedancer"]),
    );
  });

  it("omits a recommendation when the evidence runtime abstains", () => {
    const plan = createPlan();
    const renderer: HoidApprovedRecommendationRenderer = {
      renderApprovedClaimById: () => Object.freeze({
        status: "abstain",
        reason: "no-authorized-evidence",
        text: "No autorizado.",
        claimIds: Object.freeze([]),
        evidenceIds: Object.freeze([]),
        sources: Object.freeze([]),
      }),
    };
    expect(renderHoidInvestigationRecommendations(request(plan, renderer))).toMatchObject({
      status: "ready",
      items: [],
    });
  });

  it("rejects an authorized answer whose segment does not preserve claim provenance", () => {
    const plan = createPlan();
    const { renderer } = makeRenderer([citation()], answer => Object.freeze({
      ...answer,
      segments: Object.freeze([Object.freeze({
        claimId: "different-claim",
        text: answer.text,
        evidenceIds: answer.evidenceIds,
      })]),
    }));
    expect(renderHoidInvestigationRecommendations(request(plan, renderer))).toEqual({
      status: "unavailable",
      reason: "invalid-renderer-result",
    });
  });


  it("rejects serialized or cloned cursor progress projections", () => {
    const plan = createPlan();
    const { renderer, render } = makeRenderer([citation()]);
    const trusted = progress();
    const serialized = JSON.parse(JSON.stringify(trusted));
    expect(renderHoidInvestigationRecommendations(request(
      plan,
      renderer,
      [assignment()],
      SINGLE_SCOPE,
      serialized,
    ))).toEqual({ status: "unavailable", reason: "invalid-progress" });
    expect(render).not.toHaveBeenCalled();
  });

  it("rejects malformed progress before invoking the renderer", () => {
    const plan = createPlan();
    const { renderer, render } = makeRenderer([citation()]);
    const result = renderHoidInvestigationRecommendations(request(
      plan,
      renderer,
      [assignment()],
      SINGLE_SCOPE,
      {
        status: "ready",
        revision: 7,
        reading: [{ bookId: "twok", chapter: 999999 }],
        startedBookIds: ["twok"],
      },
    ));
    expect(result).toEqual({ status: "unavailable", reason: "invalid-progress" });
    expect(render).not.toHaveBeenCalled();
  });


  it("fails closed when the injected renderer exposes a throwing accessor", () => {
    const plan = createPlan();
    const renderer = Object.defineProperty({}, "renderApprovedClaimById", {
      enumerable: true,
      get() { throw new Error("untrusted renderer accessor"); },
    });
    expect(renderHoidInvestigationRecommendations(request(
      plan,
      renderer as HoidApprovedRecommendationRenderer,
    ))).toEqual({ status: "unavailable", reason: "invalid-request" });
  });

  it("keeps the production assignment registry empty until editorial mappings are reviewed", () => {
    expect(getHoidInvestigationRecommendationRegistryStatus()).toBe("empty");
  });
});
