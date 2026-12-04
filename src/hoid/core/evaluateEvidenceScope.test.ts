import { describe, expect, it } from "vitest";
import { evaluateEvidenceScope } from "./evaluateEvidenceScope";

const auth = [
  { workId: "work-a", editionId: "ed-a", manifestRevision: "m1", authorizedThrough: 4 },
  { workId: "work-b", editionId: "ed-b", manifestRevision: "m7", authorizedThrough: 1 },
];
const ev = (overrides: Record<string, unknown> = {}) => ({
  id: "e1", workId: "work-a", editionId: "ed-a", manifestRevision: "m1",
  sectionOrdinal: 4, provenanceVerified: true, ...overrides,
});

describe("evaluateEvidenceScope", () => {
  it("allows evidence at each work's own authorized boundary", () => {
    expect(evaluateEvidenceScope(auth, [ev(), ev({ id: "e2", workId: "work-b",
      editionId: "ed-b", manifestRevision: "m7", sectionOrdinal: 1 })]))
      .toEqual({ allowed: true, evidenceIds: ["e1", "e2"] });
  });
  it("rejects an empty evidence set instead of authorizing an unsupported answer", () => {
    expect(evaluateEvidenceScope(auth, []))
      .toEqual({ allowed: false, reason: "empty-evidence" });
    expect(evaluateEvidenceScope([], []))
      .toEqual({ allowed: false, reason: "empty-evidence" });
  });
  it("rejects a later section even when reading progress might be higher", () => {
    expect(evaluateEvidenceScope(auth, [ev({ sectionOrdinal: 5 })]))
      .toEqual({ allowed: false, reason: "outside-authorized-range" });
  });
  it("rejects cross-work leakage without a separate authorization", () => {
    expect(evaluateEvidenceScope(auth.slice(0, 1), [ev({ workId: "work-b" })]))
      .toEqual({ allowed: false, reason: "unauthorized-work" });
  });
  it("rejects edition and manifest drift", () => {
    expect(evaluateEvidenceScope(auth, [ev({ editionId: "ed-old" })]))
      .toEqual({ allowed: false, reason: "edition-mismatch" });
    expect(evaluateEvidenceScope(auth, [ev({ manifestRevision: "m-old" })]))
      .toEqual({ allowed: false, reason: "manifest-mismatch" });
  });
  it("fails closed on unverified provenance and duplicate authorizations", () => {
    expect(evaluateEvidenceScope(auth, [ev({ provenanceVerified: false })]))
      .toEqual({ allowed: false, reason: "unverified-provenance" });
    expect(evaluateEvidenceScope([auth[0], auth[0]], [ev()]))
      .toEqual({ allowed: false, reason: "duplicate-authorization" });
  });
  it("converts throwing getters on hostile evidence into invalid-input", () => {
    const hostile = new Proxy(ev(), {
      get(target, property, receiver) {
        if (property === "workId") throw new Error("hostile getter");
        return Reflect.get(target, property, receiver);
      },
    });
    expect(evaluateEvidenceScope(auth, [hostile]))
      .toEqual({ allowed: false, reason: "invalid-input" });
  });
});
