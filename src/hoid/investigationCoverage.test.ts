import { describe, expect, it } from "vitest";
import { HOID_SOURCE_BIBLIOGRAPHY } from "./bibliography";
import { resolveHoidChapterIdentityInManifest } from "./chapterIdentity";
import { getHoidReadingManifest } from "./readingManifest";
import {
  createHoidInvestigationSession,
  type HoidInvestigationTurnTicket,
} from "./investigationSession";
import {
  getHoidInvestigationTopics,
  HOID_INVESTIGATION_DOMAINS,
} from "./investigationDomainTopics";
import { planHoidInvestigationCoverage } from "./investigationCoverage";

const PROGRESS_A = "a".repeat(64);
const PROGRESS_B = "b".repeat(64);
const SINGLE_SCOPE = Object.freeze({ mode: "single-work" as const, bookIds: Object.freeze(["tfe"]) });
const CROSS_SCOPE = Object.freeze({ mode: "cross-work" as const, bookIds: Object.freeze(["tfe", "twok"]) });

function citationFor(bookId = "tfe") {
  const manifestResult = getHoidReadingManifest(bookId);
  const work = HOID_SOURCE_BIBLIOGRAPHY.find(item => item.id === bookId);
  if (manifestResult.status !== "ready" || !work) throw new Error("Coverage citation fixture unavailable");
  const unit = manifestResult.manifest.units.find(item => item.chapterNumber === 1 && typeof item.locatorId === "string");
  if (!unit?.locatorId) throw new Error("Coverage citation locator unavailable");
  const identity = resolveHoidChapterIdentityInManifest(manifestResult.manifest, {
    chapterNumber: 1,
    unitId: unit.id,
    locatorId: unit.locatorId,
  });
  if (identity.status !== "resolved") throw new Error("Coverage citation identity unavailable");
  return Object.freeze({
    sourceBookId: bookId,
    title: work.title,
    chapter: 1,
    chapterOrdinal: identity.identity.ordinal,
    chapterLabelAmbiguous: manifestResult.manifest.ambiguousChapterNumbers.includes(1),
  });
}

const CITATIONS = Object.freeze([citationFor()]);

function record(
  session: ReturnType<typeof createHoidInvestigationSession>,
  ticket: HoidInvestigationTurnTicket,
  subjectLabel: string,
  domain: "character-evolution" | "magic-system" | "entity-dossier" | "entity-relationship" | "entity-timeline",
  topic: string,
  overrides: Record<string, unknown> = {},
) {
  return session.recordCompleted(ticket, {
    subjectLabel,
    domain,
    topic,
    progressRevision: 7,
    progressFingerprint: PROGRESS_A,
    bookScope: SINGLE_SCOPE,
    answerCitations: CITATIONS,
    ...overrides,
  });
}

function plan(
  session: ReturnType<typeof createHoidInvestigationSession>,
  subjectLabel = "Personaje Alfa",
  overrides: Record<string, unknown> = {},
) {
  return planHoidInvestigationCoverage({
    subjectLabel,
    history: session.getHistory(),
    progressRevision: 7,
    progressFingerprint: PROGRESS_A,
    bookScope: SINGLE_SCOPE,
    ...overrides,
  });
}

