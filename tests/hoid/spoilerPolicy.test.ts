import { describe, expect, it } from "vitest";
import { authorizeEvidence, type EvidenceCoordinate, type ReadingPosition } from "../../src/hoid/spoilerPolicy";

const progress: ReadingPosition = {
  workId: "synthetic-work-a",
  editionId: "synthetic-edition",
  manifestRevision: "manifest-v1",
  unitOrdinal: 12,
};

const evidence = (overrides: Partial<EvidenceCoordinate> = {}): EvidenceCoordinate => ({
  evidenceId: "synthetic-evidence",
  workId: progress.workId,
  editionId: progress.editionId,
  manifestRevision: progress.manifestRevision,
  unitOrdinal: 12,
  ...overrides,
});

describe("authorizeEvidence", () => {
  it("allows evidence in the same scope at or before progress", () => {
    expect(authorizeEvidence(progress, evidence()).reason).toBe("within-progress");
    expect(authorizeEvidence(progress, evidence({ unitOrdinal: 0 })).reason).toBe("within-progress");
  });

  it("denies later evidence and mismatched work, edition, or manifest", () => {
    expect(authorizeEvidence(progress, evidence({ unitOrdinal: 13 })).reason).toBe("beyond-progress");
    expect(authorizeEvidence(progress, evidence({ workId: "synthetic-work-b" })).reason).toBe("scope-mismatch");
    expect(authorizeEvidence(progress, evidence({ editionId: "other-edition" })).reason).toBe("scope-mismatch");
    expect(authorizeEvidence(progress, evidence({ manifestRevision: "manifest-v2" })).reason).toBe("scope-mismatch");
  });

  it("fails closed on malformed coordinates", () => {
    expect(authorizeEvidence({ ...progress, unitOrdinal: -1 }, evidence()).reason).toBe("invalid-progress");
    expect(authorizeEvidence(progress, evidence({ unitOrdinal: Number.NaN })).reason).toBe("invalid-evidence");
  });

  it("contains hostile property access", () => {
    const hostileProgress = Object.defineProperty({}, "workId", {
      get() { throw new Error("synthetic hostile getter"); },
    }) as ReadingPosition;
    const hostileEvidence = Object.defineProperty({}, "evidenceId", {
      get() { throw new Error("synthetic hostile getter"); },
    }) as EvidenceCoordinate;
    expect(authorizeEvidence(hostileProgress, evidence()).reason).toBe("invalid-input");
    expect(authorizeEvidence(progress, hostileEvidence).reason).toBe("invalid-input");
  });

  it("samples accessor-backed authorization values once", () => {
    let reads = 0;
    const changingProgress = Object.defineProperty({ ...progress }, "workId", {
      get() {
        reads += 1;
        return reads === 1 ? progress.workId : "synthetic-work-b";
      },
    }) as ReadingPosition;

    expect(authorizeEvidence(changingProgress, evidence()).reason).toBe("within-progress");
    expect(reads).toBe(1);
  });
});
