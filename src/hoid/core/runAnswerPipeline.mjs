import { snapshotRequest } from "./snapshotRequest.mjs";
import { deepFreezeSnapshot } from "./deepFreezeSnapshot.mjs";

/**
 * Provider-neutral answer pipeline.
 * The publisher must atomically compare authoritative progress and publish.
 */
const STAGES = [
  "resolveContext", "retrieve", "authorizeEvidence", "draft",
  "validateClaims", "validateWorkScope", "validateSemantics", "publishAtomically",
];

function stageFailure(stage, result) {
  return {
    published: false,
    stage,
    reason: result && typeof result.code === "string" ? result.code : "stage_rejected",
  };
}

export async function runAnswerPipeline(request, dependencies) {
  try {
    if (!request || typeof request !== "object" || !dependencies ||
        typeof dependencies !== "object" ||
        STAGES.some((name) => typeof dependencies[name] !== "function")) {
      return { published: false, stage: "input", reason: "invalid_pipeline_contract" };
    }

    // Snapshot synchronously, then freeze the detached tree before any stage sees it.
    let canonicalRequest;
    try {
      canonicalRequest = deepFreezeSnapshot(snapshotRequest(request));
    } catch {
      return { published: false, stage: "input", reason: "invalid_request_snapshot" };
    }

    const context = await dependencies.resolveContext(canonicalRequest);
    if (!context || context.ok !== true ||
        typeof context.progressRevision !== "string" || context.progressRevision.length === 0) {
      return stageFailure("resolveContext", context);
    }

    const retrieved = await dependencies.retrieve({ request: canonicalRequest, context });
    if (!retrieved || retrieved.ok !== true || !Array.isArray(retrieved.evidence)) {
      return stageFailure("retrieve", retrieved);
    }

    const authorized = await dependencies.authorizeEvidence({
      request: canonicalRequest, context, evidence: retrieved.evidence,
    });
    if (!authorized || authorized.ok !== true ||
        !Array.isArray(authorized.evidence) || authorized.evidence.length === 0) {
      return stageFailure("authorizeEvidence", authorized);
    }

    const draft = await dependencies.draft({
      request: canonicalRequest, context, evidence: authorized.evidence,
    });
    if (!draft || draft.ok !== true || !Array.isArray(draft.claims) || draft.claims.length === 0) {
      return stageFailure("draft", draft);
    }

    const bundle = {
      claims: draft.claims,
      evidence: authorized.evidence,
      progressRevision: context.progressRevision,
    };
    for (const stage of ["validateClaims", "validateWorkScope", "validateSemantics"]) {
      const result = await dependencies[stage]({
        request: canonicalRequest, context, bundle, draft,
      });
      if (!result || result.ok !== true) return stageFailure(stage, result);
    }

    const publication = await dependencies.publishAtomically({
      request: canonicalRequest,
      context,
      draft,
      bundle,
      expectedProgressRevision: context.progressRevision,
    });
    if (!publication || publication.ok !== true) {
      return stageFailure("publishAtomically", publication);
    }
    return { published: true, result: publication.result };
  } catch {
    return { published: false, stage: "pipeline", reason: "stage_exception" };
  }
}
