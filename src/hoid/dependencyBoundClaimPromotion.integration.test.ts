import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  loadBootstrap: vi.fn(),
  verifyRevision: vi.fn(),
  verifyDependencies: vi.fn(),
  createAdapter: vi.fn(),
  authorizeTrustedHost: vi.fn(),
  authorizeClaimPromotion: vi.fn(),
}));

vi.mock("./trustedHostBootstrap", () => ({
  loadHoidTrustedHostBootstrap: mocks.loadBootstrap,
  verifyHoidTrustedHostRevisionStore: mocks.verifyRevision,
}));

vi.mock("./editorialClaimDependencyAuthorization", () => ({
  verifyHoidEditorialClaimDependencyReviewAuthorization: mocks.verifyDependencies,
}));

vi.mock("./editorialClaimPromotionPreflight", () => ({
  createHoidTrustedHostClaimPromotionAdapter: mocks.createAdapter,
}));

vi.mock("./trustedHostPromotionAuthority", () => ({
  authorizeHoidTrustedHostSignedEditorialBundlePromotion: mocks.authorizeTrustedHost,
}));

import {
  authorizeHoidDependencyBoundClaimPromotion,
  HOID_DEPENDENCY_AUTHORIZATION_TIMEOUT_MS,
} from "./dependencyBoundClaimPromotion";

const REPOSITORY = "Bhoa12/atlas-cosmere";
const NOW = "2026-11-29T06:00:00.000Z";

const readyDependencyAuthorization = Object.freeze({
  status: "verified",
  reviewKitFingerprint: "a".repeat(64),
  dependencyGraphFingerprint: "b".repeat(64),
  dependencyReviewManifestFingerprint: "c".repeat(64),
  registryRevision: 7,
  verifiedPacketCount: 3,
  reviewerIds: Object.freeze(["dependency-reviewer"]),
  messageFingerprints: Object.freeze(["d".repeat(64)]),
  dependencyReviewAuthorized: true,
  promotionAllowed: false,
  productionWritePerformed: false,
});

const readyClaimPromotion = Object.freeze({
  status: "ready-for-maintainer-commit",
  authorization: Object.freeze({
    bootstrapFingerprint: "bootstrap-fingerprint",
    persistedMinimumRegistryRevision: 7,
    bundleReviewQuorum: Object.freeze({ verifiedReviewerCount: 2 }),
    promotionAllowed: false,
    productionWritePerformed: false,
  }),
  parityAudit: Object.freeze({
    reviewKitFingerprint: "a".repeat(64),
    promotionPlanFingerprint: "e".repeat(64),
    sourceDocumentsVerified: 4,
    atomicClaimCount: 3,
    promotionAllowed: false,
    productionWritePerformed: false,
  }),
  promotionAllowed: false,
  productionWritePerformed: false,
});

function makeInput() {
  const sourceAccessPort = Object.freeze({
    inspectChapter: vi.fn(async () => ({
      status: "available",
      documentSha256: "f".repeat(64),
    })),
  });
  const trustedHostInput = Object.freeze({
    expectedRepositoryFullName: REPOSITORY,
    now: NOW,
    bootstrapPort: Object.freeze({}),
    revisionStore: Object.freeze({}),
    trustRegistry: Object.freeze({}),
    verifier: Object.freeze({}),
  });
  return {
    sourceAccessPort,
    value: Object.freeze({
      trustedHostInput,
      reviewKit: Object.freeze({}),
      claimBindings: Object.freeze([]),
      dependencyManifest: Object.freeze({}),
      dependencyReviewManifest: Object.freeze({}),
      dependencyReceiptBatch: Object.freeze({}),
      dependencySignatures: Object.freeze([]),
      sourceAccessPort,
    }),
  };
}

function configureSuccessfulStages(order?: string[]) {
  mocks.loadBootstrap.mockImplementation(async () => {
    order?.push("bootstrap");
    return Object.freeze({
      status: "ready",
      configuration: Object.freeze({
        rootKey: Object.freeze({ keyId: "root-test", publicKeyHex: "11".repeat(32) }),
      }),
      configurationFingerprint: "bootstrap-fingerprint",
    });
  });
  mocks.verifyRevision.mockImplementation(async () => {
    order?.push("revision");
    return Object.freeze({
      status: "ready",
      persistedMinimumRevision: 7,
      configuredMinimumRevision: 7,
    });
  });
  mocks.verifyDependencies.mockImplementation(async () => {
    order?.push("dependencies");
    return readyDependencyAuthorization;
  });
  mocks.createAdapter.mockImplementation(() => {
    order?.push("adapter-created");
    return Object.freeze({
      authorize: mocks.authorizeClaimPromotion,
    });
  });
  mocks.authorizeClaimPromotion.mockImplementation(async () => {
    order?.push("trusted-host-promotion");
    return readyClaimPromotion;
  });
}

