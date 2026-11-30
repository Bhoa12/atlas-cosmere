import { beforeAll, describe, expect, it } from "vitest";
import { HOID_SOURCE_BIBLIOGRAPHY } from "./bibliography";
import { isHoidCuratedPathRecommendationDisplayProjection, projectHoidCuratedPathRecommendationsForDisplay } from "./curatedPathRecommendationDisplayProjection";
import {
  buildHoidCuratedReadingPathCatalogue,
  buildHoidReadingPathApprovalSigningMessage,
  evaluateHoidCuratedReadingPathRecommendations,
} from "./curatedReadingPathCatalogue";
import { emptyHoidUnitProgressSnapshot } from "./unitProgressLedger";
import {
  getDefaultHoidReaderRecommendationPreferences,
  rankHoidCuratedPathRecommendationsForReader,
  validateHoidReaderRecommendationPreferences,
} from "./readerRecommendationPreferences";

const NOW = "2026-11-29T10:00:00.000Z";
const REPOSITORY = "Bhoa12/atlas-cosmere";
const ROOT_KEY = Object.freeze({ keyId: "hoid-test-root", publicKeyHex: "a".repeat(64) });
const TRUST_REGISTRY = Object.freeze({
  schemaVersion: 2,
  revision: 4,
  issuedAt: "2026-11-25T00:00:00.000Z",
  expiresAt: "2026-12-01T00:00:00.000Z",
  keys: Object.freeze([
    Object.freeze({
      keyId: "reviewer-key-one",
      reviewerId: "reviewer-one",
      independenceDomain: "synthetic-review-domain-one",
      algorithm: "Ed25519" as const,
      publicKeyHex: "b".repeat(64),
      status: "active" as const,
      validFrom: "2026-11-01T00:00:00.000Z",
      validUntil: "2026-12-31T00:00:00.000Z",
      revokedAt: null,
      allowedRepositoryFullNames: Object.freeze([REPOSITORY]),
    }),
    Object.freeze({
      keyId: "reviewer-key-two",
      reviewerId: "reviewer-two",
      independenceDomain: "synthetic-review-domain-two",
      algorithm: "Ed25519" as const,
      publicKeyHex: "c".repeat(64),
      status: "active" as const,
      validFrom: "2026-11-01T00:00:00.000Z",
      validUntil: "2026-12-31T00:00:00.000Z",
      revokedAt: null,
      allowedRepositoryFullNames: Object.freeze([REPOSITORY]),
    }),
  ]),
  rootSignature: Object.freeze({
    algorithm: "Ed25519" as const,
    keyId: ROOT_KEY.keyId,
    signatureHex: "d".repeat(128),
  }),
});
const VERIFIER = Object.freeze({ verify: async () => true });

function makeCatalogue() {
  const workIds = ["elantris", "tfe", "warbreaker"] as const;
  const built = buildHoidCuratedReadingPathCatalogue({
    catalogueId: "synthetic-reader-preference-paths",
    revision: 1,
    paths: workIds.map((workId, index) => ({
      pathId: "path-" + String.fromCharCode(97 + index),
      title: "Ruta editorial sintética " + (index + 1),
      description: "Fixture técnico sin afirmaciones narrativas.",
      steps: [{
        stepId: "start-" + workId,
        workId,
        rationale: "Motivo editorial sintético, sin información de trama.",
        prerequisites: [],
        rationaleEvidence: [],
      }],
    })),
  });
  if (built.status !== "ready") throw new Error("Synthetic catalogue unavailable");
  return built.catalogue;
}

function makeAttestations(catalogue: ReturnType<typeof makeCatalogue>) {
  return Object.freeze([
    { reviewerId: "reviewer-one", keyId: "reviewer-key-one", signatureHex: "e".repeat(128) },
    { reviewerId: "reviewer-two", keyId: "reviewer-key-two", signatureHex: "f".repeat(128) },
  ].map(item => {
    const message = buildHoidReadingPathApprovalSigningMessage({
      repositoryFullName: REPOSITORY,
      catalogueId: catalogue.catalogueId,
      revision: catalogue.revision,
      catalogueFingerprint: catalogue.fingerprint,
      reviewerId: item.reviewerId,
      decision: "approve",
      reviewedAt: NOW,
      keyId: item.keyId,
    });
    if (!message) throw new Error("Synthetic approval message unavailable");
    return Object.freeze({
      schemaVersion: 1 as const,
      catalogueFingerprint: catalogue.fingerprint,
      reviewerId: item.reviewerId,
      decision: "approve" as const,
      reviewedAt: NOW,
      keyId: item.keyId,
      signatureHex: item.signatureHex,
    });
  }));
}

