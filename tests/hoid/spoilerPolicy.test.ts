import { authorizeEvidence, type EvidenceCoordinate, type ReadingPosition } from "../../src/hoid/spoilerPolicy";

const progress: ReadingPosition = {
  workId: "mistborn-final-empire",
  editionId: "es-es",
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

function expectReason(
  actual: ReturnType<typeof authorizeEvidence>,
  reason: string,
): void {
  if (actual.reason !== reason) {
    throw new Error(`Expected ${reason}, received ${actual.reason}`);
  }
}

// Same scope and at/before progress is allowed.
expectReason(authorizeEvidence(progress, evidence()), "within-progress");
expectReason(authorizeEvidence(progress, evidence({ unitOrdinal: 0 })), "within-progress");

// Later evidence and cross-work/edition/manifest evidence are denied.
expectReason(authorizeEvidence(progress, evidence({ unitOrdinal: 13 })), "beyond-progress");
expectReason(authorizeEvidence(progress, evidence({ workId: "well-of-ascension" })), "scope-mismatch");
expectReason(authorizeEvidence(progress, evidence({ editionId: "en-us" })), "scope-mismatch");
expectReason(authorizeEvidence(progress, evidence({ manifestRevision: "manifest-v2" })), "scope-mismatch");

// Malformed coordinates fail closed.
expectReason(
  authorizeEvidence({ ...progress, unitOrdinal: -1 }, evidence()),
  "invalid-progress",
);
expectReason(
  authorizeEvidence(progress, evidence({ unitOrdinal: Number.NaN })),
  "invalid-evidence",
);

// Hostile property access must not escape the authorization boundary.
const hostileProgress = Object.defineProperty({}, "workId", {
  get() { throw new Error("synthetic hostile getter"); },
}) as ReadingPosition;
expectReason(authorizeEvidence(hostileProgress, evidence()), "invalid-input");

const hostileEvidence = Object.defineProperty({}, "evidenceId", {
  get() { throw new Error("synthetic hostile getter"); },
}) as EvidenceCoordinate;
expectReason(authorizeEvidence(progress, hostileEvidence), "invalid-input");


// Accessors are sampled once: validation and comparison use the same snapshot.
let workIdReads = 0;
const changingProgress = Object.defineProperty({ ...progress }, "workId", {
  get() {
    workIdReads += 1;
    return workIdReads === 1 ? progress.workId : "well-of-ascension";
  },
}) as ReadingPosition;
expectReason(authorizeEvidence(changingProgress, evidence()), "within-progress");
if (workIdReads !== 1) {
  throw new Error(`Expected workId to be read once, received ${workIdReads}`);
}
