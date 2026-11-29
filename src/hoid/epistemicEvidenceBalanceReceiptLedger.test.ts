import { describe, expect, it } from "vitest";
import {
  appendHoidEvidenceBalanceReceipt,
  HOID_EVIDENCE_BALANCE_RECEIPT_GENESIS_DIGEST,
  reconcileHoidEvidenceBalanceReceiptLedgerAnchor,
  validateHoidEvidenceBalanceReceiptLedgerSnapshot,
  type HoidEvidenceBalanceReceiptHead,
  type HoidEvidenceBalanceReceiptLedgerAnchorPort,
  type HoidEvidenceBalanceReceiptLedgerSnapshot,
  type HoidEvidenceBalanceReceiptLedgerStorePort,
} from "./epistemicEvidenceBalanceReceiptLedger";
import {
  buildHoidEvidenceBalanceReviewSigningMessage,
  type HoidEvidenceBalanceReviewSignatureContext,
  type HoidEvidenceBalanceReviewSignatureEnvelope,
} from "./epistemicEvidenceBalanceReviewSignatures";
import {
  createHoidExactApprovedClaimAttestation,
  type HoidExactApprovedClaim,
  type HoidExactEvidenceRecord,
} from "./exactUnitClaimIntegrity";
import type { HoidExactUnitEvidencePolicy } from "./unitEvidenceAuthorizationV2";
import { createHoidChapterReference } from "./chapterReference";
import {
  reviewHoidEpistemicEvidenceBalance,
  type HoidEvidenceBalanceReviewerSubmission,
  type HoidEvidenceBalanceReviewResult,
} from "./epistemicEvidenceBalanceReview";
import {
  buildHoidReviewerTrustRegistrySigningMessage,
  type HoidEd25519VerificationPort,
  type HoidReviewerTrustKey,
  type HoidReviewerTrustRegistry,
  type HoidReviewerTrustRegistryUnsigned,
} from "./editorialReviewSignatures";
import { sha256Hex } from "./sha256";

const now = "2026-11-29T20:00:00.000Z";
const rootKey = Object.freeze({ keyId: "hoid-root-2026", publicKeyHex: "11".repeat(32) });
const reviewerKeys: readonly HoidReviewerTrustKey[] = Object.freeze([
  Object.freeze({
    keyId: "reviewer-key-a",
    reviewerId: "reviewer-a",
    algorithm: "Ed25519" as const,
    publicKeyHex: "22".repeat(32),
    status: "active" as const,
    validFrom: "2026-01-01T00:00:00.000Z",
    validUntil: "2027-01-01T00:00:00.000Z",
    revokedAt: null,
    allowedRepositoryFullNames: Object.freeze(["Bhoa12/atlas-cosmere"]),
  }),
  Object.freeze({
    keyId: "reviewer-key-b",
    reviewerId: "reviewer-b",
    algorithm: "Ed25519" as const,
    publicKeyHex: "33".repeat(32),
    status: "active" as const,
    validFrom: "2026-01-01T00:00:00.000Z",
    validUntil: "2027-01-01T00:00:00.000Z",
    revokedAt: null,
    allowedRepositoryFullNames: Object.freeze(["Bhoa12/atlas-cosmere"]),
  }),
]);

const context: HoidEvidenceBalanceReviewSignatureContext = Object.freeze({
  schemaVersion: 1,
  repositoryFullName: "Bhoa12/atlas-cosmere",
  pullRequestNumber: 315,
  baseRef: "feat/hoid-ia-core-run421",
  baseSha: "a".repeat(40),
  headRef: "feat/hoid-ia-core-run422",
  headSha: "b".repeat(40),
});

const evidence: readonly HoidExactEvidenceRecord[] = Object.freeze([
  Object.freeze({
    id: "synthetic.evidence.alpha",
    aliases: Object.freeze(["Entidad Alfa sintética"]),
    kind: "character" as const,
    provenance: "verified" as const,
    summary: "Resumen editorial original y sintético de la evidencia alfa.",
  }),
  Object.freeze({
    id: "synthetic.evidence.beta",
    aliases: Object.freeze(["Entidad Beta sintética"]),
    kind: "character" as const,
    provenance: "verified" as const,
    summary: "Resumen editorial original y sintético de la evidencia beta.",
  }),
]);