async function trustedProjection() {
  const catalogue = makeCatalogue();
  const input = {
    catalogue,
    attestations: makeAttestations(catalogue),
    repositoryFullName: REPOSITORY,
    registry: TRUST_REGISTRY,
    rootKey: ROOT_KEY,
    verifier: VERIFIER,
    now: NOW,
    minimumRegistryRevision: 4,
    progressSnapshot: emptyHoidUnitProgressSnapshot(),
    evidencePackages: Object.freeze([]),
    evidenceContext: Object.freeze({ schemaVersion: 1, repositoryFullName: REPOSITORY }),
  };
  const evaluated = await evaluateHoidCuratedReadingPathRecommendations(input);
  if (evaluated.status !== "ready") throw new Error("Synthetic route evaluation failed: " + evaluated.status);
  const projection = await projectHoidCuratedPathRecommendationsForDisplay({
    ...input,
    plan: evaluated.plan,
  });
  if (projection.status !== "ready") throw new Error("Trusted display projection unavailable");
  return projection;
}

function preferences(
  overrides: Partial<{
    revision: number;
    priorityWorkIds: readonly string[];
    deprioritizedWorkIds: readonly string[];
    maxItems: 1 | 3 | 5;
  }> = {},
) {
  return Object.freeze({ ...getDefaultHoidReaderRecommendationPreferences(), ...overrides });
}

let projection: Awaited<ReturnType<typeof trustedProjection>>;

beforeAll(async () => {
  projection = await trustedProjection();
});

