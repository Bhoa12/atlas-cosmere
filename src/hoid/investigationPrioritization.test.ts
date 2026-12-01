import { describe, expect, it } from "vitest";
import { HOID_SOURCE_BIBLIOGRAPHY } from "./bibliography";
import { resolveHoidChapterIdentityInManifest } from "./chapterIdentity";
import { getHoidReadingManifest } from "./readingManifest";
import { createHoidInvestigationSession, type HoidInvestigationTurnTicket } from "./investigationSession";
import { planHoidInvestigationCoverage, type HoidInvestigationCoverageResult } from "./investigationCoverage";
import { isHoidInvestigationPriorityPlan, planHoidInvestigationGapPriorities } from "./investigationPrioritization";

const PROGRESS = "a".repeat(64);
const SCOPE = Object.freeze({
  mode: "single-work" as const,
  bookIds: Object.freeze(["tfe"]),
});

function citationForImperioFinal() {
  const manifestResult = getHoidReadingManifest("tfe");
  const work = HOID_SOURCE_BIBLIOGRAPHY.find(item => item.id === "tfe");
  if (manifestResult.status !== "ready" || !work) throw new Error("Synthetic citation fixture unavailable");
  const unit = manifestResult.manifest.units.find(item =>
    item.chapterNumber === 1 && typeof item.locatorId === "string"
  );
  if (!unit?.locatorId) throw new Error("Synthetic citation locator unavailable");
  const identity = resolveHoidChapterIdentityInManifest(manifestResult.manifest, {
    chapterNumber: 1,
    unitId: unit.id,
    locatorId: unit.locatorId,
  });
  if (identity.status !== "resolved") throw new Error("Synthetic citation identity unavailable");
  return Object.freeze({
    sourceBookId: "tfe",
    title: work.title,
    chapter: 1,
    chapterOrdinal: identity.identity.ordinal,
    chapterLabelAmbiguous: manifestResult.manifest.ambiguousChapterNumbers.includes(1),
  });
}

const CITATIONS = Object.freeze([citationForImperioFinal()]);

type TopicRecord = Readonly<{
  domain: "character-evolution" | "magic-system" | "entity-dossier" | "entity-relationship" | "entity-timeline";
  topic: string;
}>;

function createCoverage(records: readonly TopicRecord[] = []): Extract<HoidInvestigationCoverageResult, { status: "ready" }> {
  const session = createHoidInvestigationSession();
  const ticket: HoidInvestigationTurnTicket = session.begin();
  for (const item of records) {
    const accepted = session.recordCompleted(ticket, {
      subjectLabel: "Entidad sintética",
      domain: item.domain,
      topic: item.topic,
      progressRevision: 7,
      progressFingerprint: PROGRESS,
      bookScope: SCOPE,
      answerCitations: CITATIONS,
    });
    if (!accepted) throw new Error("Synthetic history fixture rejected");
  }
  const result = planHoidInvestigationCoverage({
    subjectLabel: "Entidad sintética",
    history: session.getHistory(),
    progressRevision: 7,
    progressFingerprint: PROGRESS,
    bookScope: SCOPE,
  });
  if (result.status !== "ready") throw new Error("Synthetic coverage fixture unavailable");
  return result;
}

const emptyCoverage = createCoverage();

