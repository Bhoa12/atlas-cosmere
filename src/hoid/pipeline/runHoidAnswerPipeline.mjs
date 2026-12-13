const isRecord = value => value !== null && typeof value === "object" &&
  (Object.getPrototypeOf(value) === Object.prototype || Object.getPrototypeOf(value) === null);
const blocked = reason => ({ status: "abstain", reason });

/**
 * Provider-neutral orchestration. Identity is established by the host authenticator,
 * never trusted from request fields. This returns a candidate, not a published answer.
 */
export async function runHoidAnswerPipeline(request, adapters) {
  if (!isRecord(request) || !isRecord(adapters)) return blocked("invalid_input");
  const required = ["authenticate", "readProgress", "retrieveEvidence",
    "validateEvidenceLinks", "assessClaimSupport", "authorizeSpoilers",
    "generateDraft", "publishAtomically"];
  if (required.some(key => typeof adapters[key] !== "function")) return blocked("missing_adapter");

  let identity;
  try { identity = await adapters.authenticate(request); }
  catch { return blocked("authentication_failed"); }
  if (!isRecord(identity) || identity.status !== "authenticated" ||
      typeof identity.readerId !== "string" || !identity.readerId.trim()) {
    return blocked("authentication_failed");
  }
  const readerId = identity.readerId;

  let progress;
  try { progress = await adapters.readProgress({ readerId, workIds: request.workIds }); }
  catch { return blocked("progress_unavailable"); }
  if (!isRecord(progress) || progress.status !== "verified" ||
      typeof progress.revision !== "string" || !progress.revision) {
    return blocked("progress_unverified");
  }

  let evidence;
  try { evidence = await adapters.retrieveEvidence({ readerId, request, progress }); }
  catch { return blocked("retrieval_failed"); }
  if (!Array.isArray(evidence) || evidence.length === 0) return blocked("no_evidence");

  let links;
  try { links = await adapters.validateEvidenceLinks({ readerId, request, progress, evidence }); }
  catch { return blocked("evidence_links_unverified"); }
  if (!isRecord(links) || links.status !== "links_valid") return blocked("evidence_links_unverified");

  let support;
  try { support = await adapters.assessClaimSupport({ request, progress, evidence, links }); }
  catch { return blocked("claim_support_unverified"); }
  if (!isRecord(support) || support.status !== "supported") return blocked("claim_support_unverified");

  let spoiler;
  try { spoiler = await adapters.authorizeSpoilers({ readerId, request, progress, evidence, support }); }
  catch { return blocked("spoiler_check_unavailable"); }
  if (!isRecord(spoiler) || spoiler.status !== "allow") return blocked("spoiler_not_authorized");

  let draft;
  try { draft = await adapters.generateDraft({ request, progress, evidence, support }); }
  catch { return blocked("generation_failed"); }
  if (typeof draft !== "string" || !draft.trim()) return blocked("empty_draft");

  let latest;
  try { latest = await adapters.readProgress({ readerId, workIds: request.workIds }); }
  catch { return blocked("progress_revalidation_failed"); }
  if (!isRecord(latest) || latest.status !== "verified" ||
      latest.revision !== progress.revision) return blocked("progress_changed");

  // The host publication adapter must perform its own transaction/compare-and-swap
  // against the same reader and revision. No draft is returned if publication is uncertain.
  let publication;
  try {
    publication = await adapters.publishAtomically({
      readerId, expectedProgressRevision: progress.revision, draft, idempotencyKey: request.idempotencyKey
    });
  } catch { return blocked("publication_uncertain"); }
  if (!isRecord(publication) || publication.status !== "published") {
    return blocked("publication_not_confirmed");
  }
  return { status: "published", answerId: publication.answerId };
}
