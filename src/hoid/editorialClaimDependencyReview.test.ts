import { describe, expect, it } from "vitest";
import { createHoidEditorialClaimDraft, type HoidEditorialClaimDraft } from "./editorialClaimDrafts";
import { createHoidEditorialClaimDependencyManifest } from "./editorialClaimDependencyGraph";
import {
  buildHoidEditorialClaimDependencyReviewPackets,
  validateHoidEditorialClaimDependencyReviewManifest,
  validateHoidEditorialClaimDependencyReviewReceipt,
  validateHoidEditorialClaimDependencyReviewReceipts,
  type HoidEditorialClaimDependencyReviewPacket,
} from "./editorialClaimDependencyReview";
import { getHoidReadingManifest } from "./readingManifest";
import { getVerifiedChapterDocumentSha256 } from "./verifiedChapterDocuments";

function evidence(bookId: string, chapter = 1, unlockChapter = chapter) {
  const result = getHoidReadingManifest(bookId);
  if (result.status !== "ready") throw new Error("Manifiesto sintético no disponible");
  const unit = result.manifest.units.find(item => item.chapterNumber === chapter);
  const digest = getVerifiedChapterDocumentSha256(
    bookId,
    result.manifest.editionId,
    result.manifest.navigationSha256,
    chapter,
  );
  if (!unit?.locatorId || !digest) throw new Error("Documento sintético no verificado");
  return {
    source: { bookId, chapter, locatorId: unit.locatorId },
    unlock: { bookId, chapter: unlockChapter },
    sourceIntegrity: {
      editionId: result.manifest.editionId,
      navigationSha256: result.manifest.navigationSha256,
      documentSha256: digest,
    },
  };
}

function draft(id: string, bookId: string, unlockChapter = 1): HoidEditorialClaimDraft {
  const result = createHoidEditorialClaimDraft({
    id,
    subjectId: "synthetic." + id,
    subjectKind: "concept",
    assertionKind: "interpretation",
    intent: "explain",
    statement: "Afirmación completamente sintética para probar la revisión de dependencias: " + id + ".",
    evidence: [evidence(bookId, 1, unlockChapter)],
  });
  if (result.status !== "valid") throw new Error("Borrador sintético inválido: " + result.reason);
  return result.draft;
}

function dependencyManifest(
  claims: readonly HoidEditorialClaimDraft[],
  edges: Readonly<Record<string, readonly string[]>>,
) {
  const result = createHoidEditorialClaimDependencyManifest(
    claims,
    claims.map(claim => ({
      claimId: claim.id,
      dependsOnClaimIds: edges[claim.id] ?? [],
    })),
  );
  if (result.status !== "ready-for-review") {
    throw new Error("Grafo sintético inválido: " + result.reason);
  }
  return result.manifest;
}

function build(
  claims: readonly HoidEditorialClaimDraft[],
  edges: Readonly<Record<string, readonly string[]>>,
) {
  const result = buildHoidEditorialClaimDependencyReviewPackets(
    claims,
    dependencyManifest(claims, edges),
  );
  if (result.status !== "ready-for-review") {
    throw new Error("Paquetes de dependencia sintéticos inválidos: " + result.reason);
  }
  return result;
}

function approvedReceipt(packet: HoidEditorialClaimDependencyReviewPacket, overrides: Record<string, unknown> = {}) {
  return {
    schemaVersion: 1,
    packetId: packet.packetId,
    graphFingerprint: packet.graphFingerprint,
    claimId: packet.claimId,
    claimSha256: packet.claimSha256,
    decision: "approved",
    reviewerId: "dependency-reviewer-one",
    reviewedAt: "2026-11-29T04:00:00.000Z",
    checklist: {
      dependencyCompleteness: true,
      spoilerCeiling: true,
    },
    noteCodes: ["no-issues"],
    ...overrides,
  };
}

