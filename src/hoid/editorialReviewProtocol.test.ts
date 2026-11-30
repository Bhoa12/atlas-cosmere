import { describe, expect, it, vi } from "vitest";
import {
  HOID_EDITORIAL_DRAFTS,
  type HoidEditorialDraft,
} from "./editorialDrafts";
import {
  canonicalHoidEditorialReviewSigningPayload,
  evaluateHoidEditorialReviewQuorum,
  HOID_EDITORIAL_REVIEW_POLICY_ID,
  type HoidEditorialReviewAttestation,
  type HoidEditorialReviewTrustPort,
  type HoidEditorialVerifiedReviewer,
} from "./editorialReviewProtocol";

const draft = HOID_EDITORIAL_DRAFTS[0] as HoidEditorialDraft;
const now = 1_800_000_000_000;
const options = Object.freeze({ now, draftAuthorPrincipalId: "editor:author", reviewRoundId: "round.2026.11.30.a1b2c3d4" });

function attestation(
  id: string,
  keyId: string,
  decision: "approve" | "reject" = "approve",
  overrides: Record<string, unknown> = {},
) {
  return {
    schemaVersion: 2,
    policyId: HOID_EDITORIAL_REVIEW_POLICY_ID,
    attestationId: id,
    reviewRoundId: options.reviewRoundId,
    draftId: draft.id,
    summarySha256: draft.summaryIntegrity.sha256,
    sourceIntegrity: {
      editionId: draft.sourceIntegrity.editionId,
      navigationSha256: draft.sourceIntegrity.navigationSha256,
      documentSha256: draft.sourceIntegrity.documentSha256,
    },
    reviewerKeyId: keyId,
    decision,
    issuedAt: now - 1_000,
    expiresAt: now + 60 * 60 * 1_000,
    signature: "A".repeat(86),
    ...overrides,
  };
}

function reviewer(principalId: string, independenceDomain: string): HoidEditorialVerifiedReviewer {
  return Object.freeze({
    principalId,
    independenceDomain,
    canApproveEditorial: true,
  });
}

function trustPort(
  identities: Readonly<Record<string, HoidEditorialVerifiedReviewer | null>>,
): HoidEditorialReviewTrustPort {
  return {
    verify: vi.fn(async (value: HoidEditorialReviewAttestation) =>
      identities[value.reviewerKeyId] ?? null,
    ),
    consumeBatch: vi.fn(async () => true),
  };
}

