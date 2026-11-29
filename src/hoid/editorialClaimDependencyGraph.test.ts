import { describe, expect, it } from "vitest";
import {
  createHoidEditorialClaimDraft,
  type HoidEditorialClaimDraft,
} from "./editorialClaimDrafts";
import { getHoidEditorialRegistryStatus } from "./editorialRegistry";
import {
  createHoidEditorialClaimDependencyManifest,
  evaluateHoidEditorialClaimDependencyGraph,
  isHoidEditorialClaimDependencyGraph,
  validateHoidEditorialClaimDependencyGraph,
  type HoidEditorialClaimDependencyManifest,
} from "./editorialClaimDependencyGraph";
import { createHoidReadingCursor, getHoidReadingManifest } from "./readingManifest";
import { getVerifiedChapterDocumentSha256 } from "./verifiedChapterDocuments";

function evidence(bookId: string, chapter = 1, unlockChapter = chapter) {
  const result = getHoidReadingManifest(bookId);
  if (result.status !== "ready") throw new Error("Manifiesto de prueba no disponible");
  const unit = result.manifest.units.find(item => item.chapterNumber === chapter);
  const digest = getVerifiedChapterDocumentSha256(
    bookId,
    result.manifest.editionId,
    result.manifest.navigationSha256,
    chapter,
  );
  if (!unit?.locatorId || !digest) throw new Error("Documento de prueba no verificado");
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
    subjectId: "subject." + id,
    subjectKind: "concept",
    assertionKind: "interpretation",
    intent: "explain",
    statement: "Afirmación sintética para probar dependencias editoriales obligatorias: " + id + ".",
    evidence: [evidence(bookId, 1, unlockChapter)],
  });
  if (result.status !== "valid") throw new Error("Borrador sintético no válido: " + result.reason);
  return result.draft;
}

function progress(
  positions: Array<{ bookId: string; chapter?: number; completed?: boolean }>,
) {
  const cursorPositions = positions.map(position => {
    if (position.completed === true) {
      return { bookId: position.bookId, completed: true as const };
    }
    const created = createHoidReadingCursor(position.bookId, position.chapter);
    if (created.status !== "ready") throw new Error("Cursor de prueba no disponible");
    return { bookId: position.bookId, cursor: created.cursor };
  });
  return {
    schemaVersion: 2,
    revision: cursorPositions.length === 0 ? 0 : 1,
    positions: cursorPositions,
    updatedAt: cursorPositions.length === 0 ? null : "2026-11-29T02:00:00.000Z",
  };
}

function build(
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
    throw new Error("Grafo sintético no válido: " + result.reason);
  }
  return result;
}

