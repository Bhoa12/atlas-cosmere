import { describe, expect, it } from "vitest";
import {
  createHoidExactApprovedClaimAttestation,
  type HoidExactApprovedClaim,
  type HoidExactEvidenceRecord,
} from "./exactUnitClaimIntegrity";
import { createHoidChapterReference } from "./chapterReference";
import type { HoidExactUnitEvidencePolicy } from "./unitEvidenceAuthorizationV2";
import {
  reviewHoidEpistemicEvidenceBalance,
  type HoidEvidenceBalanceReviewerSubmission,
} from "./epistemicEvidenceBalanceReview";

function reference(bookId: string, chapterNumber: number) {
  const result = createHoidChapterReference(bookId, { chapterNumber });
  if (result.status !== "ready") throw new Error("Synthetic chapter reference unavailable");
  return result.reference;
}

const evidence: readonly HoidExactEvidenceRecord[] = Object.freeze([
  Object.freeze({
    id: "evidence.alpha",
    aliases: Object.freeze(["Entidad Alfa"]),
    kind: "character" as const,
    provenance: "verified" as const,
    summary: "Resumen editorial original y sintético de la evidencia alfa.",
  }),
  Object.freeze({
    id: "evidence.beta",
    aliases: Object.freeze(["Entidad Beta"]),
    kind: "character" as const,
    provenance: "verified" as const,
    summary: "Resumen editorial original y sintético de la evidencia beta.",
  }),
]);

const policies: readonly HoidExactUnitEvidencePolicy[] = Object.freeze(
  evidence.map(item => Object.freeze({
    schemaVersion: 2 as const,
    evidenceId: item.id,
    source: reference("twok", 2),
    firstSafeAppearance: reference("twok", 2),
    unlock: reference("twok", 3),
  })),
);

const core = Object.freeze({
  id: "claim.balance",
  text: "Afirmación editorial sintética para probar la revisión equilibrada.",
  intent: "explain" as const,
  evidenceIds: Object.freeze(["evidence.alpha", "evidence.beta"]),
  assertionKind: "theory" as const,
});

const originalReviewer = Object.freeze({
  reviewerId: "editorial-reviewer",
  reviewedAt: "2026-11-24T18:10:00.000Z",
});

const attestation = createHoidExactApprovedClaimAttestation(
  core,
  evidence,
  policies,
  originalReviewer,
);
if (attestation.status !== "valid") throw new Error("Synthetic exact-unit attestation failed");

const claim: HoidExactApprovedClaim = Object.freeze({
  ...core,
  integrity: attestation.integrity,
  review: attestation.review,
});

function review(
  reviewerId: string,
  roles: readonly ("supports" | "challenges" | "context")[],
  counterevidenceSearch: "completed" | "not-completed" = "completed",
): HoidEvidenceBalanceReviewerSubmission {
  return Object.freeze({
    schemaVersion: 1,
    reviewerId,
    reviewedAt: "2026-11-25T18:10:00.000Z",
    claimSha256: claim.integrity.claimSha256,
    evidenceSha256: claim.integrity.evidenceSha256,
    counterevidenceSearch,
    entries: Object.freeze(evidence.map((item, index) => Object.freeze({
      evidenceId: item.id,
      role: roles[index],
      rationale: "Justificación editorial original y sintética para la revisión.",
    }))),
  });
}

function run(
  first: HoidEvidenceBalanceReviewerSubmission,
  second: HoidEvidenceBalanceReviewerSubmission,
  claimInput: unknown = claim,
) {
  return reviewHoidEpistemicEvidenceBalance({
    claim: claimInput as HoidExactApprovedClaim,
    evidence,
    policies,
    reviews: Object.freeze([first, second]),
  });
}

