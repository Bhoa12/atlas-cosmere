import { describe, expect, it } from "vitest";
import {
  runHoidAnswerSafetyKernel,
  type HoidAnswerSafetyDependencies,
  type HoidEvidenceRecord,
  type HoidProgressSnapshot,
} from "./answerSafetyKernel";

const fingerprint = "a".repeat(64);

function progress(
  revision = "revision-1",
  readThrough: Readonly<Record<string, number>> = { tfe: 5, twok: 10 },
): HoidProgressSnapshot {
  return Object.freeze({
    revision,
    trusted: true,
    readThrough: Object.freeze({ ...readThrough }),
  });
}

function evidence(overrides: Partial<HoidEvidenceRecord> = {}): HoidEvidenceRecord {
  return Object.freeze({
    id: "evidence-tfe-4",
    sourceWorkId: "tfe",
    sourceChapter: 4,
    sourceFingerprint: fingerprint,
    contentKind: "original-summary",
    text: "Resumen original verificado para la prueba.",
    unlockRequirements: Object.freeze([]),
    ...overrides,
  });
}

function dependencies(options: Readonly<{
  snapshots?: readonly unknown[];
  candidates?: unknown;
  generated?: unknown;
  onGenerate?: (input: Readonly<{ evidence: readonly HoidEvidenceRecord[] }>) => void;
  retrieveError?: boolean;
  generateError?: boolean;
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
    evidence: {
      retrieve: async () => {
        if (options.retrieveError) throw new Error("retrieval unavailable");
        return options.candidates ?? [evidence()];
      },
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
            evidenceIds: ["evidence-tfe-4"],
          }],
        };
      },
    },
  };
}

describe("Hoid provider-neutral answer safety kernel", () => {
  it("sends only evidence unlocked by the trusted reading snapshot", async () => {
    let sentEvidence: readonly HoidEvidenceRecord[] = [];
    const blocked = evidence({
      id: "evidence-cross-book",
      sourceWorkId: "tfe",
      sourceChapter: 3,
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
    expect(sentEvidence.map(item => item.id)).toEqual(["evidence-tfe-4"]);
    expect(Object.isFrozen(sentEvidence)).toBe(true);
    if (result.status === "answered") {
      expect(result.claims[0].sources).toEqual([{
        evidenceId: "evidence-tfe-4",
        workId: "tfe",
        chapter: 4,
      }]);
    }
  });

  it("blocks generation when every candidate is beyond the reader's progress", async () => {
    let generated = false;
    const result = await runHoidAnswerSafetyKernel(
      { query: "Pregunta sobre contenido posterior", intent: "explanation" },
      dependencies({
        candidates: [evidence({ sourceChapter: 6 })],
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

  it("fails closed for an untrusted progress snapshot before retrieval", async () => {
    let retrieved = false;
    const deps = dependencies({ snapshots: [{ ...progress(), trusted: false }] });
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

  it("rejects malformed or duplicate evidence identities", async () => {
    const duplicate = evidence();
    const duplicateResult = await runHoidAnswerSafetyKernel(
      { query: "Pregunta", intent: "explanation" },
      dependencies({ candidates: [duplicate, duplicate] }),
    );
    const malformedResult = await runHoidAnswerSafetyKernel(
      { query: "Pregunta", intent: "explanation" },
      dependencies({ candidates: [evidence({ sourceFingerprint: "not-a-sha256" })] }),
    );

    expect(duplicateResult.status).toBe("invalid-evidence");
    expect(malformedResult.status).toBe("invalid-evidence");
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
            evidenceIds: ["future-evidence"],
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
            evidenceIds: ["evidence-tfe-4"],
          }],
        },
      }),
    );

    expect(result).toEqual({ status: "unsafe-output" });
  });

  it("discards a generated answer if reading progress changes during generation", async () => {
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

  it("returns a bounded failure when retrieval or generation throws", async () => {
    const retrievalResult = await runHoidAnswerSafetyKernel(
      { query: "Pregunta", intent: "explanation" },
      dependencies({ retrieveError: true }),
    );
    const providerResult = await runHoidAnswerSafetyKernel(
      { query: "Pregunta", intent: "explanation" },
      dependencies({ generateError: true }),
    );

    expect(retrievalResult).toEqual({ status: "evidence-unavailable" });
    expect(providerResult).toEqual({ status: "provider-failed" });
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

  it("applies the same evidence gate to recommendations", async () => {
    const result = await runHoidAnswerSafetyKernel(
      { query: "Qué podría leer después", intent: "recommendation" },
      dependencies({
        generated: {
          claims: [{
            id: "recommendation-1",
            intent: "recommendation",
            text: "Una recomendación respaldada por metadatos autorizados.",
            evidenceIds: ["evidence-tfe-4"],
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