function receiptBatch(
  manifestFingerprint: string,
  packets: readonly HoidEditorialClaimDependencyReviewPacket[],
) {
  return {
    schemaVersion: 1,
    manifestFingerprint,
    receipts: packets.map(packet => approvedReceipt(packet)),
  };
}

describe("Hoid graph-bound atomic claim dependency review", () => {
  it("builds deterministic packets for the exact atomic-claim set", () => {
    const a = draft("synthetic.review-a", "twok");
    const b = draft("synthetic.review-b", "edgedancer");
    const first = build([a, b], { [a.id]: [b.id], [b.id]: [] });
    const second = build([b, a], { [b.id]: [], [a.id]: [b.id] });

    expect(first.manifest).toEqual(second.manifest);
    expect(first.packets).toEqual(second.packets);
    expect(first.manifest.status).toBe("pending-review");
    expect(first.packets).toHaveLength(2);
    expect(first.promotionAllowed).toBe(false);
    expect(first.productionWritePerformed).toBe(false);
  });

  it("binds every dependency packet to the exact base claim packet and graph", () => {
    const a = draft("synthetic.bind-a", "twok");
    const b = draft("synthetic.bind-b", "edgedancer");
    const built = build([a, b], { [a.id]: [b.id], [b.id]: [] });

    for (const packet of built.packets) {
      expect(packet.graphFingerprint).toBe(built.manifest.graphFingerprint);
      expect(packet.claimReviewFingerprint).toBe(built.manifest.claimReviewFingerprint);
      expect(packet.claimSha256).toMatch(/^[a-f0-9]{64}$/);
      expect(packet.claimReviewPacketId).toMatch(/^[a-f0-9]{64}$/);
      expect(packet.status).toBe("pending-review");
      expect(packet.checklist).toEqual({
        dependencyCompleteness: false,
        spoilerCeiling: false,
      });
    }
  });

  it("changes every dependency packet identity when the graph changes", () => {
    const a = draft("synthetic.graph-change-a", "twok");
    const b = draft("synthetic.graph-change-b", "edgedancer");
    const first = build([a, b], { [a.id]: [b.id], [b.id]: [] });
    const second = build([a, b], { [a.id]: [], [b.id]: [] });

    expect(first.manifest.graphFingerprint).not.toBe(second.manifest.graphFingerprint);
    expect(first.manifest.fingerprint).not.toBe(second.manifest.fingerprint);
    expect(first.packets.map(item => item.packetId)).not.toEqual(second.packets.map(item => item.packetId));
  });

  it("rejects a dependency manifest that omits a claim or has an unknown edge", () => {
    const a = draft("synthetic.coverage-a", "twok");
    const b = draft("synthetic.coverage-b", "edgedancer");
    const incomplete = createHoidEditorialClaimDependencyManifest([a, b], [
      { claimId: a.id, dependsOnClaimIds: [] },
    ]);
    expect(buildHoidEditorialClaimDependencyReviewPackets([a, b], incomplete)).toMatchObject({
      status: "invalid",
      reason: "invalid-dependency-graph",
    });

    const unknown = createHoidEditorialClaimDependencyManifest([a, b], [
      { claimId: a.id, dependsOnClaimIds: ["synthetic.not-in-batch"] },
      { claimId: b.id, dependsOnClaimIds: [] },
    ]);
    expect(buildHoidEditorialClaimDependencyReviewPackets([a, b], unknown)).toMatchObject({
      status: "invalid",
      reason: "invalid-dependency-graph",
    });
  });

  it("rebuilds the review manifest from current claims and dependency edges", () => {
    const a = draft("synthetic.rebuild-a", "twok");
    const b = draft("synthetic.rebuild-b", "edgedancer");
    const graph = dependencyManifest([a, b], { [a.id]: [b.id], [b.id]: [] });
    const built = buildHoidEditorialClaimDependencyReviewPackets([a, b], graph);
    if (built.status !== "ready-for-review") return;

    expect(validateHoidEditorialClaimDependencyReviewManifest(
      built.manifest,
      [a, b],
      graph,
    )).toMatchObject({ status: "valid" });
    expect(validateHoidEditorialClaimDependencyReviewManifest(
      { ...built.manifest, graphFingerprint: "a".repeat(64) },
      [a, b],
      graph,
    )).toEqual({ status: "invalid", reason: "manifest-content-mismatch" });
  });

  it("keeps claim prose and source passages out of dependency packets and manifests", () => {
    const a = draft("synthetic.no-prose-a", "twok");
    const b = draft("synthetic.no-prose-b", "edgedancer");
    const built = build([a, b], { [a.id]: [b.id], [b.id]: [] });
    const serialized = JSON.stringify({ manifest: built.manifest, packets: built.packets });

    expect(serialized).not.toContain(a.statement);
    expect(serialized).not.toContain(b.statement);
    expect(serialized).not.toContain("sourcePassage");
    expect(serialized).not.toContain("epubBytes");
  });

  it("accepts a complete dependency checklist but never authorizes promotion", () => {
    const a = draft("synthetic.receipt-a", "twok");
    const b = draft("synthetic.receipt-b", "edgedancer");
    const built = build([a, b], { [a.id]: [b.id], [b.id]: [] });
    const packet = built.packets[0];
    const validation = validateHoidEditorialClaimDependencyReviewReceipt(
      built.manifest,
      packet,
      approvedReceipt(packet),
      [a, b],
      dependencyManifest([a, b], { [a.id]: [b.id], [b.id]: [] }),
    );

    expect(validation).toMatchObject({
      status: "valid",
      outcome: "approved-awaiting-source-promotion",
      promotionAllowed: false,
    });
  });

  it("requires both dependency completeness and spoiler ceiling for approval", () => {
    const claim = draft("synthetic.incomplete-checklist", "twok");
    const built = build([claim], { [claim.id]: [] });
    const packet = built.packets[0];
    expect(validateHoidEditorialClaimDependencyReviewReceipt(
      built.manifest,
      packet,
      approvedReceipt(packet, {
        checklist: { dependencyCompleteness: true, spoilerCeiling: false },
      }),
      [claim],
      dependencyManifest([claim], { [claim.id]: [] }),
    )).toEqual({ status: "invalid", reason: "incomplete-approval" });
  });

  it("binds receipts to the exact graph fingerprint and claim packet", () => {
    const a = draft("synthetic.receipt-binding-a", "twok");
    const b = draft("synthetic.receipt-binding-b", "edgedancer");
    const firstGraph = dependencyManifest([a, b], { [a.id]: [b.id], [b.id]: [] });
    const first = buildHoidEditorialClaimDependencyReviewPackets([a, b], firstGraph);
    const secondGraph = dependencyManifest([a, b], { [a.id]: [], [b.id]: [] });
    if (first.status !== "ready-for-review") return;
    const second = buildHoidEditorialClaimDependencyReviewPackets([a, b], secondGraph);
    if (second.status !== "ready-for-review") return;

    expect(validateHoidEditorialClaimDependencyReviewReceipt(
      second.manifest,
      second.packets[0],
      approvedReceipt(first.packets[0]),
      [a, b],
      secondGraph,
    )).toMatchObject({ status: "invalid", reason: "packet-mismatch" });
  });

  it("accepts a complete receipt batch only when every dependency packet is approved", () => {
    const a = draft("synthetic.batch-a", "twok");
    const b = draft("synthetic.batch-b", "edgedancer");
    const graph = dependencyManifest([a, b], { [a.id]: [b.id], [b.id]: [] });
    const built = buildHoidEditorialClaimDependencyReviewPackets([a, b], graph);
    if (built.status !== "ready-for-review") return;
    const result = validateHoidEditorialClaimDependencyReviewReceipts(
      built.manifest,
      [a, b],
      graph,
      receiptBatch(built.manifest.fingerprint, built.packets),
    );

    expect(result).toEqual({
      status: "complete",
      approvedCount: 2,
      revisionRequiredCount: 0,
      rejectedCount: 0,
      missingCount: 0,
      promotionAllowed: false,
      productionWritePerformed: false,
    });
  });

  it("reports missing and revision-required dependency receipts without granting authority", () => {
    const a = draft("synthetic.batch-state-a", "twok");
    const b = draft("synthetic.batch-state-b", "edgedancer");
    const graph = dependencyManifest([a, b], { [a.id]: [b.id], [b.id]: [] });
    const built = buildHoidEditorialClaimDependencyReviewPackets([a, b], graph);
    if (built.status !== "ready-for-review") return;

    const incomplete = validateHoidEditorialClaimDependencyReviewReceipts(
      built.manifest,
      [a, b],
      graph,
      {
        schemaVersion: 1,
        manifestFingerprint: built.manifest.fingerprint,
        receipts: [approvedReceipt(built.packets[0])],
      },
    );
    expect(incomplete).toMatchObject({ status: "incomplete", missingCount: 1, promotionAllowed: false });

    const revised = validateHoidEditorialClaimDependencyReviewReceipts(
      built.manifest,
      [a, b],
      graph,
      {
        schemaVersion: 1,
        manifestFingerprint: built.manifest.fingerprint,
        receipts: [
          approvedReceipt(built.packets[0]),
          approvedReceipt(built.packets[1], {
            decision: "revision-required",
            checklist: { dependencyCompleteness: false, spoilerCeiling: true },
            noteCodes: ["missing-prerequisite"],
          }),
        ],
      },
    );
    expect(revised).toMatchObject({
      status: "needs-revision",
      approvedCount: 1,
      revisionRequiredCount: 1,
      rejectedCount: 0,
      missingCount: 0,
      promotionAllowed: false,
    });
  });

  it("rejects accessor-backed manifests and receipts without invoking getters", () => {
    const claim = draft("synthetic.accessor-review", "twok");
    const graph = dependencyManifest([claim], { [claim.id]: [] });
    const built = buildHoidEditorialClaimDependencyReviewPackets([claim], graph);
    if (built.status !== "ready-for-review") return;

    let manifestGetterCalled = false;
    const hostileManifest = Object.create(null) as Record<string, unknown>;
    Object.defineProperty(hostileManifest, "schemaVersion", {
      enumerable: true,
      get() {
        manifestGetterCalled = true;
        return 1;
      },
    });
    expect(validateHoidEditorialClaimDependencyReviewManifest(
      hostileManifest,
      [claim],
      graph,
    )).toMatchObject({ status: "invalid" });
    expect(manifestGetterCalled).toBe(false);

    let receiptGetterCalled = false;
    const hostileReceipt = Object.create(null) as Record<string, unknown>;
    Object.defineProperty(hostileReceipt, "packetId", {
      enumerable: true,
      get() {
        receiptGetterCalled = true;
        return built.packets[0].packetId;
      },
    });
    expect(validateHoidEditorialClaimDependencyReviewReceipt(
      built.manifest,
      built.packets[0],
      hostileReceipt,
      [claim],
      graph,
    )).toMatchObject({ status: "invalid" });
    expect(receiptGetterCalled).toBe(false);
  });

  it("rejects receipt batches with unknown or duplicate packet IDs", () => {
    const claim = draft("synthetic.duplicate-review", "twok");
    const graph = dependencyManifest([claim], { [claim.id]: [] });
    const built = buildHoidEditorialClaimDependencyReviewPackets([claim], graph);
    if (built.status !== "ready-for-review") return;
    const receipt = approvedReceipt(built.packets[0]);
    const result = validateHoidEditorialClaimDependencyReviewReceipts(
      built.manifest,
      [claim],
      graph,
      {
        schemaVersion: 1,
        manifestFingerprint: built.manifest.fingerprint,
        receipts: [receipt, receipt],
      },
    );
    expect(result).toMatchObject({
      status: "invalid",
      reason: "unknown-or-duplicate-packet",
      promotionAllowed: false,
    });
  });
});