describe("Hoid epistemic evidence balance review", () => {
  it("requires two independent reviewers to agree on every exact evidence item", () => {
    const result = run(
      review("reviewer-a", ["supports", "challenges"]),
      review("reviewer-b", ["supports", "challenges"]),
    );
    expect(result.status).toBe("consensus");
    if (result.status !== "consensus") return;
    expect(result.counts).toEqual({ supports: 1, challenges: 1, context: 0 });
    expect(result.reviewerCount).toBe(2);
    expect(result.counterevidenceSearchCompleted).toBe(true);
    expect(result.epistemicKind).toBe("editorial-theory");
    expect(result.note).toContain("no confirma una teoría");
    expect(result.providerEgress).toBe("none");
    expect(result.authorizationEffect).toBe("none");
    expect(result.spoilerUnlockEffect).toBe("none");
    expect(result.productionAuthority).toBe("none");
  });

  it("withholds aggregate counts when reviewers disagree about an evidence role", () => {
    const result = run(
      review("reviewer-a", ["supports", "challenges"]),
      review("reviewer-b", ["supports", "supports"]),
    );
    expect(result.status).toBe("disputed");
    if (result.status !== "disputed") return;
    expect(result.disputedEvidenceCount).toBe(1);
    expect("counts" in result).toBe(false);
  });

  it("does not claim a counterevidence search is complete when either reviewer says otherwise", () => {
    const result = run(
      review("reviewer-a", ["supports", "context"], "completed"),
      review("reviewer-b", ["supports", "context"], "not-completed"),
    );
    expect(result.status).toBe("incomplete");
    if (result.status !== "incomplete") return;
    expect(result.reason).toBe("counterevidence-search-not-completed");
  });

  it("rejects duplicate reviewer identities", () => {
    const result = run(
      review("reviewer-a", ["supports", "challenges"]),
      review("reviewer-a", ["supports", "challenges"]),
    );
    expect(result).toMatchObject({ status: "invalid", reason: "reviewer-not-independent" });
  });

  it("rejects a reviewer who already approved the underlying claim", () => {
    const result = run(
      review("editorial-reviewer", ["supports", "challenges"]),
      review("reviewer-b", ["supports", "challenges"]),
    );
    expect(result).toMatchObject({ status: "invalid", reason: "invalid-review" });
  });

  it("rejects a review whose digest no longer matches the approved claim", () => {
    const first = review("reviewer-a", ["supports", "challenges"]);
    const tampered = Object.freeze({ ...first, claimSha256: "f".repeat(64) });
    const result = run(tampered, review("reviewer-b", ["supports", "challenges"]));
    expect(result).toMatchObject({ status: "invalid", reason: "invalid-review" });
  });

  it("rejects missing, duplicate, or foreign evidence coverage", () => {
    const first = review("reviewer-a", ["supports", "challenges"]);
    const missing = Object.freeze({ ...review("reviewer-b", ["supports", "challenges"]), entries: Object.freeze([]) });
    expect(run(first, missing)).toMatchObject({ status: "invalid", reason: "invalid-review" });

    const duplicate = Object.freeze({
      ...review("reviewer-b", ["supports", "challenges"]),
      entries: Object.freeze([
        Object.freeze({
          evidenceId: "evidence.alpha",
          role: "supports" as const,
          rationale: "Justificación original y sintética.",
        }),
        Object.freeze({
          evidenceId: "evidence.alpha",
          role: "challenges" as const,
          rationale: "Otra justificación original y sintética.",
        }),
      ]),
    });
    expect(run(first, duplicate)).toMatchObject({ status: "invalid", reason: "invalid-review" });

    const foreign = Object.freeze({
      ...review("reviewer-b", ["supports", "challenges"]),
      entries: Object.freeze([
        Object.freeze({
          evidenceId: "evidence.alpha",
          role: "supports" as const,
          rationale: "Justificación original y sintética.",
        }),
        Object.freeze({
          evidenceId: "evidence.foreign",
          role: "context" as const,
          rationale: "Justificación original y sintética.",
        }),
      ]),
    });
    expect(run(first, foreign)).toMatchObject({ status: "invalid", reason: "invalid-review" });
  });

  it("rejects non-canonical or malformed reviewer rationale", () => {
    const first = review("reviewer-a", ["supports", "challenges"]);
    const second = review("reviewer-b", ["supports", "challenges"]);
    const entries = second.entries.map((entry, index) => index === 0
      ? Object.freeze({ ...entry, rationale: "Indicio engañoso \u202Etexto" })
      : entry);
    const malformed = Object.freeze({ ...second, entries: Object.freeze(entries) });
    expect(run(first, malformed)).toMatchObject({ status: "invalid", reason: "invalid-review" });
  });

  it("rejects accessor-backed reviewer objects without invoking their getters", () => {
    const first = review("reviewer-a", ["supports", "challenges"]);
    const second = review("reviewer-b", ["supports", "challenges"]);
    let invoked = false;
    const accessorReview = Object.defineProperty({}, "schemaVersion", {
      enumerable: true,
      get() {
        invoked = true;
        return 1;
      },
    });
    const result = run(first, accessorReview as unknown as HoidEvidenceBalanceReviewerSubmission);
    expect(result).toMatchObject({ status: "invalid", reason: "invalid-review" });
    expect(invoked).toBe(false);
    expect(second.reviewerId).toBe("reviewer-b");
  });

  it("rejects a tampered approved claim before producing a balance", () => {
    const tampered = Object.freeze({
      ...claim,
      text: "Texto modificado después de la aprobación.",
    });
    const result = run(
      review("reviewer-a", ["supports", "challenges"]),
      review("reviewer-b", ["supports", "challenges"]),
      tampered,
    );
    expect(result).toMatchObject({ status: "invalid", reason: "invalid-approved-claim" });
  });

  it("does not expose claim prose, evidence IDs, reviewer rationales or source locators", () => {
    const result = run(
      review("reviewer-a", ["supports", "challenges"]),
      review("reviewer-b", ["supports", "challenges"]),
    );
    const serialized = JSON.stringify(result);
    expect(serialized).not.toContain("Afirmación editorial sintética");
    expect(serialized).not.toContain("evidence.alpha");
    expect(serialized).not.toContain("evidence.beta");
    expect(serialized).not.toContain("Justificación editorial");
    expect(serialized).not.toContain("locatorId");
    expect(serialized).not.toContain("chapterNumber");
  });

  it("records absence of contrary indicators only as a bounded statement about the reviewed set", () => {
    const result = run(
      review("reviewer-a", ["supports", "context"]),
      review("reviewer-b", ["supports", "context"]),
    );
    expect(result.status).toBe("consensus");
    if (result.status !== "consensus") return;
    expect(result.counts.challenges).toBe(0);
    expect(result.note).toContain("en el conjunto examinado");
    expect(result.note).toContain("no demuestra que no existan");
  });
});
