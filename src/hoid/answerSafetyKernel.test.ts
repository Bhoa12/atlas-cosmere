import { describe, expect, it } from "vitest";
import {
  runHoidAnswerSafetyKernel,
  type HoidAnswerSafetyDependencies,
  type HoidEvidenceRecord,
  type HoidProgressSnapshot,
  type HoidProviderEvidence,
} from "./answerSafetyKernel";
import { sha256Hex } from "./sha256";

const navigationSha256 = "85c53b4a8a24bffdd1c2cbba99bcd5da47d47b78589d784047e0fcb9cfab7aee";
const sourceFingerprint = "cfc6a6057a477cfba6e7795d30dca2324a97a5dbdefa86b6500aa437a625844a";
const summaryText = "Resumen original verificado para la prueba.";

function progress(
  revision = "revision-1",
  readThrough: Readonly<Record<string, number>> = { tfe: 5, twok: 10 },
): HoidProgressSnapshot {
  return Object.freeze({
    revision,
    readThrough: Object.freeze({ ...readThrough }),
  });
}

function evidence(overrides: Partial<HoidEvidenceRecord> = {}): HoidEvidenceRecord {
  const text = overrides.text ?? summaryText;
  return Object.freeze({
    id: "evidence-tfe-1",
    sourceWorkId: "tfe",
    sourceChapter: 1,
    editionId: "cosmere-epub-merged-v1",
    navigationSha256,
    sourceFingerprint,
    summaryFingerprint: sha256Hex(text.trim()),
    editorialBundleFingerprint: "b".repeat(64),
    approvalReceiptFingerprint: "c".repeat(64),
    contentKind: "original-summary",
    text,
    unlockRequirements: Object.freeze([]),
    ...overrides,
  });
}

function dependencies(options: Readonly<{
  snapshots?: readonly unknown[];
  candidates?: unknown;
  generated?: unknown;
  onGenerate?: (input: Parameters<HoidAnswerSafetyDependencies["generator"]["generate"]>[0]) => void;
  onVerify?: (input: Parameters<HoidAnswerSafetyDependencies["claimVerifier"]["verifyClaims"]>[0]) => void;
  retrieveError?: boolean;
  generateError?: boolean;
  progressTrusted?: boolean;
  evidenceTrusted?: boolean;
  verificationError?: boolean;
  verificationDecision?: "supported" | "unsupported" | "uncertain";
  verificationEvidenceIds?: readonly string[];
}> = {}): HoidAnswerSafetyDependencies {
  const snapshots = options.snapshots ?? [progress(), progress()];
  let snapshotIndex = 0;

  return {
    progress: {
      readSnapshot: async () => {
        const selected = snapshots[Math.min(snapshotIndex, snapshots.length - 1)];
        snapshotIndex += 1;
        return selected;
      },
    },
    progressTrust: {
      verifySnapshot: async () => options.progressTrusted ?? true,
    },
    evidence: {
      retrieve: async () => {
        if (options.retrieveError) throw new Error("retrieval unavailable");
        return options.candidates ?? [evidence()];
      },
    },
    evidenceTrust: {
      verifyApprovedEvidence: async () => options.evidenceTrusted ?? true,
    },
    generator: {
      generate: async input => {
        options.onGenerate?.(input);
        if (options.generateError) throw new Error("provider unavailable");
        return options.generated ?? {
          claims: [{
            id: "claim-1",
            intent: "explanation",
            text: "Explicación limitada a la evidencia autorizada.",
            evidenceIds: ["e0"],
          }],
        };
      },
    },
    claimVerifier: {
      verifyClaims: async input => {
        if (options.verificationError) throw new Error("claim verifier unavailable");
        options.onVerify?.(input);
        return input.claims.map(claim => ({
          claimId: claim.id,
          decision: options.verificationDecision ?? "supported",
          evidenceIds: options.verificationEvidenceIds ?? claim.evidenceIds,
        }));
      },
    },
  };
}

