/**
 * Provider-neutral lifecycle for source availability.
 *
 * This records processing state only. It does not authenticate a source,
 * establish factual entailment, or authorize evidence against reader progress.
 */
export type SourceLifecycle =
  | Readonly<{ status: "catalog-only" }>
  | Readonly<{ status: "located"; assetId: string }>
  | Readonly<{ status: "parsed"; assetId: string; manifestRevision: string }>
  | Readonly<{
      status: "evidence-ready";
      assetId: string;
      manifestRevision: string;
      evidenceId: string;
      locator: string;
      provenanceId: string;
    }>
  | Readonly<{ status: "unavailable"; reason: "not-found" | "access-denied" }>
  | Readonly<{ status: "parse-failed"; assetId: string; errorCode: string }>;

export type LifecycleEvent =
  | Readonly<{ type: "locate"; assetId: string }>
  | Readonly<{ type: "parse"; manifestRevision: string }>
  | Readonly<{
      type: "index-evidence";
      evidenceId: string;
      locator: string;
      provenanceId: string;
    }>
  | Readonly<{ type: "mark-unavailable"; reason: "not-found" | "access-denied" }>
  | Readonly<{ type: "mark-parse-failed"; errorCode: string }>
  | Readonly<{ type: "retry" }>;

export type LifecycleResult =
  | Readonly<{ ok: true; value: SourceLifecycle }>
  | Readonly<{ ok: false; reason: "invalid-event" | "invalid-transition" | "missing-metadata" }>;

const nonBlank = (value: unknown): value is string =>
  typeof value === "string" && value.trim().length > 0;

/** Apply one validated state transition; invalid or incomplete transitions fail closed. */
export function transitionSourceLifecycle(
  current: SourceLifecycle,
  event: LifecycleEvent,
): LifecycleResult {
  try {
    switch (event?.type) {
      case "locate":
        if (!nonBlank(event.assetId)) return { ok: false, reason: "missing-metadata" };
        if (current.status !== "catalog-only" && current.status !== "unavailable") {
          return { ok: false, reason: "invalid-transition" };
        }
        return { ok: true, value: { status: "located", assetId: event.assetId } };

      case "parse":
        if (!nonBlank(event.manifestRevision)) return { ok: false, reason: "missing-metadata" };
        if (current.status !== "located") return { ok: false, reason: "invalid-transition" };
        return {
          ok: true,
          value: { status: "parsed", assetId: current.assetId, manifestRevision: event.manifestRevision },
        };

      case "index-evidence":
        if (![event.evidenceId, event.locator, event.provenanceId].every(nonBlank)) {
          return { ok: false, reason: "missing-metadata" };
        }
        if (current.status !== "parsed") return { ok: false, reason: "invalid-transition" };
        return {
          ok: true,
          value: {
            status: "evidence-ready",
            assetId: current.assetId,
            manifestRevision: current.manifestRevision,
            evidenceId: event.evidenceId,
            locator: event.locator,
            provenanceId: event.provenanceId,
          },
        };

      case "mark-unavailable":
        if (current.status === "evidence-ready") return { ok: false, reason: "invalid-transition" };
        return { ok: true, value: { status: "unavailable", reason: event.reason } };

      case "mark-parse-failed":
        if (!nonBlank(event.errorCode)) return { ok: false, reason: "missing-metadata" };
        if (current.status !== "located" && current.status !== "parsed") {
          return { ok: false, reason: "invalid-transition" };
        }
        return { ok: true, value: { status: "parse-failed", assetId: current.assetId, errorCode: event.errorCode } };

      case "retry":
        if (current.status !== "parse-failed" && current.status !== "unavailable") {
          return { ok: false, reason: "invalid-transition" };
        }
        return { ok: true, value: { status: "catalog-only" } };

      default:
        return { ok: false, reason: "invalid-event" };
    }
  } catch {
    // Hostile getters/proxies must not escape this trust boundary.
    return { ok: false, reason: "invalid-event" };
  }
}