describe("Hoid provider-neutral editorial review protocol", () => {
  it("creates a deterministic signing payload without including the signature", () => {
    const value = attestation("review.one", "key-one");
    const payload = canonicalHoidEditorialReviewSigningPayload(value);
    expect(payload).not.toBeNull();
    expect(payload).not.toContain(value.signature);
    expect(payload).toContain('"policyId":"hoid-editorial-review-v2"');
    expect(payload).toContain('"reviewRoundId":"round.2026.11.30.a1b2c3d4"');
    expect(payload).toContain(draft.summaryIntegrity.sha256);
  });

  it("keeps an empty review packet pending", async () => {
    const result = await evaluateHoidEditorialReviewQuorum(draft, [], null, options);
    expect(result).toMatchObject({
      status: "pending",
      reason: "quorum-not-reached",
      approvalCount: 0,
      independentReviewerCount: 0,
      requiredApprovals: 2,
    });
  });

  it("does not approve a draft with only one valid reviewer", async () => {
    const port = trustPort({ "key-one": reviewer("reviewer:one", "editorial:alpha") });
    const result = await evaluateHoidEditorialReviewQuorum(
      draft,
      [attestation("review.one", "key-one")],
      port,
      options,
    );
    expect(result).toMatchObject({ status: "pending", reason: "quorum-not-reached", approvalCount: 1 });
    expect(port.consumeBatch).not.toHaveBeenCalled();
  });

  it("requires two distinct principals from two independent domains", async () => {
    const port = trustPort({
      "key-one": reviewer("reviewer:one", "editorial:alpha"),
      "key-two": reviewer("reviewer:two", "editorial:beta"),
    });
    const result = await evaluateHoidEditorialReviewQuorum(
      draft,
      [attestation("review.one", "key-one"), attestation("review.two", "key-two")],
      port,
      options,
    );
    expect(result).toMatchObject({
      status: "approved-for-editorial-promotion",
      approvalCount: 2,
      independentReviewerCount: 2,
      requiredApprovals: 2,
    });
    expect(JSON.stringify(result)).not.toContain(draft.summary);
  });

  it("does not count two reviewers from the same independence domain as a quorum", async () => {
    const port = trustPort({
      "key-one": reviewer("reviewer:one", "editorial:alpha"),
      "key-two": reviewer("reviewer:two", "editorial:alpha"),
    });
    const result = await evaluateHoidEditorialReviewQuorum(
      draft,
      [attestation("review.one", "key-one"), attestation("review.two", "key-two")],
      port,
      options,
    );
    expect(result).toMatchObject({
      status: "pending",
      reason: "independent-quorum-not-reached",
      approvalCount: 2,
      independentReviewerCount: 1,
    });
    expect(port.consumeBatch).not.toHaveBeenCalled();
  });

  it("treats a verified rejection as a veto", async () => {
    const port = trustPort({
      "key-one": reviewer("reviewer:one", "editorial:alpha"),
      "key-two": reviewer("reviewer:two", "editorial:beta"),
    });
    const result = await evaluateHoidEditorialReviewQuorum(
      draft,
      [attestation("review.one", "key-one"), attestation("review.two", "key-two", "reject")],
      port,
      options,
    );
    expect(result).toMatchObject({ status: "rejected", reason: "reviewer-rejected" });
    expect(port.consumeBatch).toHaveBeenCalledTimes(1);
  });

  it("binds every attestation to the exact summary digest", async () => {
    const port = trustPort({ "key-one": reviewer("reviewer:one", "editorial:alpha") });
    const result = await evaluateHoidEditorialReviewQuorum(
      draft,
      [attestation("review.one", "key-one", "approve", { summarySha256: "f".repeat(64) })],
      port,
      options,
    );
    expect(result).toEqual({ status: "invalid", reason: "draft-binding-mismatch" });
    expect(port.verify).not.toHaveBeenCalled();
    expect(port.consumeBatch).not.toHaveBeenCalled();
  });

  it("binds every attestation to the exact edition and source-document digest", async () => {
    const port = trustPort({ "key-one": reviewer("reviewer:one", "editorial:alpha") });
    const value = attestation("review.one", "key-one", "approve", {
      sourceIntegrity: { ...draft.sourceIntegrity, documentSha256: "e".repeat(64) },
    });
    const result = await evaluateHoidEditorialReviewQuorum(draft, [value], port, options);
    expect(result).toEqual({ status: "invalid", reason: "draft-binding-mismatch" });
    expect(port.verify).not.toHaveBeenCalled();
    expect(port.consumeBatch).not.toHaveBeenCalled();
  });

  it("rejects expired and future-dated attestations", async () => {
    const port = trustPort({ "key-one": reviewer("reviewer:one", "editorial:alpha") });
    const expired = await evaluateHoidEditorialReviewQuorum(
      draft,
      [attestation("review.expired", "key-one", "approve", { expiresAt: now })],
      port,
      options,
    );
    const future = await evaluateHoidEditorialReviewQuorum(
      draft,
      [attestation("review.future", "key-one", "approve", { issuedAt: now + 1 })],
      port,
      options,
    );
    expect(expired).toEqual({ status: "invalid", reason: "stale-attestation" });
    expect(future).toEqual({ status: "invalid", reason: "future-attestation" });
  });

  it("prevents the draft author from reviewing their own work", async () => {
    const port = trustPort({ "key-one": reviewer("editor:author", "editorial:alpha") });
    const result = await evaluateHoidEditorialReviewQuorum(
      draft,
      [attestation("review.author", "key-one")],
      port,
      options,
    );
    expect(result).toEqual({ status: "invalid", reason: "author-cannot-review" });
  });

  it("rejects duplicate reviewer principals even when they use different keys", async () => {
    const port = trustPort({
      "key-one": reviewer("reviewer:one", "editorial:alpha"),
      "key-two": reviewer("reviewer:one", "editorial:beta"),
    });
    const result = await evaluateHoidEditorialReviewQuorum(
      draft,
      [attestation("review.one", "key-one"), attestation("review.two", "key-two")],
      port,
      options,
    );
    expect(result).toEqual({ status: "invalid", reason: "duplicate-reviewer" });
  });

  it("abstains when the trust port is unavailable or fails", async () => {
    const value = [attestation("review.one", "key-one")];
    const missing = await evaluateHoidEditorialReviewQuorum(draft, value, null, options);
    const failed = await evaluateHoidEditorialReviewQuorum(
      draft,
      value,
      { verify: async () => { throw new Error("offline"); }, consumeBatch: async () => true },
      options,
    );
    expect(missing).toEqual({ status: "unavailable", reason: "trust-port-unavailable" });
    expect(failed).toEqual({ status: "unavailable", reason: "trust-port-failed" });
  });

  it("rejects malformed, sparse and oversized attestation batches", async () => {
    const sparse = new Array(1);
    const malformed = attestation("review.bad", "key-one", "approve", { unexpected: true });
    const oversized = Array.from({ length: 17 }, (_, index) =>
      attestation("review." + String(index), "key-" + String(index)),
    );
    expect(await evaluateHoidEditorialReviewQuorum(draft, sparse, null, options))
      .toEqual({ status: "invalid", reason: "invalid-attestation-batch" });
    expect(await evaluateHoidEditorialReviewQuorum(draft, [malformed], null, options))
      .toEqual({ status: "invalid", reason: "invalid-attestation" });
    expect(await evaluateHoidEditorialReviewQuorum(draft, oversized, null, options))
      .toEqual({ status: "invalid", reason: "invalid-attestation-batch" });
  });

  it("rejects duplicate attestation IDs and key IDs", async () => {
    const sameId = [
      attestation("review.same", "key-one"),
      attestation("review.same", "key-two"),
    ];
    const sameKey = [
      attestation("review.one", "key-one"),
      attestation("review.two", "key-one"),
    ];
    expect(await evaluateHoidEditorialReviewQuorum(draft, sameId, null, options))
      .toEqual({ status: "invalid", reason: "duplicate-attestation" });
    expect(await evaluateHoidEditorialReviewQuorum(draft, sameKey, null, options))
      .toEqual({ status: "invalid", reason: "duplicate-attestation" });
  });

  it("returns cancelled without calling the trust port", async () => {
    const controller = new AbortController();
    controller.abort();
    const port = trustPort({ "key-one": reviewer("reviewer:one", "editorial:alpha") });
    const result = await evaluateHoidEditorialReviewQuorum(
      draft,
      [attestation("review.cancelled", "key-one")],
      port,
      { ...options, signal: controller.signal },
    );
    expect(result).toEqual({ status: "unavailable", reason: "cancelled" });
    expect(port.verify).not.toHaveBeenCalled();
    expect(port.consumeBatch).not.toHaveBeenCalled();
  });

  it("binds the signed attestation to the active review round", async () => {
    const port = trustPort({ "key-one": reviewer("reviewer:one", "editorial:alpha") });
    const result = await evaluateHoidEditorialReviewQuorum(
      draft,
      [attestation("review.old-round", "key-one", "approve", { reviewRoundId: "round.previous" })],
      port,
      options,
    );
    expect(result).toEqual({ status: "invalid", reason: "review-round-mismatch" });
    expect(port.verify).not.toHaveBeenCalled();
    expect(port.consumeBatch).not.toHaveBeenCalled();
  });

  it("atomically consumes the complete verified batch exactly once", async () => {
    const port = trustPort({
      "key-one": reviewer("reviewer:one", "editorial:alpha"),
      "key-two": reviewer("reviewer:two", "editorial:beta"),
    });
    const result = await evaluateHoidEditorialReviewQuorum(
      draft,
      [attestation("review.one", "key-one"), attestation("review.two", "key-two")],
      port,
      options,
    );
    expect(result.status).toBe("approved-for-editorial-promotion");
    expect(port.verify).toHaveBeenCalledTimes(2);
    expect(port.consumeBatch).toHaveBeenCalledTimes(1);
    expect(port.consumeBatch).toHaveBeenCalledWith([
      { draftId: draft.id, reviewRoundId: options.reviewRoundId, attestationId: "review.one" },
      { draftId: draft.id, reviewRoundId: options.reviewRoundId, attestationId: "review.two" },
    ]);
  });

  it("keeps a pending first review available until an independent reviewer completes the quorum", async () => {
    const port = trustPort({
      "key-one": reviewer("reviewer:one", "editorial:alpha"),
      "key-two": reviewer("reviewer:two", "editorial:beta"),
    });
    const first = attestation("review.incremental.one", "key-one");
    const pending = await evaluateHoidEditorialReviewQuorum(draft, [first], port, options);
    expect(pending.status).toBe("pending");
    expect(port.consumeBatch).not.toHaveBeenCalled();

    const completed = await evaluateHoidEditorialReviewQuorum(
      draft,
      [first, attestation("review.incremental.two", "key-two")],
      port,
      options,
    );
    expect(completed.status).toBe("approved-for-editorial-promotion");
    expect(port.consumeBatch).toHaveBeenCalledTimes(1);
  });

  it("rejects an attestation already consumed by an earlier evaluation", async () => {
    const port = trustPort({
      "key-one": reviewer("reviewer:one", "editorial:alpha"),
      "key-two": reviewer("reviewer:two", "editorial:beta"),
    });
    port.consumeBatch = vi.fn(async () => false);
    const result = await evaluateHoidEditorialReviewQuorum(
      draft,
      [attestation("review.replayed.one", "key-one"), attestation("review.replayed.two", "key-two")],
      port,
      options,
    );
    expect(result).toEqual({ status: "invalid", reason: "replayed-attestation" });
  });

  it("does not consume a partial batch when a later signature cannot be verified", async () => {
    const port = trustPort({ "key-one": reviewer("reviewer:one", "editorial:alpha") });
    const result = await evaluateHoidEditorialReviewQuorum(
      draft,
      [attestation("review.valid", "key-one"), attestation("review.unknown", "key-unknown")],
      port,
      options,
    );
    expect(result).toEqual({ status: "invalid", reason: "untrusted-reviewer" });
    expect(port.verify).toHaveBeenCalledTimes(2);
    expect(port.consumeBatch).not.toHaveBeenCalled();
  });

  it("abstains when atomic replay-ledger storage fails", async () => {
    const port = trustPort({
      "key-one": reviewer("reviewer:one", "editorial:alpha"),
      "key-two": reviewer("reviewer:two", "editorial:beta"),
    });
    port.consumeBatch = vi.fn(async () => { throw new Error("storage offline"); });
    const result = await evaluateHoidEditorialReviewQuorum(
      draft,
      [attestation("review.storage-failure.one", "key-one"), attestation("review.storage-failure.two", "key-two")],
      port,
      options,
    );
    expect(result).toEqual({ status: "unavailable", reason: "trust-port-failed" });
  });

  it("does not accept an invalid staged draft", async () => {
    const result = await evaluateHoidEditorialReviewQuorum(
      { ...draft, summary: draft.summary + " edited" },
      [],
      null,
      options,
    );
    expect(result).toEqual({ status: "invalid", reason: "invalid-draft" });
  });

  it("does not treat a review quorum as production knowledge", async () => {
    const port = trustPort({
      "key-one": reviewer("reviewer:one", "editorial:alpha"),
      "key-two": reviewer("reviewer:two", "editorial:beta"),
    });
    const result = await evaluateHoidEditorialReviewQuorum(
      draft,
      [attestation("review.one", "key-one"), attestation("review.two", "key-two")],
      port,
      options,
    );
    expect(result.status).toBe("approved-for-editorial-promotion");
    expect(draft.review.status).toBe("pending-review");
  });
});
