import {
  safelyEvaluateAnswerCandidate,
  type AnswerCandidate,
  type AnswerGateResult,
} from "./safeEvaluateAnswerCandidate.ts";

export type PublicationResult =
  | { published: true; evidenceIds: readonly string[] }
  | { published: false; reason: "gate-denied"; gate: AnswerGateResult }
  | { published: false; reason: "invalid-publication-key" }
  | { published: false; reason: "progress-conflict" }
  | { published: false; reason: "publisher-error" };

/**
 * Final release boundary. The host callback MUST atomically compare the
 * current progress revision with expectedProgressRevision and publish only
 * when they match. The caller supplies a stable key reused across retries;
 * the host must make that key idempotent within the same transaction.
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
  }) => Promise<boolean>,
): Promise<PublicationResult> {
  if (typeof publicationKey !== "string" || publicationKey.trim().length === 0) {
    return { published: false, reason: "invalid-publication-key" };
  }

  const gate = safelyEvaluateAnswerCandidate(candidate);
  if (!gate.allowed) return { published: false, reason: "gate-denied", gate };

  try {
    const committed = await compareAndPublish({
      publicationKey,
      text: candidate.text,
      expectedProgressRevision: candidate.expectedProgressRevision,
      evidenceIds: gate.evidenceIds,
    });
    return committed
      ? { published: true, evidenceIds: gate.evidenceIds }
      : { published: false, reason: "progress-conflict" };
  } catch {
    return { published: false, reason: "publisher-error" };
  }
}
