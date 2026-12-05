import { describe, expect, it, vi } from "vitest";
import { executeEvidenceDecision, type EvidenceDecisionPorts, type EvidenceDecisionSnapshot, type ProviderOutput } from "./evidenceDecisionTransaction";

const snapshot: EvidenceDecisionSnapshot = {
  requestId: "req-1",
  generation: 7,
  invalidationToken: "token-7",
  expiresAt: 10_000,
  approvedEvidence: [],
};

function ports(overrides: Partial<EvidenceDecisionPorts> = {}): EvidenceDecisionPorts {
  return {
    capture: vi.fn(async () => snapshot),
    authorize: vi.fn(async () => [{ evidenceId: "ev-1", opaquePayload: {} }]),
    generate: vi.fn(async () => ({ claims: [{ claimId: "c-1", text: "safe", evidenceIds: ["ev-1"] }] })),
    verify: vi.fn(async (output: ProviderOutput) => output.claims),
    isCurrent: vi.fn(async () => true),
    now: () => 100,
    ...overrides,
  };
}

describe("executeEvidenceDecision", () => {
  it("returns approved only after the snapshot remains current", async () => {
    const p = ports();
    await expect(executeEvidenceDecision("req-1", "question", p)).resolves.toEqual({
      status: "approved",
      claims: [{ claimId: "c-1", text: "safe", evidenceIds: ["ev-1"] }],
      generation: 7,
    });
    expect(p.isCurrent).toHaveBeenCalledWith(snapshot);
  });

  it("fails closed and never calls the provider when authorization returns no evidence", async () => {
    const p = ports({ authorize: vi.fn(async () => []) });
    await expect(executeEvidenceDecision("req-1", "question", p)).resolves.toEqual({
      status: "blocked", reason: "empty-evidence",
    });
    expect(p.generate).not.toHaveBeenCalled();
    expect(p.verify).not.toHaveBeenCalled();
  });

  it("returns explicit abstention when verification removes every claim", async () => {
    const p = ports({ verify: vi.fn(async () => []) });
    await expect(executeEvidenceDecision("req-1", "question", p)).resolves.toEqual({
      status: "abstained", reason: "no-supported-claims", generation: 7,
    });
    expect(p.isCurrent).toHaveBeenCalledWith(snapshot);
  });

  it("discards generated output when progress invalidates before display", async () => {
    const p = ports({ isCurrent: vi.fn(async () => false) });
    await expect(executeEvidenceDecision("req-1", "question", p)).resolves.toEqual({ status: "retry-required" });
  });

  it("fails closed when authorization cannot produce approved evidence", async () => {
    const p = ports({ authorize: vi.fn(async () => null) });
    await expect(executeEvidenceDecision("req-1", "question", p)).resolves.toEqual({
      status: "blocked", reason: "snapshot-invalid",
    });
    expect(p.generate).not.toHaveBeenCalled();
  });

  it("does not render a provider failure as factual fallback", async () => {
    const p = ports({ generate: vi.fn(async () => { throw new Error("offline"); }) });
    await expect(executeEvidenceDecision("req-1", "question", p)).resolves.toEqual({
      status: "blocked", reason: "provider-failure",
    });
  });

  it("rejects expired snapshots before authorization", async () => {
    const p = ports({ capture: vi.fn(async () => ({ ...snapshot, expiresAt: 99 })) });
    await expect(executeEvidenceDecision("req-1", "question", p)).resolves.toEqual({
      status: "blocked", reason: "snapshot-invalid",
    });
    expect(p.authorize).not.toHaveBeenCalled();
  });
});