function chapter(bookId: string, chapterNumber: number) {
  const result = createHoidChapterReference(bookId, { chapterNumber });
  if (result.status !== "ready") throw new Error("Synthetic chapter reference unavailable");
  return result.reference;
}

const policies: readonly HoidExactUnitEvidencePolicy[] = Object.freeze(
  evidence.map(item => Object.freeze({
    schemaVersion: 2 as const,
    evidenceId: item.id,
    source: chapter("twok", 2),
    firstSafeAppearance: chapter("twok", 2),
    unlock: chapter("twok", 3),
  })),
);

const claimCore = Object.freeze({
  id: "claim.receipt.ledger.synthetic",
  text: "Afirmación editorial sintética para probar el registro de recibos.",
  intent: "explain" as const,
  evidenceIds: Object.freeze(evidence.map(item => item.id)),
  assertionKind: "theory" as const,
});

const attestation = createHoidExactApprovedClaimAttestation(
  claimCore,
  evidence,
  policies,
  Object.freeze({
    reviewerId: "original-approver",
    reviewedAt: "2026-11-24T18:10:00.000Z",
  }),
);
if (attestation.status !== "valid") throw new Error("Synthetic exact-unit attestation failed");

const claim: HoidExactApprovedClaim = Object.freeze({
  ...claimCore,
  integrity: attestation.integrity,
  review: attestation.review,
});

function reviewer(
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
      rationale: "Justificación editorial sintética que no debe persistirse.",
    }))),
  });
}

function createBalance(): HoidEvidenceBalanceReviewResult {
  return reviewHoidEpistemicEvidenceBalance({
    claim,
    evidence,
    policies,
    reviews: Object.freeze([
      reviewer("reviewer-a", ["supports", "challenges"]),
      reviewer("reviewer-b", ["supports", "challenges"]),
    ]),
  });
}

function fakeSignature(message: string, publicKeyHex: string): string {
  return sha256Hex(message + "|" + publicKeyHex).repeat(2);
}

const fakeVerifier: HoidEd25519VerificationPort = Object.freeze({
  async verify(input: { publicKeyHex: string; message: string; signatureHex: string }): Promise<boolean> {
    return input.signatureHex === fakeSignature(input.message, input.publicKeyHex);
  },
});

function createTrustRegistry(): HoidReviewerTrustRegistry {
  const unsigned: HoidReviewerTrustRegistryUnsigned = Object.freeze({
    schemaVersion: 1,
    revision: 7,
    issuedAt: "2026-11-20T00:00:00.000Z",
    expiresAt: "2026-12-01T00:00:00.000Z",
    keys: reviewerKeys,
  });
  const message = buildHoidReviewerTrustRegistrySigningMessage(unsigned);
  if (!message) throw new Error("Synthetic trust registry payload invalid");
  return Object.freeze({
    ...unsigned,
    rootSignature: Object.freeze({
      algorithm: "Ed25519" as const,
      keyId: rootKey.keyId,
      signatureHex: fakeSignature(message, rootKey.publicKeyHex),
    }),
  });
}

const trustRegistry = createTrustRegistry();

function signaturesFor(balance: HoidEvidenceBalanceReviewResult): readonly HoidEvidenceBalanceReviewSignatureEnvelope[] {
  return Object.freeze(reviewerKeys.map(key => {
    const message = buildHoidEvidenceBalanceReviewSigningMessage(
      balance,
      context,
      key.reviewerId,
      key.keyId,
    );
    if (!message) throw new Error("Synthetic reviewer message unavailable");
    return Object.freeze({
      schemaVersion: 1 as const,
      algorithm: "Ed25519" as const,
      reviewerId: key.reviewerId,
      keyId: key.keyId,
      signatureHex: fakeSignature(message, key.publicKeyHex),
    });
  }));
}

