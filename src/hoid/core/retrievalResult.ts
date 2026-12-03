/**
 * Provider-neutral retrieval outcome contract for Hoid IA.
 * Passage payloads are ephemeral private-runtime data: never log or persist them.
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
  readonly passage: string;
}
export type RetrievalResult =
  | { readonly status: "retrieved"; readonly evidence: RetrievedEvidence }
  | { readonly status: "unavailable"; readonly reason: "not-found" | "source-error" | "ambiguous" }
  | { readonly status: "not-checked" };
export type RetrievalValidation =
  | { readonly ok: true; readonly value: RetrievalResult }
  | { readonly ok: false; readonly code: "malformed" | "invalid-coordinate" | "empty-passage" };

type DataRecord = Record<string, unknown>;

/** Read own data properties only; reject accessors and exotic prototypes. */
function snapshot(value: unknown, keys: readonly string[]): DataRecord | null {
  if (value === null || typeof value !== "object" || Array.isArray(value)) return null;
  const proto = Object.getPrototypeOf(value);
  if (proto !== Object.prototype && proto !== null) return null;
  const ownKeys = Reflect.ownKeys(value);
  if (ownKeys.length !== keys.length || ownKeys.some(k => typeof k !== "string" || !keys.includes(k))) return null;
  const out: DataRecord = Object.create(null);
  for (const key of keys) {
    const descriptor = Object.getOwnPropertyDescriptor(value, key);
    if (!descriptor || !("value" in descriptor)) return null;
    out[key] = descriptor.value;
  }
  return out;
}

/**
 * Structural validation only. It does not prove source provenance, claim support,
 * or spoiler eligibility; those remain separate host-authorized decisions.
 */
export function validateRetrievalResult(input: unknown): RetrievalValidation {
  try {
    const top = snapshot(input, ["status", ...(input && typeof input === "object" && !Array.isArray(input) &&
      Object.getOwnPropertyDescriptor(input, "status")?.value === "retrieved"
      ? ["evidence"] : Object.getOwnPropertyDescriptor(input as object, "status")?.value === "unavailable"
        ? ["reason"] : [])]);
    if (!top) return { ok: false, code: "malformed" };

    if (top.status === "not-checked") {
      return { ok: true, value: { status: "not-checked" } };
    }
    if (top.status === "unavailable") {
      const reason = top.reason;
      if (reason !== "not-found" && reason !== "source-error" && reason !== "ambiguous") {
        return { ok: false, code: "malformed" };
      }
      return { ok: true, value: { status: "unavailable", reason } };
    }
    if (top.status !== "retrieved") return { ok: false, code: "malformed" };

    const e = snapshot(top.evidence, ["evidenceId", "source", "passage"]);
    if (!e || typeof e.evidenceId !== "string" || !e.evidenceId.trim() ||
        typeof e.passage !== "string" || !e.passage.trim()) {
      return { ok: false, code: "empty-passage" };
    }
    const s = snapshot(e.source, ["workId", "editionId", "manifestRevision", "sectionId"]);
    if (!s || !["workId", "editionId", "manifestRevision", "sectionId"].every(
      key => typeof s[key] === "string" && (s[key] as string).trim().length > 0
    )) return { ok: false, code: "invalid-coordinate" };

    return {
      ok: true,
      value: {
        status: "retrieved",
        evidence: {
          evidenceId: e.evidenceId,
          source: {
            workId: s.workId as string,
            editionId: s.editionId as string,
            manifestRevision: s.manifestRevision as string,
            sectionId: s.sectionId as string,
          },
          passage: e.passage,
        },
      },
    };
  } catch {
    return { ok: false, code: "malformed" };
  }
}
