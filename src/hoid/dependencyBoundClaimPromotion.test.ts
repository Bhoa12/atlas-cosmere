import { describe, expect, it, vi } from "vitest";
import { authorizeHoidDependencyBoundClaimPromotion } from "./dependencyBoundClaimPromotion";

const REPOSITORY = "Bhoa12/atlas-cosmere";
const NOW = "2026-11-29T05:00:00.000Z";

function bootstrapConfiguration(minimumRegistryRevision = 4) {
  return Object.freeze({
    schemaVersion: 1,
    configurationId: "hoid-test-bootstrap",
    trustDomainId: "hoid-test-domain",
    rootKey: Object.freeze({
      keyId: "root-test",
      publicKeyHex: "11".repeat(32),
    }),
    minimumRegistryRevision,
    allowedRepositoryFullNames: Object.freeze([REPOSITORY]),
    provisionedAt: "2026-11-28T00:00:00.000Z",
    expiresAt: "2026-12-01T00:00:00.000Z",
  });
}

function input(options: {
  configuration?: unknown;
  persistedRevision?: number | null;
  trustedHostInput?: unknown;
  extra?: Record<string, unknown>;
} = {}) {
  const readPinnedConfiguration = vi.fn(async () =>
    options.configuration === undefined ? bootstrapConfiguration() : options.configuration
  );
  const readMinimumRevision = vi.fn(async () =>
    options.persistedRevision === undefined ? 4 : options.persistedRevision
  );
  const compareAndSetMinimumRevision = vi.fn(async () => true);
  const inspectChapter = vi.fn(async () => ({
    status: "available",
    documentSha256: "22".repeat(32),
  }));
  const trustedHostInput = options.trustedHostInput ?? Object.freeze({
    expectedRepositoryFullName: REPOSITORY,
    now: NOW,
    bootstrapPort: Object.freeze({ readPinnedConfiguration }),
    revisionStore: Object.freeze({ readMinimumRevision, compareAndSetMinimumRevision }),
    trustRegistry: Object.freeze({}),
    verifier: Object.freeze({ verify: vi.fn(async () => true) }),
  });
  const value = {
    trustedHostInput,
    reviewKit: Object.freeze({}),
    claimBindings: Object.freeze([]),
    dependencyManifest: Object.freeze({}),
    dependencyReviewManifest: Object.freeze({}),
    dependencyReceiptBatch: Object.freeze({}),
    dependencySignatures: Object.freeze([]),
    sourceAccessPort: Object.freeze({ inspectChapter }),
    ...options.extra,
  };
  return {
    value,
    readPinnedConfiguration,
    readMinimumRevision,
    compareAndSetMinimumRevision,
    inspectChapter,
  };
}

describe("authorizeHoidDependencyBoundClaimPromotion", () => {
  it("honors a pre-aborted caller signal before reading the trusted-host bootstrap", async () => {
    const fixture = input();
    const controller = new AbortController();
    controller.abort();

    const result = await authorizeHoidDependencyBoundClaimPromotion(fixture.value, controller.signal);

    expect(result).toMatchObject({
      status: "blocked",
      reason: "dependency-authorization-aborted",
      promotionAllowed: false,
      productionWritePerformed: false,
    });
    expect(fixture.readPinnedConfiguration).not.toHaveBeenCalled();
    expect(fixture.readMinimumRevision).not.toHaveBeenCalled();
    expect(fixture.inspectChapter).not.toHaveBeenCalled();
  });

  it("rejects malformed top-level input without touching host ports", async () => {
    const fixture = input({ extra: { unexpected: true } });
    const result = await authorizeHoidDependencyBoundClaimPromotion(fixture.value);

    expect(result).toMatchObject({
      status: "invalid",
      reason: "invalid-input",
      promotionAllowed: false,
      productionWritePerformed: false,
    });
    expect(fixture.readPinnedConfiguration).not.toHaveBeenCalled();
    expect(fixture.readMinimumRevision).not.toHaveBeenCalled();
    expect(fixture.inspectChapter).not.toHaveBeenCalled();
  });

  it("fails closed when the trusted-host bootstrap is not provisioned", async () => {
    const fixture = input({ configuration: null });
    const result = await authorizeHoidDependencyBoundClaimPromotion(fixture.value);

    expect(result).toMatchObject({
      status: "blocked",
      reason: "trusted-host-bootstrap-blocked",
      promotionAllowed: false,
      productionWritePerformed: false,
    });
    expect(fixture.readPinnedConfiguration).toHaveBeenCalledTimes(1);
    expect(fixture.readMinimumRevision).not.toHaveBeenCalled();
    expect(fixture.inspectChapter).not.toHaveBeenCalled();
  });

  it("rejects a revision store below the host-pinned minimum", async () => {
    const fixture = input({ persistedRevision: 3 });
    const result = await authorizeHoidDependencyBoundClaimPromotion(fixture.value);

    expect(result).toMatchObject({
      status: "blocked",
      reason: "trust-registry-revision-blocked",
      promotionAllowed: false,
      productionWritePerformed: false,
    });
    expect(fixture.readMinimumRevision).toHaveBeenCalledWith({
      trustDomainId: "hoid-test-domain",
    });
    expect(fixture.inspectChapter).not.toHaveBeenCalled();
  });

  it("uses the host-pinned root and stops before source access when dependency authorization fails", async () => {
    const fixture = input();
    const result = await authorizeHoidDependencyBoundClaimPromotion(fixture.value);

    expect(result).toMatchObject({
      status: "invalid",
      reason: "dependency-authorization-invalid",
      dependencyStatus: "invalid",
      promotionAllowed: false,
      productionWritePerformed: false,
    });
    expect(fixture.readPinnedConfiguration).toHaveBeenCalledTimes(1);
    expect(fixture.readMinimumRevision).toHaveBeenCalledTimes(1);
    expect(fixture.inspectChapter).not.toHaveBeenCalled();
    expect(fixture.compareAndSetMinimumRevision).not.toHaveBeenCalled();
  });

  it("rejects accessor-backed trusted-host context without invoking the getter", async () => {
    let getterCalls = 0;
    const hostile = Object.create(null) as Record<string, unknown>;
    Object.defineProperty(hostile, "expectedRepositoryFullName", {
      enumerable: true,
      get() {
        getterCalls += 1;
        return REPOSITORY;
      },
    });
    const fixture = input({ trustedHostInput: hostile });
    const result = await authorizeHoidDependencyBoundClaimPromotion(fixture.value);

    expect(result).toMatchObject({
      status: "invalid",
      reason: "invalid-input",
      promotionAllowed: false,
      productionWritePerformed: false,
    });
    expect(getterCalls).toBe(0);
    expect(fixture.readPinnedConfiguration).not.toHaveBeenCalled();
  });

  it("never grants production-write authority, including on every failure path", async () => {
    const fixtures = [
      input({ configuration: null }),
      input({ persistedRevision: 2 }),
      input(),
    ];
    const results = await Promise.all(
      fixtures.map(fixture => authorizeHoidDependencyBoundClaimPromotion(fixture.value)),
    );

    for (const result of results) {
      expect(result.promotionAllowed).toBe(false);
      expect(result.productionWritePerformed).toBe(false);
    }
  });
});
