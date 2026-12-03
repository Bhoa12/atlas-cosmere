/**
 * Provider-neutral retrieval outcome contract for Hoid IA.
 *
 * This module contains metadata contracts only. Retrieved passage text must remain
 * in the private runtime and must never be copied into logs, fixtures, or telemetry.
 */

export type RetrievalStatus = "retrieved" | "unavailable" | "not-checked";

export interface SourceCoordinate {
  readonly workId: string;
  readonly editionId: string;
  readonly manifestRevision: string;
  readonly sectionId: string;
}

export interface RetrievedEvidence {
  readonly evidenceId: string;
  readonly source: SourceCoordinate;
  /** Ephemeral private-runtime payload; never persist or log this field. */
  readonly passage: string;
}

export type RetrievalResult =
  | { readonly status: "retrieved"; readonly evidence: RetrievedEvidence }
  | { readonly status: "unavailable"; readonly reason: "not-found" | "source-error" | "ambiguous" }
  | { readonly status: "not-checked" };

export type RetrievalValidation =
  | { readonly ok: true; readonly value: RetrievalResult }
  | { readonly ok: false; readonly code: "malformed" | "invalid-coordinate" | "empty-passage" };

/**
 * Validate untrusted adapter output without trusting its discriminant or nested
 * values. Unknown shapes fail closed. This validates structure, not provenance,
 * semantic support, or spoiler permission.
 */
export function validateRetrievalResult(input: unknown): RetrievalValidation {
  try {
    if (input === null || typeof input !== "object" || Array.isArray(input)) {
      return { ok: false, code: "malformed" };
    }

    const record = input as Record<string, unknown>;
    const status = record.status;

    if (status === "not-checked") {
      if (Reflect.ownKeys(record).length !== 1) return { ok: false, code: "malformed" };
      return { ok: true, value: { status: "not-checked" } };
    }

    if (status === "unavailable") {
      if (Reflect.ownKeys(record).length !== 2) return { ok: false, code: "malformed" };
      const reason = record.reason;
      if (reason !== "not-found" && reason !== "source-error" && reason !== "ambiguous") {
        return { ok: false, code: "malformed" };
      }
      return { ok: true, value: { status: "unavailable", reason } };
    }

    if (status !== "retrieved" || Reflect.ownKeys(record).length !== 2) {
      return { ok: false, code: "malformed" };
    }

    const evidence = record.evidence;
    if (evidence === null || typeof evidence !== "object" || Array.isArray(evidence)) {
      return { ok: false, code: "malformed" };
    }
    const e = evidence as Record<string, unknown>;
    if (Reflect.ownKeys(e).length !== 3 || typeof e.evidenceId !== "string" ||
        e.evidenceId.trim() === "" || typeof e.passage !== "string" || e.passage.trim() === "") {
      return { ok: false, code: "empty-passage" };
    }

    const source = e.source;
    if (source === null || typeof source !== "object" || Array.isArray(source)) {
      return { ok: false, code: "invalid-coordinate" };
    }
    const s = source as Record<string, unknown>;
    if (Reflect.ownKeys(s).length !== 4 ||
        !["workId", "editionId", "manifestRevision", "sectionId"].every(
          key => typeof s[key] === "string" && (s[key] as string).trim() !== ""
        )) {
      return { ok: false, code: "invalid-coordinate" };
    }

    return {
      ok: true,
      value: {
        status: "retrieved",
        evidence: {
          evidenceId: e.evidenceId as string,
          source: {
            workId: s.workId as string,
            editionId: s.editionId as string,
            manifestRevision: s.manifestRevision as string,
            sectionId: s.sectionId as string,
          },
          passage: e.passage as string,
        },
      },
    };
  } catch {
    // Includes hostile proxy traps. Never authorize on reflection failure.
    return { ok: false, code: "malformed" };
  }
}
