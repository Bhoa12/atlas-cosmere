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

function immutableData(value) {
  return deepFreezeSnapshot(snapshotRequest(value));
}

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

    let canonicalRequest;
    try {
      canonicalRequest = immutableData(request);
    } catch {
      return { published: false, stage: "input", reason: "invalid_request_snapshot" };
    }

    let context;
    try {
      const resolved = await dependencies.resolveContext(canonicalRequest);
      if (!resolved || resolved.ok !== true ||
          typeof resolved.progressRevision !== "string" || resolved.progressRevision.length === 0) {
        return stageFailure("resolveContext", resolved);
      }
      context = immutableData(resolved);
    } catch {
      return { published: false, stage: "resolveContext", reason: "invalid_context_snapshot" };
    }

    let retrieved;
    try {
      const result = await dependencies.retrieve({ request: canonicalRequest, context });
      if (!result || result.ok !== true || !Array.isArray(result.evidence)) {
        return stageFailure("retrieve", result);
      }
      retrieved = immutableData(result.evidence);
    } catch {
      return { published: false, stage: "retrieve", reason: "invalid_evidence_snapshot" };
    }

    let authorized;
    try {
      const result = await dependencies.authorizeEvidence({
        request: canonicalRequest, context, evidence: retrieved,
      });
      if (!result || result.ok !== true ||
          !Array.isArray(result.evidence) || result.evidence.length === 0) {
        return stageFailure("authorizeEvidence", result);
      }
      authorized = immutableData(result.evidence);
    } catch {
      return { published: false, stage: "authorizeEvidence", reason: "invalid_authorized_evidence_snapshot" };
    }

    let draft;
    try {
      const result = await dependencies.draft({
        request: canonicalRequest, context, evidence: authorized,
      });
      if (!result || result.ok !== true || !Array.isArray(result.claims) || result.claims.length === 0) {
        return stageFailure("draft", result);
      }
      draft = immutableData(result);
    } catch {
      return { published: false, stage: "draft", reason: "invalid_draft_snapshot" };
    }

    const bundle = immutableData({
      claims: draft.claims,
      evidence: authorized,
      progressRevision: context.progressRevision,
    });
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
