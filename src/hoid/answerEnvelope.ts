/**
 * Provider-neutral answer envelope for Hoid.
 *
 * Structural validation only: this module does not prove that a claim is
 * semantically supported or spoiler-safe. Those checks belong to trusted
 * evidence authorization and policy services before rendering.
 */

export type AuthorizedEvidence = {
  id: string;
  workId: string;
  editionId: string;
  manifestRevision: string;
  locator: string;
};

export type AnswerClaim = {
  text: string;
  evidenceIds: string[];
};

export type HoidAnswer = {
  requestId: string;
  progressRevision: string;
  claims: AnswerClaim[];
  abstention?: "insufficient-evidence" | "spoiler-risk" | "progress-unresolved";
};

export type AnswerValidation =
  | { ok: true; answer: HoidAnswer }
  | { ok: false; reason: "invalid-envelope" | "unknown-evidence" | "claim-without-evidence" };

export function validateAnswerEnvelope(
  value: unknown,
  authorizedEvidence: readonly AuthorizedEvidence[],
): AnswerValidation {
  if (!isRecord(value) ||
      typeof value.requestId !== "string" || value.requestId.length === 0 ||
      typeof value.progressRevision !== "string" || value.progressRevision.length === 0 ||
      !Array.isArray(value.claims)) {
    return { ok: false, reason: "invalid-envelope" };
  }

  const allowed = new Set(authorizedEvidence.map((item) => item.id));
  const claims: AnswerClaim[] = [];

  for (const raw of value.claims) {
    if (!isRecord(raw) || typeof raw.text !== "string" ||
        raw.text.trim().length === 0 || !Array.isArray(raw.evidenceIds) ||
        !raw.evidenceIds.every((id) => typeof id === "string")) {
      return { ok: false, reason: "invalid-envelope" };
    }
    if (raw.evidenceIds.length === 0) {
      return { ok: false, reason: "claim-without-evidence" };
    }
    if (!raw.evidenceIds.every((id) => allowed.has(id))) {
      return { ok: false, reason: "unknown-evidence" };
    }
    claims.push({ text: raw.text, evidenceIds: [...raw.evidenceIds] });
  }

  const abstention = value.abstention;
  if (abstention !== undefined &&
      abstention !== "insufficient-evidence" &&
      abstention !== "spoiler-risk" &&
      abstention !== "progress-unresolved") {
    return { ok: false, reason: "invalid-envelope" };
  }

  if (claims.length === 0 && abstention === undefined) {
    return { ok: false, reason: "invalid-envelope" };
  }

  return {
    ok: true,
    answer: {
      requestId: value.requestId,
      progressRevision: value.progressRevision,
      claims,
      ...(abstention === undefined ? {} : { abstention }),
    },
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
