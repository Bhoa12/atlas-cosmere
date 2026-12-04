import {
  safelyEvaluateAnswerCandidate,
  type AnswerCandidate,
  type AnswerGateResult,
} from "./safeEvaluateAnswerCandidate.ts";

export type AtomicPublicationOutcome =
  | { status: "committed" }
  | { status: "already-committed" }
  | { status: "progress-conflict" };

export type PublicationResult =
  | { published: true; replayed: boolean; evidenceIds: readonly string[] }
  | { published: false; reason: "gate-denied"; gate: AnswerGateResult }
  | { published: false; reason: "invalid-publication-key" }
  | { published: false; reason: "progress-conflict" }
  | { published: false; reason: "publisher-error" };

/**
 * Final release boundary. The host callback MUST atomically compare the
 * current progress revision and deduplicate publicationKey in the same
 * transaction as writing the answer and evidence IDs.
 *
 * Reusing a key with different content must be rejected by the host.
 * This module never writes storage itself.
 */
export async function publishAnswerCandidate(
  candidate: AnswerCandidate,
  publicationKey: string,
  compareAndPublish: (input: {
    publicationKey: string;
    text: string;
    expectedProgressRevision: string;
    evidenceIds: readonly string[];
  }) => Promise<AtomicPublicationOutcome>,
): Promise<PublicationResult> {
  if (typeof publicationKey !== "string" || publicationKey.trim().length === 0) {
    return { published: false, reason: "invalid-publication-key" };
  }

  const gate = safelyEvaluateAnswerCandidate(candidate);
  if (!gate.allowed) return { published: false, reason: "gate-denied", gate };

  try {
    const outcome = await compareAndPublish({
      publicationKey,
      text: candidate.text,
      expectedProgressRevision: candidate.expectedProgressRevision,
      evidenceIds: gate.evidenceIds,
    });

    if (outcome.status === "committed" || outcome.status === "already-committed") {
      return {
        published: true,
        replayed: outcome.status === "already-committed",
        evidenceIds: gate.evidenceIds,
      };
    }
    if (outcome.status === "progress-conflict") {
      return { published: false, reason: "progress-conflict" };
    }
    return { published: false, reason: "publisher-error" };
  } catch {
    return { published: false, reason: "publisher-error" };
  }
}