describe("Hoid provider-neutral answer safety kernel", () => {
  it("sends only source-bound, editorially approved evidence unlocked by the trusted snapshot", async () => {
    let sentEvidence: readonly HoidProviderEvidence[] = [];
    const blocked = evidence({
      id: "evidence-cross-book",
      unlockRequirements: Object.freeze([{ workId: "twok", chapter: 11 }]),
    });

    const result = await runHoidAnswerSafetyKernel(
      { query: "Explica este concepto", intent: "explanation" },
      dependencies({
        candidates: [evidence(), blocked],
        onGenerate: input => { sentEvidence = input.evidence; },
      }),
    );

    expect(result.status).toBe("answered");
    expect(sentEvidence.map(item => item.id)).toEqual(["e0"]);
    expect(Object.isFrozen(sentEvidence)).toBe(true);
    if (result.status === "answered") {
      expect(result.claims[0].sources).toEqual([{
        evidenceId: "evidence-tfe-1",
        workId: "tfe",
        chapter: 1,
      }]);
    }
  });

  it("keeps source, unlock, fingerprint and progress metadata out of provider egress", async () => {
    const captured: {
      generationInput?: Parameters<HoidAnswerSafetyDependencies["generator"]["generate"]>[0];
      verificationInput?: Parameters<HoidAnswerSafetyDependencies["claimVerifier"]["verifyClaims"]>[0];
    } = {};
    const candidate = evidence({
      unlockRequirements: Object.freeze([{ workId: "twok", chapter: 10 }]),
    });

    const result = await runHoidAnswerSafetyKernel(
      { query: "Explica este concepto", intent: "explanation" },
      dependencies({
        candidates: [candidate],
        onGenerate: input => { captured.generationInput = input; },
        onVerify: input => { captured.verificationInput = input; },
      }),
    );

    expect(result.status).toBe("answered");
    const generationInput = captured.generationInput;
    const verificationInput = captured.verificationInput;
    expect(generationInput).toBeDefined();
    expect(verificationInput).toBeDefined();
    if (!generationInput || !verificationInput) return;

    expect(Object.keys(generationInput).sort()).toEqual(["evidence", "intent", "query"]);
    expect(generationInput.evidence).toEqual([{
      id: "e0",
      contentKind: "original-summary",
      text: summaryText,
    }]);
    expect(Object.isFrozen(generationInput.evidence)).toBe(true);
    expect(Object.isFrozen(generationInput.evidence[0])).toBe(true);

    expect(Object.keys(verificationInput).sort()).toEqual(["claims", "evidence", "intent"]);
    expect(verificationInput.evidence).toEqual([{ id: "e0", text: summaryText }]);
    expect(verificationInput.claims[0].evidenceIds).toEqual(["e0"]);
    expect(Object.isFrozen(verificationInput.evidence)).toBe(true);
    expect(Object.isFrozen(verificationInput.evidence[0])).toBe(true);

    const serialized = JSON.stringify({ generationInput, verificationInput });
    for (const forbidden of [
      "evidence-tfe-1",
      "sourceWorkId",
      "sourceChapter",
      "editionId",
      "navigationSha256",
      "sourceFingerprint",
      "summaryFingerprint",
      "editorialBundleFingerprint",
      "approvalReceiptFingerprint",
      "unlockRequirements",
      "progressRevision",
      "twok",
    ]) {
      expect(serialized).not.toContain(forbidden);
    }
  });

  it("keeps exact source provenance inside the returned citation boundary", async () => {
    const result = await runHoidAnswerSafetyKernel(
      { query: "Explica este concepto", intent: "explanation" },
      dependencies(),
    );

    expect(result.status).toBe("answered");
    if (result.status === "answered") {
      expect(result.claims[0].sources).toEqual([{
        evidenceId: "evidence-tfe-1",
        workId: "tfe",
        chapter: 1,
      }]);
    }
  });

  it("blocks generation when every candidate is beyond the reader's progress", async () => {
    let generated = false;
    const candidate = evidence({
      unlockRequirements: Object.freeze([{ workId: "tfe", chapter: 6 }]),
    });

    const result = await runHoidAnswerSafetyKernel(
      { query: "Pregunta sobre contenido posterior", intent: "explanation" },
      dependencies({
        candidates: [candidate],
        onGenerate: () => { generated = true; },
      }),
    );

    expect(result).toEqual({ status: "blocked-by-progress" });
    expect(generated).toBe(false);
  });

  it("requires every cross-work prerequisite, not just the evidence's source chapter", async () => {
    let generated = false;
    const candidate = evidence({
      unlockRequirements: Object.freeze([
        { workId: "twok", chapter: 10 },
        { workId: "wor", chapter: 1 },
      ]),
    });

    const result = await runHoidAnswerSafetyKernel(
      { query: "Conexión entre obras", intent: "explanation" },
      dependencies({
        candidates: [candidate],
        onGenerate: () => { generated = true; },
      }),
    );

    expect(result.status).toBe("blocked-by-progress");
    expect(generated).toBe(false);
  });

  it("fails closed for a progress snapshot that the trust port does not authenticate", async () => {
    let retrieved = false;
    const deps = dependencies({ progressTrusted: false });
    const guarded: HoidAnswerSafetyDependencies = {
      ...deps,
      evidence: {
        retrieve: async () => {
          retrieved = true;
          return [evidence()];
        },
      },
    };

    const result = await runHoidAnswerSafetyKernel(
      { query: "Pregunta", intent: "explanation" },
      guarded,
    );

    expect(result).toEqual({ status: "invalid-progress" });
    expect(retrieved).toBe(false);
  });

  it("rejects source hashes that are syntactically valid but not in the inspected-document allowlist", async () => {
    const result = await runHoidAnswerSafetyKernel(
      { query: "Pregunta", intent: "explanation" },
      dependencies({ candidates: [evidence({ sourceFingerprint: "d".repeat(64) })] }),
    );

    expect(result.status).toBe("invalid-evidence");
  });

  it("rejects an unknown bibliography work and a mismatched summary fingerprint", async () => {
    const unknownWork = await runHoidAnswerSafetyKernel(
      { query: "Pregunta", intent: "explanation" },
      dependencies({ candidates: [evidence({ sourceWorkId: "future-book" })] }),
    );
    const mismatchedSummary = await runHoidAnswerSafetyKernel(
      { query: "Pregunta", intent: "explanation" },
      dependencies({ candidates: [evidence({ summaryFingerprint: "e".repeat(64) })] }),
    );

    expect(unknownWork.status).toBe("invalid-evidence");
    expect(mismatchedSummary.status).toBe("invalid-evidence");
  });

  it("rejects duplicate evidence identities and malformed editorial fingerprints", async () => {
    const duplicate = evidence();
    const duplicateResult = await runHoidAnswerSafetyKernel(
      { query: "Pregunta", intent: "explanation" },
      dependencies({ candidates: [duplicate, duplicate] }),
    );
    const malformedResult = await runHoidAnswerSafetyKernel(
      { query: "Pregunta", intent: "explanation" },
      dependencies({ candidates: [evidence({ approvalReceiptFingerprint: "bad" })] }),
    );

    expect(duplicateResult.status).toBe("invalid-evidence");
    expect(malformedResult.status).toBe("invalid-evidence");
  });

  it("rejects evidence whose editorial approval port does not authenticate its receipt", async () => {
    let generated = false;
    const result = await runHoidAnswerSafetyKernel(
      { query: "Pregunta", intent: "explanation" },
      dependencies({
        evidenceTrusted: false,
        onGenerate: () => { generated = true; },
      }),
    );

    expect(result.status).toBe("invalid-evidence");
    expect(generated).toBe(false);
  });

  it("rejects claims that cite evidence not supplied to the provider", async () => {
    const result = await runHoidAnswerSafetyKernel(
      { query: "Pregunta", intent: "explanation" },
      dependencies({
        generated: {
          claims: [{
            id: "claim-1",
            intent: "explanation",
            text: "Afirmación sin procedencia autorizada.",
            evidenceIds: ["evidence-tfe-1"],
          }],
        },
      }),
    );

    expect(result).toEqual({ status: "unsafe-output" });
  });

  it("rejects a provider that changes the requested intent", async () => {
    const result = await runHoidAnswerSafetyKernel(
      { query: "Recomiéndame una lectura", intent: "recommendation" },
      dependencies({
        generated: {
          claims: [{
            id: "claim-1",
            intent: "explanation",
            text: "Una explicación no es una recomendación.",
            evidenceIds: ["evidence-tfe-1"],
          }],
        },
      }),
    );

    expect(result).toEqual({ status: "unsafe-output" });
  });

  it("requires a semantic-support verdict for every claim and exact evidence binding", async () => {
    const unsupported = await runHoidAnswerSafetyKernel(
      { query: "Pregunta", intent: "explanation" },
      dependencies({ verificationDecision: "unsupported" }),
    );
    const mismatchedEvidence = await runHoidAnswerSafetyKernel(
      { query: "Pregunta", intent: "explanation" },
      dependencies({ verificationEvidenceIds: ["different-evidence"] }),
    );

    expect(unsupported.status).toBe("unsafe-output");
    expect(mismatchedEvidence.status).toBe("unsafe-output");
  });

  it("discards a generated answer if reading progress changes during generation or verification", async () => {
    const result = await runHoidAnswerSafetyKernel(
      { query: "Pregunta", intent: "explanation" },
      dependencies({
        snapshots: [
          progress("revision-1", { tfe: 5 }),
          progress("revision-2", { tfe: 6 }),
        ],
      }),
    );

    expect(result).toEqual({ status: "progress-changed" });
  });

  it("detects position changes even if a broken store reuses the same revision", async () => {
    const result = await runHoidAnswerSafetyKernel(
      { query: "Pregunta", intent: "explanation" },
      dependencies({
        snapshots: [
          progress("revision-reused", { tfe: 5 }),
          progress("revision-reused", { tfe: 4 }),
        ],
      }),
    );

    expect(result).toEqual({ status: "progress-changed" });
  });

  it("does not call generation when retrieval returns no evidence", async () => {
    let generated = false;
    const result = await runHoidAnswerSafetyKernel(
      { query: "Pregunta", intent: "explanation" },
      dependencies({
        candidates: [],
        onGenerate: () => { generated = true; },
      }),
    );

    expect(result).toEqual({ status: "insufficient-evidence" });
    expect(generated).toBe(false);
  });

  it("returns bounded failures when retrieval, generation or verification throws", async () => {
    const retrievalResult = await runHoidAnswerSafetyKernel(
      { query: "Pregunta", intent: "explanation" },
      dependencies({ retrieveError: true }),
    );
    const providerResult = await runHoidAnswerSafetyKernel(
      { query: "Pregunta", intent: "explanation" },
      dependencies({ generateError: true }),
    );
    const verifierResult = await runHoidAnswerSafetyKernel(
      { query: "Pregunta", intent: "explanation" },
      dependencies({ verificationError: true }),
    );

    expect(retrievalResult).toEqual({ status: "evidence-unavailable" });
    expect(providerResult).toEqual({ status: "provider-failed" });
    expect(verifierResult).toEqual({ status: "verification-unavailable" });
  });

  it("rejects empty or malformed requests without reading progress", async () => {
    let read = false;
    const deps = dependencies();
    const guarded: HoidAnswerSafetyDependencies = {
      ...deps,
      progress: {
        readSnapshot: async () => {
          read = true;
          return progress();
        },
      },
    };

    const result = await runHoidAnswerSafetyKernel(
      { query: "   ", intent: "explanation" },
      guarded,
    );

    expect(result).toEqual({ status: "invalid-request" });
    expect(read).toBe(false);
  });

  it("applies the same evidence, editorial and claim-verification gates to recommendations", async () => {
    const result = await runHoidAnswerSafetyKernel(
      { query: "Qué podría leer después", intent: "recommendation" },
      dependencies({
        generated: {
          claims: [{
            id: "recommendation-1",
            intent: "recommendation",
            text: "Una recomendación respaldada por metadatos autorizados.",
            evidenceIds: ["e0"],
          }],
        },
      }),
    );

    expect(result.status).toBe("answered");
    if (result.status === "answered") {
      expect(result.claims[0].intent).toBe("recommendation");
    }
  });
});