describe("Hoid transitive editorial claim dependency graph", () => {
  it("binds every dependency node to the exact pending claim digest", () => {
    const first = draft("synthetic.claim-a", "twok");
    const second = draft("synthetic.claim-b", "edgedancer");
    const result = build([first, second], {
      [first.id]: [second.id],
      [second.id]: [],
    });

    expect(result.manifest.review.status).toBe("pending-review");
    expect(result.graph.reviewStatus).toBe("pending-review");
    expect(isHoidEditorialClaimDependencyGraph(result.graph)).toBe(true);
    expect(result.graph.nodes).toEqual([
      {
        claimId: first.id,
        claimSha256: first.integrity.claimSha256,
        dependsOnClaimIds: [second.id],
      },
      {
        claimId: second.id,
        claimSha256: second.integrity.claimSha256,
        dependsOnClaimIds: [],
      },
    ]);
  });

  it("produces a deterministic prerequisite-first topological order and fingerprint", () => {
    const a = draft("synthetic.order-a", "twok");
    const b = draft("synthetic.order-b", "edgedancer");
    const c = draft("synthetic.order-c", "dawnshard");
    const first = build([a, b, c], {
      [a.id]: [b.id],
      [b.id]: [c.id],
      [c.id]: [],
    });
    const second = build([c, a, b], {
      [c.id]: [],
      [a.id]: [b.id],
      [b.id]: [c.id],
    });

    expect(first.graph.topologicalClaimIds).toEqual([c.id, b.id, a.id]);
    expect(second.graph.topologicalClaimIds).toEqual(first.graph.topologicalClaimIds);
    expect(second.graph.fingerprint).toBe(first.graph.fingerprint);
  });

  it("rejects a claim digest that changes after the dependency manifest was built", () => {
    const claim = draft("synthetic.digest-bound", "twok");
    const built = build([claim], { [claim.id]: [] });
    const tampered = {
      ...built.manifest,
      entries: [{
        ...built.manifest.entries[0],
        claimSha256: "a".repeat(64),
      }],
    };
    expect(validateHoidEditorialClaimDependencyGraph([claim], tampered)).toEqual({
      status: "invalid",
      reason: "claim-digest-mismatch",
    });
  });

  it("rejects a dependency that is not present in the same complete claim set", () => {
    const claim = draft("synthetic.unknown-edge", "twok");
    const result = createHoidEditorialClaimDependencyManifest([claim], [{
      claimId: claim.id,
      dependsOnClaimIds: ["synthetic.not-in-batch"],
    }]);
    expect(result).toEqual({ status: "invalid", reason: "unknown-dependency" });
  });

  it("rejects self-dependencies and duplicate dependency edges", () => {
    const claim = draft("synthetic.self-edge", "twok");
    expect(createHoidEditorialClaimDependencyManifest([claim], [{
      claimId: claim.id,
      dependsOnClaimIds: [claim.id],
    }])).toEqual({ status: "invalid", reason: "self-dependency" });

    expect(createHoidEditorialClaimDependencyManifest([claim], [{
      claimId: claim.id,
      dependsOnClaimIds: ["synthetic.other", "synthetic.other"],
    }])).toEqual({ status: "invalid", reason: "duplicate-dependency" });
  });

  it("rejects cycles instead of attempting a partial dependency closure", () => {
    const a = draft("synthetic.cycle-a", "twok");
    const b = draft("synthetic.cycle-b", "edgedancer");
    const result = createHoidEditorialClaimDependencyManifest([a, b], [
      { claimId: a.id, dependsOnClaimIds: [b.id] },
      { claimId: b.id, dependsOnClaimIds: [a.id] },
    ]);
    expect(result).toEqual({ status: "invalid", reason: "cycle" });
  });

  it("rejects an incomplete manifest and duplicate claim nodes", () => {
    const a = draft("synthetic.manifest-a", "twok");
    const b = draft("synthetic.manifest-b", "edgedancer");
    const built = build([a, b], { [a.id]: [], [b.id]: [] });
    const missing: HoidEditorialClaimDependencyManifest = {
      ...built.manifest,
      entries: [built.manifest.entries[0]],
    };
    expect(validateHoidEditorialClaimDependencyGraph([a, b], missing)).toEqual({
      status: "invalid",
      reason: "claim-set-mismatch",
    });

    const duplicate: HoidEditorialClaimDependencyManifest = {
      ...built.manifest,
      entries: [built.manifest.entries[0], built.manifest.entries[0]],
    };
    expect(validateHoidEditorialClaimDependencyGraph([a, b], duplicate)).toEqual({
      status: "invalid",
      reason: "duplicate-claim",
    });
  });

  it("rejects accessor-bearing dependency specs without executing the accessor", () => {
    const claim = draft("synthetic.accessor-edge", "twok");
    let invoked = false;
    const hostile = { claimId: claim.id } as Record<string, unknown>;
    Object.defineProperty(hostile, "dependsOnClaimIds", {
      enumerable: true,
      get: () => {
        invoked = true;
        return [];
      },
    });
    const result = createHoidEditorialClaimDependencyManifest([claim], [hostile]);
    expect(result).toEqual({ status: "invalid", reason: "invalid-manifest" });
    expect(invoked).toBe(false);
  });

  it("withholds a claim when its own evidence is unlocked but a direct prerequisite is not", () => {
    const target = draft("synthetic.target", "twok", 1);
    const prerequisite = draft("synthetic.prerequisite", "edgedancer", 2);
    const built = build([target, prerequisite], {
      [target.id]: [prerequisite.id],
      [prerequisite.id]: [],
    });
    const result = evaluateHoidEditorialClaimDependencyGraph(
      built.graph,
      [target, prerequisite],
      progress([
        { bookId: "twok", chapter: 2 },
        { bookId: "edgedancer", chapter: 2 },
      ]),
    );

    expect(result.status).toBe("ready");
    if (result.status !== "ready") return;
    expect(result.promotionAllowed).toBe(false);
    expect(result.productionWritePerformed).toBe(false);
    expect(result.evaluations.find(item => item.claimId === target.id)).toEqual({
      claimId: target.id,
      status: "withheld",
      directMissingRequirements: [],
      missingRequirements: [{ bookId: "edgedancer", chapter: 2 }],
      blockedByClaimIds: [prerequisite.id],
    });
  });

  it("unlocks the target only after every direct prerequisite threshold is reached", () => {
    const target = draft("synthetic.target-ready", "twok", 1);
    const prerequisite = draft("synthetic.prerequisite-ready", "edgedancer", 2);
    const built = build([target, prerequisite], {
      [target.id]: [prerequisite.id],
      [prerequisite.id]: [],
    });
    const result = evaluateHoidEditorialClaimDependencyGraph(
      built.graph,
      [target, prerequisite],
      progress([
        { bookId: "twok", chapter: 2 },
        { bookId: "edgedancer", chapter: 3 },
      ]),
    );

    expect(result.status).toBe("ready");
    if (result.status !== "ready") return;
    expect(result.evaluations.every(item => item.status === "eligible-for-review")).toBe(true);
  });

  it("propagates transitive blocked claims and missing requirements through the full closure", () => {
    const target = draft("synthetic.transitive-target", "twok", 1);
    const middle = draft("synthetic.transitive-middle", "edgedancer", 1);
    const prerequisite = draft("synthetic.transitive-leaf", "dawnshard", 2);
    const built = build([target, middle, prerequisite], {
      [target.id]: [middle.id],
      [middle.id]: [prerequisite.id],
      [prerequisite.id]: [],
    });
    const result = evaluateHoidEditorialClaimDependencyGraph(
      built.graph,
      [target, middle, prerequisite],
      progress([
        { bookId: "twok", chapter: 2 },
        { bookId: "edgedancer", chapter: 2 },
        { bookId: "dawnshard", chapter: 2 },
      ]),
    );

    expect(result.status).toBe("ready");
    if (result.status !== "ready") return;
    const targetResult = result.evaluations.find(item => item.claimId === target.id);
    expect(targetResult).toEqual({
      claimId: target.id,
      status: "withheld",
      directMissingRequirements: [],
      missingRequirements: [{ bookId: "dawnshard", chapter: 2 }],
      blockedByClaimIds: [prerequisite.id, middle.id],
    });
  });

  it("uses mandatory AND semantics when a claim has multiple prerequisites", () => {
    const target = draft("synthetic.and-target", "twok", 1);
    const ready = draft("synthetic.and-ready", "edgedancer", 1);
    const locked = draft("synthetic.and-locked", "dawnshard", 2);
    const built = build([target, ready, locked], {
      [target.id]: [ready.id, locked.id],
      [ready.id]: [],
      [locked.id]: [],
    });
    const result = evaluateHoidEditorialClaimDependencyGraph(
      built.graph,
      [target, ready, locked],
      progress([
        { bookId: "twok", chapter: 2 },
        { bookId: "edgedancer", chapter: 2 },
        { bookId: "dawnshard", chapter: 2 },
      ]),
    );

    expect(result.status).toBe("ready");
    if (result.status !== "ready") return;
    expect(result.evaluations.find(item => item.claimId === target.id)?.status).toBe("withheld");
    expect(result.evaluations.find(item => item.claimId === ready.id)?.status).toBe("eligible-for-review");
    expect(result.evaluations.find(item => item.claimId === locked.id)?.status).toBe("withheld");
  });

  it("does not accept a structurally copied graph or changed claim batch", () => {
    const claim = draft("synthetic.runtime-brand", "twok");
    const built = build([claim], { [claim.id]: [] });
    const copied = { ...built.graph };
    expect(isHoidEditorialClaimDependencyGraph(copied)).toBe(false);
    expect(evaluateHoidEditorialClaimDependencyGraph(
      copied,
      [claim],
      progress([{ bookId: "twok", chapter: 2 }]),
    )).toMatchObject({ status: "unavailable", reason: "invalid-graph" });

    expect(evaluateHoidEditorialClaimDependencyGraph(
      built.graph,
      [{ ...claim, statement: claim.statement + " Modificada." }],
      progress([{ bookId: "twok", chapter: 2 }]),
    )).toMatchObject({ status: "unavailable", reason: "invalid-claims" });
  });

  it("rejects invalid progress and never includes assertion text in eligibility output", () => {
    const claim = draft("synthetic.no-prose", "twok");
    const built = build([claim], { [claim.id]: [] });
    const invalid = evaluateHoidEditorialClaimDependencyGraph(built.graph, [claim], null);
    expect(invalid).toMatchObject({ status: "unavailable", reason: "invalid-progress" });

    const valid = evaluateHoidEditorialClaimDependencyGraph(
      built.graph,
      [claim],
      progress([{ bookId: "twok", chapter: 2 }]),
    );
    expect(JSON.stringify(valid)).not.toContain(claim.statement);
  });

  it("keeps all dependency metadata staging-only and does not populate production knowledge", () => {
    const claim = draft("synthetic.no-promotion", "twok");
    const built = build([claim], { [claim.id]: [] });
    expect(built.manifest.review.status).toBe("pending-review");
    expect(getHoidEditorialRegistryStatus()).toBe("empty");
    const evaluated = evaluateHoidEditorialClaimDependencyGraph(
      built.graph,
      [claim],
      progress([{ bookId: "twok", chapter: 2 }]),
    );
    expect(evaluated).toMatchObject({
      status: "ready",
      promotionAllowed: false,
      productionWritePerformed: false,
    });
    expect(getHoidEditorialRegistryStatus()).toBe("empty");
  });
});
