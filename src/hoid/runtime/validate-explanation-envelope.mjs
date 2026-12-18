const TYPES = new Set(["fact", "inference", "hypothesis"]);
const deny = (code) => Object.freeze({ valid: false, code });

function readPlainRecord(value, required, allowed = required) {
  try {
    if (!value || typeof value !== "object" || Array.isArray(value)) return null;
    const proto = Object.getPrototypeOf(value);
    if (proto !== Object.prototype && proto !== null) return null;
    const keys = Reflect.ownKeys(value);
    if (keys.some((key) => typeof key !== "string" || !allowed.includes(key)) ||
        required.some((key) => !keys.includes(key))) return null;
    const result = Object.create(null);
    for (const key of keys) {
      const descriptor = Object.getOwnPropertyDescriptor(value, key);
      if (!descriptor || !("value" in descriptor) || !descriptor.enumerable) return null;
      result[key] = descriptor.value;
    }
    return result;
  } catch {
    return null;
  }
}

/**
 * Structural gate for user-facing explanations.
 * It does not establish truth; semantic validation remains a separate required port.
 */
export function validateExplanationEnvelope(input) {
  const envelope = readPlainRecord(input, ["summary", "claims", "authorizedEvidenceIds"]);
  if (!envelope || typeof envelope.summary !== "string" ||
      envelope.summary.trim().length === 0 || envelope.summary.length > 12000 ||
      !Array.isArray(envelope.claims) || envelope.claims.length > 100 ||
      !Array.isArray(envelope.authorizedEvidenceIds)) return deny("INVALID_ENVELOPE");

  const authorized = new Set();
  for (const id of envelope.authorizedEvidenceIds) {
    if (typeof id !== "string" || id.length === 0 || authorized.has(id)) return deny("INVALID_AUTHORIZED_EVIDENCE_SET");
    authorized.add(id);
  }

  const seen = new Set();
  const claims = [];
  for (const raw of envelope.claims) {
    const claim = readPlainRecord(raw, ["id", "kind", "text", "evidenceIds"]);
    if (!claim || typeof claim.id !== "string" || claim.id.length === 0 ||
        seen.has(claim.id) || !TYPES.has(claim.kind) ||
        typeof claim.text !== "string" || claim.text.trim().length === 0 ||
        claim.text.length > 4000 || !Array.isArray(claim.evidenceIds) ||
        claim.evidenceIds.length === 0) return deny("INVALID_CLAIM");
    seen.add(claim.id);
    const evidenceIds = [];
    const local = new Set();
    for (const evidenceId of claim.evidenceIds) {
      if (typeof evidenceId !== "string" || !authorized.has(evidenceId) || local.has(evidenceId)) {
        return deny("UNAUTHORIZED_CLAIM_EVIDENCE");
      }
      local.add(evidenceId);
      evidenceIds.push(evidenceId);
    }
    claims.push(Object.freeze({
      id: claim.id,
      kind: claim.kind,
      text: claim.text,
      evidenceIds: Object.freeze(evidenceIds),
    }));
  }

  return Object.freeze({
    valid: true,
    value: Object.freeze({
      summary: envelope.summary,
      claims: Object.freeze(claims),
    }),
  });
}