describe("Hoid investigation topic coverage", () => {
  it("reports partial coverage and remaining dimensions for one subject", () => {
    const session = createHoidInvestigationSession();
    const ticket = session.begin();
    expect(record(session, ticket, "Personaje Alfa", "character-evolution", "knowledge")).toBe(true);
    expect(record(session, ticket, "Personaje Alfa", "character-evolution", "capability")).toBe(true);

    const result = plan(session);
    expect(result.status).toBe("ready");
    if (result.status !== "ready") return;
    const character = result.coverage.find(item => item.domain === "character-evolution");
    expect(character).toEqual({
      domain: "character-evolution",
      recordedTopics: ["knowledge", "capability"],
      remainingTopics: ["perspective", "affiliation", "relationship", "status", "motivation", "cause"],
      status: "partial",
      recordedCount: 2,
      topicCount: 8,
    });
  });

  it("marks a domain explored only when every canonical topic was recorded", () => {
    const session = createHoidInvestigationSession();
    const ticket = session.begin();
    for (const topic of getHoidInvestigationTopics("magic-system")) {
      expect(record(session, ticket, "Sistema Alfa", "magic-system", topic)).toBe(true);
    }
    const result = plan(session, "Sistema Alfa");
    expect(result.status).toBe("ready");
    if (result.status !== "ready") return;
    const magic = result.coverage.find(item => item.domain === "magic-system");
    expect(magic?.status).toBe("explored");
    expect(magic?.recordedCount).toBe(7);
    expect(magic?.remainingTopics).toEqual([]);
  });

  it("reports every domain as unexplored when no investigations were completed", () => {
    const result = plan(createHoidInvestigationSession());
    expect(result.status).toBe("ready");
    if (result.status !== "ready") return;
    expect(result.coverage).toHaveLength(HOID_INVESTIGATION_DOMAINS.length);
    expect(result.coverage.every(item => item.status === "unexplored" && item.recordedCount === 0)).toBe(true);
  });

  it("does not mix another subject's completed topics into the requested subject", () => {
    const session = createHoidInvestigationSession();
    const ticket = session.begin();
    expect(record(session, ticket, "Personaje Beta", "character-evolution", "knowledge")).toBe(true);
    const result = plan(session, "Personaje Alfa");
    expect(result.status).toBe("ready");
    if (result.status !== "ready") return;
    expect(result.coverage.find(item => item.domain === "character-evolution")?.status).toBe("unexplored");
  });

  it("ignores completed topics from another progress revision, fingerprint or book scope", () => {
    const session = createHoidInvestigationSession();
    const ticket = session.begin();
    expect(record(session, ticket, "Personaje Alfa", "character-evolution", "knowledge", {
      progressRevision: 6,
    })).toBe(true);
    expect(record(session, ticket, "Personaje Alfa", "character-evolution", "capability", {
      progressFingerprint: PROGRESS_B,
    })).toBe(true);
    expect(record(session, ticket, "Personaje Alfa", "character-evolution", "relationship", {
      bookScope: CROSS_SCOPE,
    })).toBe(true);

    const result = plan(session);
    expect(result.status).toBe("ready");
    if (result.status !== "ready") return;
    expect(result.coverage.find(item => item.domain === "character-evolution")?.status).toBe("unexplored");
  });

  it("rejects serialized history even when all metadata fields are preserved", () => {
    const session = createHoidInvestigationSession();
    const ticket = session.begin();
    expect(record(session, ticket, "Personaje Alfa", "character-evolution", "knowledge")).toBe(true);
    const serialized = JSON.parse(JSON.stringify(session.getHistory()));
    expect(planHoidInvestigationCoverage({
      subjectLabel: "Personaje Alfa",
      history: serialized,
      progressRevision: 7,
      progressFingerprint: PROGRESS_A,
      bookScope: SINGLE_SCOPE,
    })).toEqual({ status: "unavailable", reason: "invalid-history" });
  });

  it("rejects structurally forged history entries", () => {
    const session = createHoidInvestigationSession();
    const ticket = session.begin();
    expect(record(session, ticket, "Personaje Alfa", "character-evolution", "knowledge")).toBe(true);
    const original = session.getHistory()[0];
    const forged = { ...original };
    expect(planHoidInvestigationCoverage({
      subjectLabel: "Personaje Alfa",
      history: [forged],
      progressRevision: 7,
      progressFingerprint: PROGRESS_A,
      bookScope: SINGLE_SCOPE,
    })).toEqual({ status: "unavailable", reason: "invalid-history" });
  });

  it("does not disclose subject labels, work IDs or citation metadata in the projection", () => {
    const session = createHoidInvestigationSession();
    const ticket = session.begin();
    expect(record(session, ticket, "Personaje Alfa", "character-evolution", "knowledge")).toBe(true);
    const serialized = JSON.stringify(plan(session));
    expect(serialized).not.toContain("Personaje Alfa");
    expect(serialized).not.toContain("tfe");
    expect(serialized).not.toContain("citationFingerprint");
    expect(serialized).not.toContain("chapterOrdinal");
  });

  it("fails closed for malformed subjects, progress and scopes", () => {
    const session = createHoidInvestigationSession();
    const history = session.getHistory();
    expect(planHoidInvestigationCoverage({
      subjectLabel: " ",
      history,
      progressRevision: 7,
      progressFingerprint: PROGRESS_A,
      bookScope: SINGLE_SCOPE,
    })).toEqual({ status: "unavailable", reason: "invalid-subject" });
    expect(planHoidInvestigationCoverage({
      subjectLabel: "Personaje Alfa",
      history,
      progressRevision: -1,
      progressFingerprint: PROGRESS_A,
      bookScope: SINGLE_SCOPE,
    })).toEqual({ status: "unavailable", reason: "invalid-progress" });
    expect(planHoidInvestigationCoverage({
      subjectLabel: "Personaje Alfa",
      history,
      progressRevision: 7,
      progressFingerprint: "not-a-hash",
      bookScope: SINGLE_SCOPE,
    })).toEqual({ status: "unavailable", reason: "invalid-progress" });
    expect(planHoidInvestigationCoverage({
      subjectLabel: "Personaje Alfa",
      history,
      progressRevision: 7,
      progressFingerprint: PROGRESS_A,
      bookScope: { mode: "single-work", bookIds: ["unknown-work"] },
    })).toEqual({ status: "unavailable", reason: "invalid-scope" });
  });
});