describe("Hoid local reader recommendation preferences", () => {
  it("provides a valid empty default profile", () => {
    const result = validateHoidReaderRecommendationPreferences(getDefaultHoidReaderRecommendationPreferences());
    expect(result.status).toBe("valid");
    if (result.status === "valid") {
      expect(result.preferences.revision).toBe(0);
      expect(result.preferences.priorityWorkIds).toEqual([]);
      expect(result.preferences.deprioritizedWorkIds).toEqual([]);
      expect(result.fingerprint).toMatch(/^[a-f0-9]{64}$/u);
    }
  });

  it("accepts only works in the supplied metadata bibliography", () => {
    expect(HOID_SOURCE_BIBLIOGRAPHY.some(work => work.id === "tfe")).toBe(true);
    expect(validateHoidReaderRecommendationPreferences(preferences({
      priorityWorkIds: ["tfe", "elantris"],
    })).status).toBe("valid");
  });

  it("rejects unknown work identifiers", () => {
    expect(validateHoidReaderRecommendationPreferences(preferences({
      priorityWorkIds: ["unverified-work"],
    }))).toEqual({ status: "invalid", reason: "invalid-work" });
  });

  it("rejects a work assigned conflicting priority and deprioritization", () => {
    expect(validateHoidReaderRecommendationPreferences(preferences({
      priorityWorkIds: ["tfe"],
      deprioritizedWorkIds: ["tfe"],
    }))).toEqual({ status: "invalid", reason: "conflicting-work-priority" });
  });

  it("rejects accessor-backed preference profiles without invoking getters", () => {
    let getterCalls = 0;
    const hostile = Object.create(null);
    Object.defineProperties(hostile, {
      schemaVersion: { enumerable: true, value: 1 },
      revision: { enumerable: true, value: 1 },
      priorityWorkIds: { enumerable: true, get() { getterCalls += 1; return ["tfe"]; } },
      deprioritizedWorkIds: { enumerable: true, value: [] },
      maxItems: { enumerable: true, value: 5 },
    });
    expect(validateHoidReaderRecommendationPreferences(hostile)).toEqual({
      status: "invalid", reason: "invalid-shape",
    });
    expect(getterCalls).toBe(0);
  });

  it("accepts only the in-process projection produced by signed route/evidence/progress validation", () => {
    expect(isHoidCuratedPathRecommendationDisplayProjection(projection)).toBe(true);
    expect(projection.items.map(item => item.workId)).toEqual(["elantris", "tfe", "warbreaker"]);
  });

  it("ranks explicit priorities in the reader's chosen order", () => {
    const result = rankHoidCuratedPathRecommendationsForReader(
      projection,
      preferences({ priorityWorkIds: ["warbreaker", "tfe"] }),
    );
    expect(result.status).toBe("ready");
    if (result.status === "ready") {
      expect(result.items.map(entry => entry.workId)).toEqual(["warbreaker", "tfe", "elantris"]);
    }
  });

  it("places deprioritized works after neutral eligible works", () => {
    const result = rankHoidCuratedPathRecommendationsForReader(
      projection,
      preferences({ deprioritizedWorkIds: ["elantris"] }),
    );
    expect(result.status).toBe("ready");
    if (result.status === "ready") {
      expect(result.items.map(entry => entry.workId)).toEqual(["tfe", "warbreaker", "elantris"]);
    }
  });

  it("preserves original order for equal-priority items", () => {
    const result = rankHoidCuratedPathRecommendationsForReader(projection);
    expect(result.status).toBe("ready");
    if (result.status === "ready") {
      expect(result.items.map(entry => entry.workId)).toEqual(["elantris", "tfe", "warbreaker"]);
    }
  });

  it("limits presentation without changing the number of eligible routes", () => {
    const result = rankHoidCuratedPathRecommendationsForReader(
      projection,
      preferences({ maxItems: 1 }),
    );
    expect(result.status).toBe("ready");
    if (result.status === "ready") {
      expect(result.eligibleItemCount).toBe(3);
      expect(result.displayedItemCount).toBe(1);
      expect(result.items).toHaveLength(1);
    }
  });

  it("does not create a recommendation for a preferred work absent from the trusted projection", () => {
    const result = rankHoidCuratedPathRecommendationsForReader(
      projection,
      preferences({ priorityWorkIds: ["yumi"] }),
    );
    expect(result.status).toBe("ready");
    if (result.status === "ready") {
      expect(result.items.map(entry => entry.workId)).toEqual(["elantris", "tfe", "warbreaker"]);
      expect(result.items.some(entry => entry.workId === "yumi")).toBe(false);
    }
  });

  it("does not mutate the frozen trusted source projection", () => {
    const before = projection.items.map(entry => entry.workId);
    rankHoidCuratedPathRecommendationsForReader(
      projection,
      preferences({ priorityWorkIds: ["tfe"] }),
    );
    expect(projection.items.map(entry => entry.workId)).toEqual(before);
  });

  it("never revives a withheld source projection", () => {
    expect(rankHoidCuratedPathRecommendationsForReader(
      Object.freeze({ status: "withheld", reason: "plan-revalidation-failed" }),
      preferences({ priorityWorkIds: ["tfe"] }),
    )).toEqual({ status: "withheld", reason: "source-withheld" });
  });

  it("rejects a forged ready projection even when it copies the signed-catalogue display marker", () => {
    const forged = Object.freeze({ status: "ready" as const, items: projection.items });
    expect(rankHoidCuratedPathRecommendationsForReader(forged, preferences()))
      .toEqual({ status: "withheld", reason: "invalid-projection" });
  });

  it("rejects a JSON-restored projection because runtime provenance cannot be serialized", () => {
    const restored = JSON.parse(JSON.stringify(projection)) as unknown;
    expect(isHoidCuratedPathRecommendationDisplayProjection(restored)).toBe(false);
    expect(rankHoidCuratedPathRecommendationsForReader(restored, preferences()))
      .toEqual({ status: "withheld", reason: "invalid-projection" });
  });

  it("rejects a forged rationale authority label without a trusted projection capability", () => {
    const forged = Object.freeze({
      status: "ready",
      items: Object.freeze([Object.freeze({
        key: "path-forged.step",
        pathTitle: "Ruta inventada",
        workId: "tfe",
        workTitle: "El Imperio Final",
        whyNow: "Texto inventado por un caller.",
        selection: "manual-reader-selection-required",
        rationaleAuthority: "signed-editorial-catalogue",
      })]),
    });
    expect(rankHoidCuratedPathRecommendationsForReader(forged, preferences()))
      .toEqual({ status: "withheld", reason: "invalid-projection" });
  });

  it("changes the preference fingerprint when priority or revision changes", () => {
    const first = validateHoidReaderRecommendationPreferences(preferences({
      revision: 1,
      priorityWorkIds: ["tfe", "elantris"],
    }));
    const second = validateHoidReaderRecommendationPreferences(preferences({
      revision: 2,
      priorityWorkIds: ["elantris", "tfe"],
    }));
    expect(first.status).toBe("valid");
    expect(second.status).toBe("valid");
    if (first.status === "valid" && second.status === "valid") {
      expect(first.fingerprint).not.toBe(second.fingerprint);
    }
  });
});
