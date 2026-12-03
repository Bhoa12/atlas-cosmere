import {
  validateRetrievalResult,
  type RetrievalResult,
  type SourceCoordinate,
} from "./retrievalResult";

/** A provider adapter may return untrusted data; it cannot authorize evidence. */
export interface RetrievalRequest {
  readonly source: SourceCoordinate;
  readonly query: string;
}

export interface RetrievalAdapter {
  retrieve(request: RetrievalRequest, signal?: AbortSignal): Promise<unknown>;
}

export type AdapterBoundaryResult =
  | { readonly ok: true; readonly result: RetrievalResult }
  | { readonly ok: false; readonly code: "malformed-adapter-result" };

/**
 * Execute one adapter call and validate its shape.
 * Exceptions become a generic source-error; exception text and passage data
 * are deliberately not surfaced or logged.
 *
 * Provenance, semantic support, spoiler eligibility, and publication freshness
 * remain host responsibilities.
 */
export async function retrieveThroughBoundary(
  adapter: RetrievalAdapter,
  request: RetrievalRequest,
  signal?: AbortSignal,
): Promise<AdapterBoundaryResult> {
  let raw: unknown;
  try {
    raw = await adapter.retrieve(request, signal);
  } catch {
    return {
      ok: true,
      result: { status: "unavailable", reason: "source-error" },
    };
  }

  const checked = validateRetrievalResult(raw);
  if (!checked.ok) {
    return { ok: false, code: "malformed-adapter-result" };
  }
  return { ok: true, result: checked.value };
}
