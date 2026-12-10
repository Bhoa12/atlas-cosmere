const isRecord = (value) => value !== null && typeof value === "object" && !Array.isArray(value);
const deny = (reason) => Object.freeze({ status: "blocked", reason });

/**
 * Copy untrusted JSON-like data without invoking getters or iterators.
 * Only plain records and dense ordinary arrays are accepted.
 */
function snapshotJson(value, state = { nodes: 0 }, depth = 0) {
  if (depth > 12 || ++state.nodes > 10000) throw new TypeError("snapshot-limit");
  if (value === null || typeof value === "string" || typeof value === "boolean") return value;
  if (typeof value === "number") {
    if (!Number.isFinite(value)) throw new TypeError("non-finite-number");
    return value;
  }
  if (typeof value !== "object") throw new TypeError("non-json-value");

  const proto = Object.getPrototypeOf(value);
  if (Array.isArray(value)) {
    if (proto !== Array.prototype) throw new TypeError("non-ordinary-array");
    const keys = Reflect.ownKeys(value);
    if (keys.some((key) => typeof key === "symbol" || (key !== "length" && !(Number.isSafeInteger(Number(key)) && Number(key) >= 0 && String(Number(key)) === key)))) {
      throw new TypeError("array-extra-property");
    }
    const out = [];
    for (let i = 0; i < value.length; i += 1) {
      const descriptor = Object.getOwnPropertyDescriptor(value, String(i));
      if (!descriptor || !Object.hasOwn(descriptor, "value")) throw new TypeError("sparse-or-accessor-array");
      out.push(snapshotJson(descriptor.value, state, depth + 1));
    }
    return Object.freeze(out);
  }

  if (proto !== Object.prototype && proto !== null) throw new TypeError("non-plain-record");
  const keys = Reflect.ownKeys(value);
  if (keys.some((key) => typeof key !== "string")) throw new TypeError("symbol-key");
  const out = Object.create(null);
  for (const key of keys) {
    const descriptor = Object.getOwnPropertyDescriptor(value, key);
    if (!descriptor || !Object.hasOwn(descriptor, "value") || !descriptor.enumerable) {
      throw new TypeError("accessor-or-hidden-property");
    }
    out[key] = snapshotJson(descriptor.value, state, depth + 1);
  }
  return Object.freeze(out);
}

/**
 * Provider-neutral acceptance slice. Security decisions are delegated to ports;
 * candidate evidence is snapshotted before authorization and never reused by reference.
 */
async function runSyntheticAcceptance({ request, ports }) {
  if (!isRecord(request) || !isRecord(ports)) return deny("invalid-input");
  const required = ["readProgress", "retrieve", "authorize", "generate", "review", "releaseIfRevisionMatches"];
  if (required.some((name) => typeof ports[name] !== "function")) return deny("missing-port");

  try {
    const initial = await ports.readProgress(request.readerId, request.workId, request.editionId);
    if (!isRecord(initial) || !Number.isSafeInteger(initial.revision) || initial.revision < 0) {
      return deny("invalid-progress");
    }

    const retrieved = await ports.retrieve({ request, progress: initial });
    const candidates = snapshotJson(retrieved);
    if (!Array.isArray(candidates) || candidates.some((item) => !isRecord(item) || typeof item.id !== "string")) {
      return deny("invalid-candidates");
    }
    const candidateIds = new Set(candidates.map((item) => item.id));
    if (candidateIds.size !== candidates.length) return deny("duplicate-evidence-id");

    const authorized = snapshotJson(await ports.authorize({ request, progress: initial, candidates }));
    if (!Array.isArray(authorized) || authorized.some((id) => typeof id !== "string" || !candidateIds.has(id))) {
      return deny("authorization-outside-candidate-set");
    }
    const authorizedIds = new Set(authorized);
    if (authorizedIds.size !== authorized.length) return deny("duplicate-authorized-id");
    const safeEvidence = Object.freeze(candidates.filter((item) => authorizedIds.has(item.id)));
    if (safeEvidence.length === 0) return deny("no-authorized-evidence");

    const draft = await ports.generate({ request, evidence: safeEvidence });
    if (!isRecord(draft) || typeof draft.text !== "string" || !Array.isArray(draft.claims) || draft.claims.length === 0) {
      return deny("invalid-draft");
    }
    const claimIds = new Set();
    for (const claim of draft.claims) {
      if (!isRecord(claim) || typeof claim.id !== "string" || claimIds.has(claim.id) ||
          !Array.isArray(claim.evidenceIds) || claim.evidenceIds.length === 0 ||
          claim.evidenceIds.some((id) => !authorizedIds.has(id))) {
        return deny("claim-not-grounded-in-authorized-evidence");
      }
      claimIds.add(claim.id);
    }

    const assessment = await ports.review({ request, draft, evidence: safeEvidence });
    if (!isRecord(assessment) || assessment.decision !== "approve" ||
        assessment.uncertain !== false || !Array.isArray(assessment.checkedClaimIds)) {
      return deny("review-not-explicitly-approved");
    }
    const checked = new Set(assessment.checkedClaimIds);
    if (checked.size !== claimIds.size || [...claimIds].some((id) => !checked.has(id))) {
      return deny("incomplete-claim-review");
    }

    const released = await ports.releaseIfRevisionMatches({
      readerId: request.readerId,
      workId: request.workId,
      editionId: request.editionId,
      expectedRevision: initial.revision,
      payload: { text: draft.text, claims: draft.claims, evidenceIds: [...authorizedIds] },
    });
    if (!isRecord(released) || released.status !== "released") return deny("atomic-release-rejected");
    return Object.freeze({ status: "released", releaseId: released.releaseId });
  } catch {
    return deny("dependency-failure");
  }
}

module.exports = { runSyntheticAcceptance };
