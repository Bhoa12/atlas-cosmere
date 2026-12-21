const denied = reason => Object.freeze({ status: "denied", reason });
const failed = reason => Object.freeze({ status: "failed", reason });

function readDataRecord(value, keys) {
  if (value === null || typeof value !== "object" || Array.isArray(value)) return null;
  try {
    const proto = Object.getPrototypeOf(value);
    if (proto !== Object.prototype && proto !== null) return null;
    const own = Reflect.ownKeys(value);
    if (own.length !== keys.length || own.some(k => typeof k !== "string" || !keys.includes(k))) return null;
    const snapshot = Object.create(null);
    for (const key of keys) {
      const descriptor = Object.getOwnPropertyDescriptor(value, key);
      if (!descriptor || !("value" in descriptor) || !descriptor.enumerable) return null;
      snapshot[key] = descriptor.value;
    }
    return snapshot;
  } catch { return null; }
}

function denseArray(value) {
  if (!Array.isArray(value)) return null;
  try {
    const lengthDescriptor = Object.getOwnPropertyDescriptor(value, "length");
    if (!lengthDescriptor || !("value" in lengthDescriptor) ||
        !Number.isSafeInteger(lengthDescriptor.value) || lengthDescriptor.value < 0) return null;
    const length = lengthDescriptor.value;
    const keys = Reflect.ownKeys(value);
    if (keys.length !== length + 1 || !keys.includes("length")) return null;
    const result = [];
    for (let i = 0; i < length; i += 1) {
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
    const claim = readDataRecord(item, ["id", "evidenceIds"]);
    if (!claim || typeof claim.id !== "string" ||
        !/^[a-z0-9][a-z0-9._-]{0,127}$/.test(claim.id) ||
        claimIds.has(claim.id) || !validEvidenceIds(claim.evidenceIds)) return false;
    claimIds.add(claim.id);
    for (const id of denseArray(claim.evidenceIds)) {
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
 * Record inputs are snapshotted from own data descriptors; accessors and
 * proxy get-traps are never used to read policy-bearing fields.
 * No model call occurs before authorization.
 */
export async function executeHoidAnswer(rawInput) {
  // Snapshot the call envelope before reading any field: destructuring a hostile
  // caller object would execute getters before the validation boundary.
  const input = readDataRecord(rawInput, [
    "readerId", "question", "readingContext", "authorization", "model", "verifier", "publisher"
  ]);
  if (!input) return denied("invalid_request_or_ports");
  const { readerId, question, readingContext, authorization, model, verifier, publisher } = input;
  const context = readDataRecord(readingContext, ["workId", "editionId", "throughUnit"]);
  const authorizationPort = readDataRecord(authorization, ["authorizeReaderQuestion"]);
  const modelPort = readDataRecord(model, ["generate"]);
  const verifierPort = readDataRecord(verifier, ["verify"]);
  const publisherPort = readDataRecord(publisher, ["publishIfCurrent"]);
  if (typeof readerId !== "string" || readerId.length < 1 || readerId.length > 256 ||
      typeof question !== "string" || question.trim().length === 0 || question.length > 12000 ||
      !context || typeof context.workId !== "string" || typeof context.editionId !== "string" ||
      !Number.isSafeInteger(context.throughUnit) || context.throughUnit < 0 ||
      !authorizationPort || typeof authorizationPort.authorizeReaderQuestion !== "function" ||
      !modelPort || typeof modelPort.generate !== "function" ||
      !verifierPort || typeof verifierPort.verify !== "function" ||
      !publisherPort || typeof publisherPort.publishIfCurrent !== "function") {
    return denied("invalid_request_or_ports");
  }
  const safeContext = Object.freeze({ workId: context.workId, editionId: context.editionId, throughUnit: context.throughUnit });

  let rawGrant;
  try {
    rawGrant = await authorizationPort.authorizeReaderQuestion.call(authorization, Object.freeze({
      readerId, question, readingContext: safeContext
    }));
  } catch { return denied("authorization_unavailable"); }

  const grant = readDataRecord(rawGrant, ["allowed", "evidenceIds", "publicationGuard"]);
  if (!grant || grant.allowed !== true || !validEvidenceIds(grant.evidenceIds) ||
      grant.publicationGuard === null || typeof grant.publicationGuard !== "object") {
    return denied("disclosure_not_authorized");
  }
  const evidenceIds = Object.freeze(denseArray(grant.evidenceIds));

  let rawDraft;
  try {
    rawDraft = await modelPort.generate.call(model, Object.freeze({
      question, readingContext: safeContext, evidenceIds
    }));
  } catch { return failed("generation_failed"); }
  const draft = readDataRecord(rawDraft, ["text", "claims"]);
  if (!draft || typeof draft.text !== "string" || draft.text.trim().length === 0 ||
      !claimsBoundToGrant(draft.claims, evidenceIds)) {
    return failed("invalid_or_unbound_draft");
  }
  const claims = denseArray(draft.claims);

  let rawVerification;
  try {
    rawVerification = await verifierPort.verify.call(verifier, Object.freeze({
      draft: Object.freeze({ text: draft.text, claims: Object.freeze(claims) }),
      evidenceIds, readingContext: safeContext
    }));
  } catch { return failed("verification_unavailable"); }
  const verification = readDataRecord(rawVerification, ["verified", "claimCount", "unsupportedClaimCount"]);
  if (!verification || verification.verified !== true || verification.claimCount !== claims.length ||
      verification.unsupportedClaimCount !== 0) {
    return denied("claims_not_fully_verified");
  }

  let rawPublication;
  try {
    rawPublication = await publisherPort.publishIfCurrent.call(publisher, Object.freeze({
      readerId,
      publicationGuard: grant.publicationGuard,
      answer: Object.freeze({ text: draft.text, claims: Object.freeze([...claims]), evidenceIds })
    }));
  } catch { return failed("publication_unavailable"); }
  const publication = readDataRecord(rawPublication, ["published", "answerId", "reason"]);
  if (!publication || publication.published !== true ||
      typeof publication.answerId !== "string" || publication.answerId.length === 0) {
    return denied(publication && typeof publication.reason === "string"
      ? publication.reason : "publication_revision_changed");
  }
  return Object.freeze({ status: "published", answerId: publication.answerId });
}