function createMemoryStore() {
  let snapshot: HoidEvidenceBalanceReceiptLedgerSnapshot = Object.freeze({
    schemaVersion: 1,
    generation: 0,
    headSequence: 0,
    headDigest: HOID_EVIDENCE_BALANCE_RECEIPT_GENESIS_DIGEST,
    records: Object.freeze([]),
  });
  let failNextAppend = false;
  const store: HoidEvidenceBalanceReceiptLedgerStorePort = Object.freeze({
    async read() { return snapshot; },
    async append(expected, serializedRecord) {
      if (failNextAppend) {
        failNextAppend = false;
        return "unavailable";
      }
      if (expected.generation !== snapshot.generation ||
          expected.sequence !== snapshot.headSequence ||
          expected.digest !== snapshot.headDigest) return "conflict";
      let record: unknown;
      try { record = JSON.parse(serializedRecord) as unknown; } catch { return "unavailable"; }
      const validated = validateHoidEvidenceBalanceReceiptLedgerSnapshot(Object.freeze({
        schemaVersion: 1,
        generation: snapshot.generation + 1,
        headSequence: snapshot.headSequence + 1,
        headDigest: (record as { recordDigest?: string }).recordDigest,
        records: Object.freeze([...snapshot.records, record]),
      }));
      if (!validated) return "unavailable";
      snapshot = validated;
      return "appended";
    },
  });
  return {
    store,
    inspect: () => snapshot,
    failAppend: () => { failNextAppend = true; },
    corrupt: (transform: (record: unknown) => unknown) => {
      const records = [...snapshot.records];
      if (records.length === 0) return;
      records[records.length - 1] = transform(records[records.length - 1]) as HoidEvidenceBalanceReceiptLedgerSnapshot["records"][number];
      snapshot = Object.freeze({ ...snapshot, records: Object.freeze(records) });
    },
    replace: (next: HoidEvidenceBalanceReceiptLedgerSnapshot) => { snapshot = next; },
  };
}

function createMemoryAnchor() {
  let head: HoidEvidenceBalanceReceiptHead | null = null;
  let failNextSave = false;
  const anchor: HoidEvidenceBalanceReceiptLedgerAnchorPort = Object.freeze({
    async read() { return head; },
    async compareAndSwap(expected, next) {
      if (failNextSave) {
        failNextSave = false;
        return "unavailable";
      }
      if (JSON.stringify(head) !== JSON.stringify(expected)) return "conflict";
      head = Object.freeze({ ...next });
      return "saved";
    },
  });
  return {
    anchor,
    inspect: () => head,
    failSave: () => { failNextSave = true; },
    set: (next: HoidEvidenceBalanceReceiptHead | null) => { head = next; },
  };
}

function dependencies(
  store: HoidEvidenceBalanceReceiptLedgerStorePort,
  anchor: HoidEvidenceBalanceReceiptLedgerAnchorPort,
  signal?: AbortSignal,
) {
  return Object.freeze({ store, anchor, rootKey, verifier: fakeVerifier, signal });
}