describe("Hoid investigation gap prioritization", () => {
  it("ranks only explicitly requested gaps with stable deterministic ordering", () => {
    const result = planHoidInvestigationGapPriorities({
      subjectLabel: "Entidad sintética",
      coverage: emptyCoverage,
      interests: [
        { domain: "magic-system", topic: "cost", weight: 4 },
        { domain: "entity-dossier", topic: "overview", weight: 5 },
        { domain: "character-evolution", topic: "relationship", weight: 5 },
      ],
    });
    expect(result.status).toBe("ready");
    if (result.status !== "ready") return;
    expect(result.stage).toBe("priority-only");
    expect(result.requiresEvidenceAuthorization).toBe(true);
    expect(result.items.map(item => [item.domain, item.topic, item.score])).toEqual([
      ["character-evolution", "relationship", 520],
      ["entity-dossier", "overview", 520],
      ["magic-system", "cost", 420],
    ]);
  });

  it("does not prioritize a topic already recorded in the exact coverage scope", () => {
    const coverage = createCoverage([
      { domain: "character-evolution", topic: "knowledge" },
    ]);
    const result = planHoidInvestigationGapPriorities({
      subjectLabel: "Entidad sintética",
      coverage,
      interests: [
        { domain: "character-evolution", topic: "knowledge", weight: 5 },
        { domain: "character-evolution", topic: "relationship", weight: 2 },
      ],
    });
    expect(result.status).toBe("ready");
    if (result.status !== "ready") return;
    expect(result.items.map(item => item.topic)).toEqual(["relationship"]);
  });

  it("uses a smaller score for an explicit interest in a partially explored domain", () => {
    const coverage = createCoverage([
      { domain: "character-evolution", topic: "knowledge" },
    ]);
    const result = planHoidInvestigationGapPriorities({
      subjectLabel: "Entidad sintética",
      coverage,
      interests: [{ domain: "character-evolution", topic: "relationship", weight: 2 }],
    });
    expect(result.status).toBe("ready");
    if (result.status !== "ready") return;
    expect(result.items[0]).toMatchObject({
      domainStatus: "partial",
      score: 200,
      reasonCodes: ["explicit-interest", "domain-partial"],
    });
  });

  it("returns no priorities when no explicit interests were supplied", () => {
    const result = planHoidInvestigationGapPriorities({
      subjectLabel: "Entidad sintética",
      coverage: emptyCoverage,
      interests: [],
    });
    expect(result).toMatchObject({ status: "ready", stage: "priority-only", items: [] });
  });


  it("rejects a coverage projection produced for a different subject", () => {
    expect(planHoidInvestigationGapPriorities({
      subjectLabel: "Otra entidad",
      coverage: emptyCoverage,
      interests: [{ domain: "character-evolution", topic: "relationship", weight: 4 }],
    })).toEqual({ status: "unavailable", reason: "subject-mismatch" });
  });

  it("rejects malformed or unavailable coverage", () => {
    expect(planHoidInvestigationGapPriorities({
      subjectLabel: "Entidad sintética",
      coverage: { status: "unavailable", reason: "invalid-history" },
      interests: [],
    })).toEqual({ status: "unavailable", reason: "invalid-coverage" });

    expect(planHoidInvestigationGapPriorities({
      subjectLabel: "Entidad sintética",
      coverage: { ...emptyCoverage, progressRevision: -1 },
      interests: [],
    })).toEqual({ status: "unavailable", reason: "invalid-coverage" });
  });

  it("rejects a coverage projection whose recorded and remaining topics do not partition the taxonomy", () => {
    const forged = {
      ...emptyCoverage,
      coverage: emptyCoverage.coverage.map(item => item.domain === "character-evolution"
        ? { ...item, remainingTopics: item.remainingTopics.slice(1) }
        : item),
    };
    expect(planHoidInvestigationGapPriorities({
      subjectLabel: "Entidad sintética",
      coverage: forged,
      interests: [{ domain: "character-evolution", topic: "relationship", weight: 3 }],
    })).toEqual({ status: "unavailable", reason: "invalid-coverage" });
  });

  it("rejects unknown domains, noncanonical topics and out-of-range weights", () => {
    for (const interest of [
      { domain: "unknown", topic: "relationship", weight: 3 },
      { domain: "character-evolution", topic: "not-a-topic", weight: 3 },
      { domain: "character-evolution", topic: "relationship", weight: 6 },
      { domain: "character-evolution", topic: "relationship", weight: 0 },
    ]) {
      expect(planHoidInvestigationGapPriorities({
        subjectLabel: "Entidad sintética",
        coverage: emptyCoverage,
        interests: [interest],
      })).toEqual({ status: "unavailable", reason: "invalid-interests" });
    }
  });

  it("rejects duplicate interest signals instead of silently choosing one weight", () => {
    expect(planHoidInvestigationGapPriorities({
      subjectLabel: "Entidad sintética",
      coverage: emptyCoverage,
      interests: [
        { domain: "character-evolution", topic: "relationship", weight: 2 },
        { domain: "character-evolution", topic: "relationship", weight: 5 },
      ],
    })).toEqual({ status: "unavailable", reason: "invalid-interests" });
  });

  it("enforces the bounded output limit", () => {
    expect(planHoidInvestigationGapPriorities({
      subjectLabel: "Entidad sintética",
      coverage: emptyCoverage,
      interests: [],
      limit: 6,
    })).toEqual({ status: "unavailable", reason: "invalid-limit" });
  });

  it("returns only metadata and never projects source or narrative fields", () => {
    const result = planHoidInvestigationGapPriorities({
      subjectLabel: "Entidad sintética",
      coverage: emptyCoverage,
      interests: [{ domain: "magic-system", topic: "cost", weight: 3 }],
    });
    expect(result.status).toBe("ready");
    if (result.status !== "ready") return;
    expect(Object.keys(result)).toEqual([
      "status",
      "subjectFingerprint",
      "stage",
      "requiresEvidenceAuthorization",
      "progressRevision",
      "scopeFingerprint",
      "items",
    ]);
    expect(Object.keys(result.items[0])).toEqual([
      "domain",
      "topic",
      "interestWeight",
      "score",
      "domainStatus",
      "reasonCodes",
    ]);
    expect(JSON.stringify(result)).not.toMatch(/"citationFingerprint"|"sourceBookId"|"chapter"|"locatorId"|"displayText"|"summary"/u);
  });

  it("rejects a serialized or cloned coverage projection", () => {
    const serialized = JSON.parse(JSON.stringify(emptyCoverage));
    expect(planHoidInvestigationGapPriorities({
      subjectLabel: "Entidad sintética",
      coverage: serialized,
      interests: [{ domain: "character-evolution", topic: "relationship", weight: 4 }],
    })).toEqual({ status: "unavailable", reason: "invalid-coverage" });

    const cloned = { ...emptyCoverage };
    expect(planHoidInvestigationGapPriorities({
      subjectLabel: "Entidad sintética",
      coverage: cloned,
      interests: [{ domain: "character-evolution", topic: "relationship", weight: 4 }],
    })).toEqual({ status: "unavailable", reason: "invalid-coverage" });
  });

  it("marks only locally-created priority plans as trusted capabilities", () => {
    const result = planHoidInvestigationGapPriorities({
      subjectLabel: "Entidad sintética",
      coverage: emptyCoverage,
      interests: [{ domain: "character-evolution", topic: "relationship", weight: 4 }],
    });
    expect(isHoidInvestigationPriorityPlan(result)).toBe(true);
    expect(isHoidInvestigationPriorityPlan(JSON.parse(JSON.stringify(result)))).toBe(false);
  });

});
