import {
  safelyEvaluateAnswerCandidate,
  type AnswerCandidate,
  type AnswerGateResult,
} from "./safeEvaluateAnswerCandidate.ts";

export type PublicationResult =
  | { published: true; evidenceIds: readonly string[] }
  | { published: false; reason: "gate-denied"; gate: AnswerGateResult }
  | { published: false; reason: "progress-conflict" }
  | { published: false; reason: "publisher-error" };

/**
 * Final release boundary. The host callback MUST atomically compare the
 * current progress revision with expectedProgressRevision and publish only
 * when they match. This module never writes storage itself.
 */
export async function publishAnswerCandidate(
  candidate: AnswerCandidate,
  compareAndPublish: (input: {
    text: string;
    expectedProgressRevision: string;
    evidenceIds: readonly string[];
  }) => Promise<boolean>,
): Promise<PublicationResult> {
  const gate = safelyEvaluateAnswerCandidate(candidate);
  if (!gate.allowed) return { published: false, reason: "gate-denied", gate };

  try {
    const committed = await compareAndPublish({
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
