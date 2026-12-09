/**
 * Provider-neutral answer pipeline.
 * Adapter functions are injected; no provider or storage implementation is assumed.
 * The generated draft is never returned unless progress remains unchanged and
 * the exact draft passes a final safety/support assessment.
 */
const isRecord = value => value !== null && typeof value === "object" &&
  (Object.getPrototypeOf(value) === Object.prototype || Object.getPrototypeOf(value) === null);

const blocked = reason => ({ status: "abstain", reason });

export async function runHoidAnswerPipeline(request, adapters) {
  if (!isRecord(request) || !isRecord(adapters)) return blocked("invalid_input");

  const required = [
    "readProgress", "retrieveEvidence", "validateEvidenceLinks",
    "assessClaimSupport", "authorizeSpoilers", "generateDraft",
    "validateGeneratedDraft"
  ];
  if (required.some(name => typeof adapters[name] !== "function")) return blocked("missing_adapter");

  let progress;
  try {
    progress = await adapters.readProgress(request.readerId, request.workId);
  } catch {
    return blocked("progress_unavailable");
  }
  if (!isRecord(progress) || typeof progress.revision !== "string" ||
      !progress.revision || progress.status !== "verified") {
    return blocked("progress_unverified");
  }

  let evidence;
  try {
    evidence = await adapters.retrieveEvidence({ request, progress });
  } catch {
    return blocked("retrieval_failed");
  }
  if (!Array.isArray(evidence) || evidence.length === 0) return blocked("no_evidence");

  let links;
  try {
    links = await adapters.validateEvidenceLinks({ request, progress, evidence });
  } catch {
    return blocked("evidence_links_unverified");
  }
  if (!isRecord(links) || links.status !== "links_valid") return blocked("evidence_links_unverified");

  let support;
  try {
    support = await adapters.assessClaimSupport({ request, progress, evidence, links });
  } catch {
    return blocked("claim_support_unverified");
  }
  if (!isRecord(support) || support.status !== "supported") return blocked("claim_support_unverified");

  let spoiler;
  try {
    spoiler = await adapters.authorizeSpoilers({ request, progress, evidence, support });
  } catch {
    return blocked("spoiler_check_unavailable");
  }
  if (!isRecord(spoiler) || spoiler.status !== "allow") return blocked("spoiler_not_authorized");

  let draft;
  try {
    draft = await adapters.generateDraft({ request, progress, evidence, support });
  } catch {
    return blocked("generation_failed");
  }
  if (typeof draft !== "string" || !draft.trim()) return blocked("empty_draft");

  // Re-check the exact generated text: generation can introduce unsupported claims
  // or spoilers even when the source evidence was authorized.
  let finalAssessment;
  try {
    finalAssessment = await adapters.validateGeneratedDraft({
      request, progress, evidence, support, draft
    });
  } catch {
    return blocked("final_draft_unverified");
  }
  if (!isRecord(finalAssessment) || finalAssessment.status !== "safe_and_supported") {
    return blocked("final_draft_unverified");
  }

  // Re-read after every content gate; never return a draft authorized against stale progress.
  let latest;
  try {
    latest = await adapters.readProgress(request.readerId, request.workId);
  } catch {
    return blocked("progress_revalidation_failed");
  }
  if (!isRecord(latest) || latest.status !== "verified" ||
      latest.revision !== progress.revision) {
    return blocked("progress_changed");
  }

  return { status: "ready_for_host_publication", draft, progressRevision: progress.revision };
}