describe("Hoid dependency-bound promotion composition", () => {
  beforeEach(() => {
    vi.useRealTimers();
    vi.clearAllMocks();
    configureSuccessfulStages();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("runs the gates in order and returns metadata-only readiness without production authority", async () => {
    const order: string[] = [];
    configureSuccessfulStages(order);
    const fixture = makeInput();

    const result = await authorizeHoidDependencyBoundClaimPromotion(fixture.value);

    expect(result).toMatchObject({
      status: "ready-for-maintainer-commit",
      reviewKitFingerprint: "a".repeat(64),
      promotionPlanFingerprint: "e".repeat(64),
      dependencyGraphFingerprint: "b".repeat(64),
      dependencyReviewManifestFingerprint: "c".repeat(64),
      dependencyRegistryRevision: 7,
      verifiedDependencyPacketCount: 3,
      sourceDocumentsVerified: 4,
      atomicClaimCount: 3,
      bundleReviewReviewerCount: 2,
      trustedHostBootstrapFingerprint: "bootstrap-fingerprint",
      dependencyReviewAuthorized: true,
      editorialQuorumVerified: true,
      protectedReviewVerified: true,
      liveProgressRevalidated: true,
      promotionAllowed: false,
      productionWritePerformed: false,
    });
    expect(order).toEqual([
      "bootstrap",
      "revision",
      "dependencies",
      "adapter-created",
      "trusted-host-promotion",
    ]);
    expect(mocks.createAdapter).toHaveBeenCalledTimes(1);
    expect(mocks.authorizeClaimPromotion).toHaveBeenCalledTimes(1);
  });

  it("stops before the trusted-host adapter when dependency review is blocked", async () => {
    mocks.verifyDependencies.mockResolvedValue(Object.freeze({
      status: "blocked",
      reason: "dependency-review-needs-revision",
      promotionAllowed: false,
      productionWritePerformed: false,
    }));
    const fixture = makeInput();

    const result = await authorizeHoidDependencyBoundClaimPromotion(fixture.value);

    expect(result).toMatchObject({
      status: "blocked",
      reason: "dependency-review-not-authorized",
      dependencyStatus: "blocked",
      promotionAllowed: false,
      productionWritePerformed: false,
    });
    expect(mocks.createAdapter).not.toHaveBeenCalled();
    expect(mocks.authorizeClaimPromotion).not.toHaveBeenCalled();
    expect(fixture.sourceAccessPort.inspectChapter).not.toHaveBeenCalled();
  });

  it("times out dependency verification and never advances to source inspection", async () => {
    vi.useFakeTimers();
    mocks.verifyDependencies.mockReturnValue(new Promise(() => {}));
    const fixture = makeInput();

    const pending = authorizeHoidDependencyBoundClaimPromotion(fixture.value);
    await vi.advanceTimersByTimeAsync(HOID_DEPENDENCY_AUTHORIZATION_TIMEOUT_MS);
    const result = await pending;

    expect(result).toMatchObject({
      status: "blocked",
      reason: "dependency-authorization-timeout",
      dependencyStatus: "blocked",
      promotionAllowed: false,
      productionWritePerformed: false,
    });
    const verificationSignal = mocks.verifyDependencies.mock.calls[0]?.[1] as AbortSignal;
    expect(verificationSignal.aborted).toBe(true);
    expect(mocks.createAdapter).not.toHaveBeenCalled();
    expect(mocks.authorizeClaimPromotion).not.toHaveBeenCalled();
    expect(fixture.sourceAccessPort.inspectChapter).not.toHaveBeenCalled();
  });

  it("propagates caller cancellation into the Ed25519 verification port", async () => {
    const fixture = makeInput();
    const controller = new AbortController();
    let markStarted!: () => void;
    const started = new Promise<void>(resolve => { markStarted = resolve; });
    mocks.verifyDependencies.mockImplementation((_input: unknown, signal: AbortSignal) => {
      markStarted();
      return new Promise(resolve => {
        signal.addEventListener("abort", () => resolve(Object.freeze({
          status: "blocked",
          reason: "verification-aborted",
          promotionAllowed: false,
          productionWritePerformed: false,
        })), { once: true });
      });
    });

    const pending = authorizeHoidDependencyBoundClaimPromotion(fixture.value, controller.signal);
    await started;
    controller.abort();
    const result = await pending;

    expect(result).toMatchObject({
      status: "blocked",
      reason: "dependency-authorization-aborted",
      dependencyStatus: "blocked",
      promotionAllowed: false,
      productionWritePerformed: false,
    });
    const verificationSignal = mocks.verifyDependencies.mock.calls[0]?.[1] as AbortSignal;
    expect(verificationSignal.aborted).toBe(true);
    expect(mocks.createAdapter).not.toHaveBeenCalled();
    expect(fixture.sourceAccessPort.inspectChapter).not.toHaveBeenCalled();
  });

  it("rejects a downstream authorization bound to a different trust revision", async () => {
    mocks.authorizeClaimPromotion.mockResolvedValue(Object.freeze({
      ...readyClaimPromotion,
      authorization: Object.freeze({
        ...readyClaimPromotion.authorization,
        persistedMinimumRegistryRevision: 8,
      }),
    }));
    const fixture = makeInput();

    const result = await authorizeHoidDependencyBoundClaimPromotion(fixture.value);

    expect(result).toMatchObject({
      status: "blocked",
      reason: "trusted-host-context-changed",
      promotionAllowed: false,
      productionWritePerformed: false,
    });
  });

  it("rejects malformed orchestration input before reading the bootstrap", async () => {
    const result = await authorizeHoidDependencyBoundClaimPromotion({
      ...makeInput().value,
      unexpected: true,
    });

    expect(result).toMatchObject({
      status: "invalid",
      reason: "invalid-input",
      promotionAllowed: false,
      productionWritePerformed: false,
    });
    expect(mocks.loadBootstrap).not.toHaveBeenCalled();
    expect(mocks.verifyRevision).not.toHaveBeenCalled();
    expect(mocks.verifyDependencies).not.toHaveBeenCalled();
  });
});
