import { describe, expect, it } from "vitest";
import { evaluateSpoilerScope, type SpoilerSnapshot, type SpoilerCandidate } from "./evaluateSpoilerScope";

const snapshot = (overrides: Partial<SpoilerSnapshot> = {}): SpoilerSnapshot => ({
  workId: "work-a",
  editionId: "edition-1",
  manifestRevision: "manifest-1",
  sectionIds: ["s1", "s2", "s3"],
  completedSectionOrdinal: 1,
  mode: "strict-progress",
  policyRevision: "policy-1",
  snapshotRevision: "snapshot-1",
  ...overrides,
});

const evidence = (sectionId: string, overrides: Record<string, unknown> = {}) => ({
  evidenceId: `ev-${sectionId}`,
  workId: "work-a",
  editionId: "edition-1",
  manifestRevision: "manifest-1",
  sectionId,
  ...overrides,
});

const candidate = (items: ReturnType<typeof evidence>[], metadataOnly = false): SpoilerCandidate => ({
  evidence: items,
  metadataOnly,
});

describe("evaluateSpoilerScope", () => {
  it("permits evidence at the completed-section boundary", () => {
    expect(evaluateSpoilerScope(snapshot(), candidate([evidence("s2")]))).toMatchObject({
      outcome: "permit", reason: "within-scope", snapshotRevision: "snapshot-1",
    });
  });

  it("rejects evidence after reader progress", () => {
    expect(evaluateSpoilerScope(snapshot(), candidate([evidence("s3")]))).toMatchObject({
      outcome: "reject", reason: "beyond-progress",
    });
  });

  it("abstains when evidence belongs to another edition", () => {
    expect(evaluateSpoilerScope(snapshot(), candidate([evidence("s1", { editionId: "edition-2" })]))).toMatchObject({
      outcome: "abstain", reason: "scope-mismatch",
    });
  });

  it("abstains for unknown sections and duplicate evidence IDs", () => {
    expect(evaluateSpoilerScope(snapshot(), candidate([evidence("missing")]))).toMatchObject({
      outcome: "abstain", reason: "unknown-section",
    });
    const first = evidence("s1");
    expect(evaluateSpoilerScope(snapshot(), candidate([first, { ...first, sectionId: "s2" }]))).toMatchObject({
      outcome: "abstain", reason: "invalid-input",
    });
  });

  it("permits metadata-only general guidance without narrative evidence", () => {
    expect(evaluateSpoilerScope(snapshot({ mode: "spoiler-free-general" }), candidate([], true))).toMatchObject({
      outcome: "permit", reason: "within-scope",
    });
  });

  it("abstains rather than throwing on hostile proxy input", () => {
    const hostile = new Proxy({}, { ownKeys() { throw new Error("trap"); } });
    expect(() => evaluateSpoilerScope(hostile, candidate([evidence("s1")]))).not.toThrow();
    expect(evaluateSpoilerScope(hostile, candidate([evidence("s1")]))).toMatchObject({
      outcome: "abstain", reason: "invalid-input",
    });
  });

  it("rejects evidence outside an explicitly authorized range even when completed", () => {
    const scoped = snapshot({
      mode: "user-authorized-range",
      authorizedRange: {
        workId: "work-a",
        editionId: "edition-1",
        manifestRevision: "manifest-1",
        startOrdinal: 0,
        endOrdinal: 0,
      },
    });
    expect(evaluateSpoilerScope(scoped, candidate([evidence("s2")]))).toMatchObject({
      outcome: "reject", reason: "beyond-progress",
    });
  });
});
