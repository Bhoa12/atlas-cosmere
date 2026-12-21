const denied = reason => Object.freeze({ status: "denied", reason });
const failed = reason => Object.freeze({ status: "failed", reason });

function dataRecord(value, keys) {
  if (value === null || typeof value !== "object" || Array.isArray(value)) return false;
  try {
    const proto = Object.getPrototypeOf(value);
    if (proto !== Object.prototype && proto !== null) return false;
    const own = Reflect.ownKeys(value);
    if (own.length !== keys.length || own.some(k => typeof k !== "string" || !keys.includes(k))) return false;
    return own.every(k => {
      const d = Object.getOwnPropertyDescriptor(value, k);
      return d && "value" in d && d.enumerable;
    });
  } catch { return false; }
}

function denseArray(value) {
  if (!Array.isArray(value)) return null;
  try {
    const keys = Reflect.ownKeys(value);
    if (keys.length !== value.length + 1 || !keys.includes("length")) return null;
    const result = [];
    for (let i = 0; i < value.length; i += 1) {
      const descriptor = Object.getOwnPropertyDescriptor(value, String(i));
      if (!descriptor || !("value" in descriptor) || !descriptor.enumerable) return null;
      result.push(descriptor.value);
    }
    return result;
  } catch { return null; }
}

function validEvidenceIds(value) {
  const ids = denseArray(value);
  return ids !== null && ids.length > 0 &&
    ids.every(id => typeof id === "string" && /^[a-z0-9][a-z0-9._-]{1,127}$/.test(id)) &&
    new Set(ids).size === ids.length;
}

function claimsBoundToGrant(value, grantedEvidenceIds) {
  const claims = denseArray(value);
  if (claims === null || claims.length === 0) return false;
  const allowed = new Set(grantedEvidenceIds);
  const used = new Set();
  const claimIds = new Set();
  for (const item of claims) {
    if (!dataRecord(item, ["id", "evidenceIds"]) ||
        typeof item.id !== "string" || !/^[a-z0-9][a-z0-9._-]{0,127}$/.test(item.id) ||
        claimIds.has(item.id) || !validEvidenceIds(item.evidenceIds)) return false;
    claimIds.add(item.id);
    for (const id of item.evidenceIds) {
      if (!allowed.has(id)) return false;
      used.add(id);
    }
  }
  return used.size === allowed.size;
}

/**
 * Provider-neutral answer pipeline.
 * Ports are supplied by the server composition root:
 * - authorization.authorizeReaderQuestion(...) returns a server-minted opaque
 *   publicationGuard and the complete authorized evidence ID set.
 * - model.generate(...) produces a draft; it never receives raw source text here.
 * - every generated claim must explicitly reference only granted evidence IDs.
 * - verifier.verify(...) validates every claim against the authorized evidence.
 * - publisher.publishIfCurrent(...) atomically checks the guard's progress
 *   revisions and publishes, or returns {published:false, reason}.
 *
 * No model call occurs before authorization. No answer is returned as published
 * unless verification succeeds and the publication port confirms its CAS.
 */
export async function executeHoidAnswer({
  readerId, question, readingContext, authorization, model, verifier, publisher
}) {
  if (typeof readerId !== "string" || readerId.length < 1 || readerId.length > 256 ||
      typeof question !== "string" || question.trim().length === 0 || question.length > 12000 ||
      !dataRecord(readingContext, ["workId", "editionId", "throughUnit"]) ||
      typeof readingContext.workId !== "string" || typeof readingContext.editionId !== "string" ||
      !Number.isSafeInteger(readingContext.throughUnit) || readingContext.throughUnit < 0 ||
      !authorization || typeof authorization.authorizeReaderQuestion !== "function" ||
      !model || typeof model.generate !== "function" ||
      !verifier || typeof verifier.verify !== "function" ||
      !publisher || typeof publisher.publishIfCurrent !== "function") {
    return denied("invalid_request_or_ports");
  }

  let grant;
  try {
    grant = await authorization.authorizeReaderQuestion(Object.freeze({
      readerId, question, readingContext: Object.freeze({ ...readingContext })
    }));
  } catch { return denied("authorization_unavailable"); }

  if (!dataRecord(grant, ["allowed", "evidenceIds", "publicationGuard"]) ||
      grant.allowed !== true || !validEvidenceIds(grant.evidenceIds) ||
      grant.publicationGuard === null || typeof grant.publicationGuard !== "object") {
    return denied("disclosure_not_authorized");
  }
  const evidenceIds = Object.freeze([...grant.evidenceIds]);

  let draft;
  try {
    draft = await model.generate(Object.freeze({
      question, readingContext: Object.freeze({ ...readingContext }), evidenceIds
    }));
  } catch { return failed("generation_failed"); }
  if (!dataRecord(draft, ["text", "claims"]) || typeof draft.text !== "string" ||
      draft.text.trim().length === 0 || !claimsBoundToGrant(draft.claims, evidenceIds)) {
    return failed("invalid_or_unbound_draft");
  }

  let verification;
  try {
    verification = await verifier.verify(Object.freeze({
      draft, evidenceIds, readingContext: Object.freeze({ ...readingContext })
    }));
  } catch { return failed("verification_unavailable"); }
  const claims = denseArray(draft.claims);
  if (!dataRecord(verification, ["verified", "claimCount", "unsupportedClaimCount"]) ||
      verification.verified !== true || verification.claimCount !== claims.length ||
      verification.unsupportedClaimCount !== 0) {
    return denied("claims_not_fully_verified");
  }

  let publication;
  try {
    publication = await publisher.publishIfCurrent(Object.freeze({
      readerId,
      publicationGuard: grant.publicationGuard,
      answer: Object.freeze({ text: draft.text, claims: Object.freeze([...claims]), evidenceIds })
    }));
  } catch { return failed("publication_unavailable"); }
  if (!dataRecord(publication, ["published", "answerId", "reason"]) || publication.published !== true ||
      typeof publication.answerId !== "string" || publication.answerId.length === 0) {
    return denied(publication && typeof publication.reason === "string"
      ? publication.reason : "publication_revision_changed");
  }
  return Object.freeze({ status: "published", answerId: publication.answerId });
}