describe("Hoid append-only authenticated evidence-balance receipt ledger", () => {
  it("appends a root-registry-verified dual-review receipt and advances the separate anchor", async () => {
    const balance = createBalance();
    const local = createMemoryStore();
    const anchor = createMemoryAnchor();
    const result = await appendHoidEvidenceBalanceReceipt(
      balance, context, signaturesFor(balance), trustRegistry, now, 7,
      dependencies(local.store, anchor.anchor),
    );
    expect(result).toMatchObject({
      status: "appended",
      sequence: 1,
      registryRevision: 7,
      providerEgress: "none",
      authorizationEffect: "none",
      spoilerUnlockEffect: "none",
      productionAuthority: "none",
    });
    expect(local.inspect().headSequence).toBe(1);
    expect(anchor.inspect()).toEqual({
      sequence: 1,
      digest: local.inspect().headDigest,
    });
  });

  it("is idempotent for the same assessment and exact PR context", async () => {
    const balance = createBalance();
    const local = createMemoryStore();
    const anchor = createMemoryAnchor();
    const deps = dependencies(local.store, anchor.anchor);
    const first = await appendHoidEvidenceBalanceReceipt(
      balance, context, signaturesFor(balance), trustRegistry, now, 7, deps,
    );
    const second = await appendHoidEvidenceBalanceReceipt(
      balance, context, signaturesFor(balance), trustRegistry, now, 7, deps,
    );
    expect(first.status).toBe("appended");
    expect(second).toMatchObject({ status: "already-present", sequence: 1 });
    expect(local.inspect().records).toHaveLength(1);
  });

  it("rejects a tampered signature before any local write", async () => {
    const balance = createBalance();
    const local = createMemoryStore();
    const anchor = createMemoryAnchor();
    const signatures = [...signaturesFor(balance)];
    signatures[0] = Object.freeze({ ...signatures[0], signatureHex: "ff".repeat(64) });
    const result = await appendHoidEvidenceBalanceReceipt(
      balance, context, signatures, trustRegistry, now, 7,
      dependencies(local.store, anchor.anchor),
    );
    expect(result).toMatchObject({ status: "invalid", reason: "signature-verification-failed" });
    expect(local.inspect().headSequence).toBe(0);
    expect(anchor.inspect()).toBeNull();
  });

  it("rejects a copied or JSON-restored review result", async () => {
    const balance = createBalance();
    const copied = JSON.parse(JSON.stringify(balance)) as HoidEvidenceBalanceReviewResult;
    const local = createMemoryStore();
    const anchor = createMemoryAnchor();
    const result = await appendHoidEvidenceBalanceReceipt(
      copied, context, signaturesFor(balance), trustRegistry, now, 7,
      dependencies(local.store, anchor.anchor),
    );
    expect(result).toMatchObject({ status: "invalid", reason: "invalid-input" });
    expect(local.inspect().headSequence).toBe(0);
  });

  it("does not persist rationales, claim prose, evidence IDs or chapter locators", async () => {
    const balance = createBalance();
    const local = createMemoryStore();
    const anchor = createMemoryAnchor();
    await appendHoidEvidenceBalanceReceipt(
      balance, context, signaturesFor(balance), trustRegistry, now, 7,
      dependencies(local.store, anchor.anchor),
    );
    const serialized = JSON.stringify(local.inspect());
    expect(serialized).not.toContain("Justificación editorial sintética");
    expect(serialized).not.toContain("Afirmación editorial sintética");
    expect(serialized).not.toContain("synthetic.evidence.alpha");
    expect(serialized).not.toContain("chapterNumber");
    expect(serialized).toContain("assessmentDigest");
    expect(serialized).toContain("signatureHex");
  });

  it("rejects a different PR head because reviewer signatures bind the exact context", async () => {
    const balance = createBalance();
    const local = createMemoryStore();
    const anchor = createMemoryAnchor();
    const changed = Object.freeze({ ...context, headSha: "c".repeat(40) });
    const result = await appendHoidEvidenceBalanceReceipt(
      balance, changed, signaturesFor(balance), trustRegistry, now, 7,
      dependencies(local.store, anchor.anchor),
    );
    expect(result).toMatchObject({ status: "invalid", reason: "signature-verification-failed" });
    expect(local.inspect().headSequence).toBe(0);
  });

  it("detects local record tampering through the hash chain", async () => {
    const balance = createBalance();
    const local = createMemoryStore();
    const anchor = createMemoryAnchor();
    const deps = dependencies(local.store, anchor.anchor);
    await appendHoidEvidenceBalanceReceipt(
      balance, context, signaturesFor(balance), trustRegistry, now, 7, deps,
    );
    local.corrupt(record => ({ ...(record as object), assessmentDigest: "f".repeat(64) }));
    const result = await appendHoidEvidenceBalanceReceipt(
      balance, context, signaturesFor(balance), trustRegistry, now, 7, deps,
    );
    expect(result).toMatchObject({ status: "invalid", reason: "invalid-ledger" });
  });

  it("detects a secure anchor ahead of the local ledger as rollback", async () => {
    const balance = createBalance();
    const local = createMemoryStore();
    const anchor = createMemoryAnchor();
    anchor.set({ sequence: 2, digest: "c".repeat(64) });
    const result = await appendHoidEvidenceBalanceReceipt(
      balance, context, signaturesFor(balance), trustRegistry, now, 7,
      dependencies(local.store, anchor.anchor),
    );
    expect(result).toMatchObject({ status: "invalid", reason: "anchor-ahead" });
    expect(local.inspect().headSequence).toBe(0);
  });

  it("does not append when the anchor digest differs at the current sequence", async () => {
    const balance = createBalance();
    const local = createMemoryStore();
    const anchor = createMemoryAnchor();
    const deps = dependencies(local.store, anchor.anchor);
    await appendHoidEvidenceBalanceReceipt(
      balance, context, signaturesFor(balance), trustRegistry, now, 7, deps,
    );
    anchor.set({ sequence: 1, digest: "c".repeat(64) });
    const result = await appendHoidEvidenceBalanceReceipt(
      balance, context, signaturesFor(balance), trustRegistry, now, 7, deps,
    );
    expect(result).toMatchObject({ status: "invalid", reason: "anchor-mismatch" });
    expect(local.inspect().headSequence).toBe(1);
  });

  it("reports an anchor-pending commit and recovers the single unanchored tail after a crash", async () => {
    const balance = createBalance();
    const local = createMemoryStore();
    const anchor = createMemoryAnchor();
    anchor.failSave();
    const deps = dependencies(local.store, anchor.anchor);
    const appended = await appendHoidEvidenceBalanceReceipt(
      balance, context, signaturesFor(balance), trustRegistry, now, 7, deps,
    );
    expect(appended).toMatchObject({ status: "anchor-pending", sequence: 1 });
    expect(anchor.inspect()).toBeNull();

    const reconciled = await reconcileHoidEvidenceBalanceReceiptLedgerAnchor(deps);
    expect(reconciled).toMatchObject({ status: "reconciled", head: { sequence: 1 } });
    expect(anchor.inspect()).toEqual({
      sequence: 1,
      digest: local.inspect().headDigest,
    });
  });

  it("does not reconcile an unanchored record whose detached signatures were altered", async () => {
    const balance = createBalance();
    const local = createMemoryStore();
    const anchor = createMemoryAnchor();
    anchor.failSave();
    const deps = dependencies(local.store, anchor.anchor);
    await appendHoidEvidenceBalanceReceipt(
      balance, context, signaturesFor(balance), trustRegistry, now, 7, deps,
    );
    local.corrupt(record => {
      const value = record as { reviewers: readonly { signatureHex: string }[] };
      return {
        ...(record as object),
        reviewers: value.reviewers.map(item => ({ ...item, signatureHex: "f".repeat(128) })),
      };
    });
    const result = await reconcileHoidEvidenceBalanceReceiptLedgerAnchor(deps);
    expect(result).toMatchObject({ status: "invalid", reason: "invalid-ledger" });
    expect(anchor.inspect()).toBeNull();
  });

  it("rejects an anchor ahead of an empty local ledger during reconciliation", async () => {
    const local = createMemoryStore();
    const anchor = createMemoryAnchor();
    anchor.set({ sequence: 1, digest: "a".repeat(64) });
    const result = await reconcileHoidEvidenceBalanceReceiptLedgerAnchor(
      dependencies(local.store, anchor.anchor),
    );
    expect(result).toMatchObject({ status: "invalid", reason: "rollback-detected" });
  });

  it("validates the empty genesis snapshot and keeps the genesis digest stable", () => {
    const empty = Object.freeze({
      schemaVersion: 1,
      generation: 0,
      headSequence: 0,
      headDigest: HOID_EVIDENCE_BALANCE_RECEIPT_GENESIS_DIGEST,
      records: Object.freeze([]),
    });
    expect(validateHoidEvidenceBalanceReceiptLedgerSnapshot(empty)).toEqual(empty);
  });

  it("does not write when the store reports a compare-and-swap conflict or failure", async () => {
    const balance = createBalance();
    const local = createMemoryStore();
    const anchor = createMemoryAnchor();
    local.failAppend();
    const result = await appendHoidEvidenceBalanceReceipt(
      balance, context, signaturesFor(balance), trustRegistry, now, 7,
      dependencies(local.store, anchor.anchor),
    );
    expect(result.status).toBe("unavailable");
    expect(anchor.inspect()).toBeNull();
  });

  it("stops before storage when the caller has aborted", async () => {
    const balance = createBalance();
    const local = createMemoryStore();
    const anchor = createMemoryAnchor();
    const controller = new AbortController();
    controller.abort();
    const result = await appendHoidEvidenceBalanceReceipt(
      balance, context, signaturesFor(balance), trustRegistry, now, 7,
      dependencies(local.store, anchor.anchor, controller.signal),
    );
    expect(result.status).toBe("aborted");
    expect(local.inspect().headSequence).toBe(0);
  });
});
