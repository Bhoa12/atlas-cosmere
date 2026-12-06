/**
 * Explicit cross-work spoiler policy.
 *
 * This module authorizes metadata scopes only; it does not determine factual
 * truth or infer Cosmere chronology. Unknown/malformed policy always denies.
 */

/**
 * @typedef {{status:'confirmed', completedWorkIds: readonly string[], revision:string}} ReaderState
 * @typedef {{evidenceId:string, sourceWorkId:string, requiredCompletedWorkIds: readonly string[], policyRevision:string}} ScopedEvidence
 * @typedef {{revision:string, evidenceRequirements: Readonly<Record<string, readonly string[]>>}} SpoilerPolicy
 */

/**
 * Evidence is eligible only when its required completion scopes are explicitly
 * declared by the active policy and all are confirmed complete by the reader.
 * Empty requirements are allowed only when explicitly present in the policy.
 */
export function authorizeCrossWorkEvidence(reader, evidence, policy) {
  try {
    if (reader?.status !== 'confirmed') return deny('progress-unknown');
    if (!isId(reader.revision) || !isId(policy?.revision) ||
        !isId(evidence?.evidenceId) || !isId(evidence?.sourceWorkId) ||
        !isId(evidence?.policyRevision)) return deny('invalid-input');

    if (evidence.policyRevision !== policy.revision) return deny('stale-policy');
    const declared = policy.evidenceRequirements?.[evidence.evidenceId];
    if (!Array.isArray(declared) || !Array.isArray(evidence.requiredCompletedWorkIds) ||
        !Array.isArray(reader.completedWorkIds)) return deny('policy-unknown');

    if (!sameSet(declared, evidence.requiredCompletedWorkIds)) return deny('scope-mismatch');
    if (!reader.completedWorkIds.every(isId) || !declared.every(isId)) return deny('invalid-input');

    const completed = new Set(reader.completedWorkIds);
    const missing = declared.filter(id => !completed.has(id));
    return missing.length ? deny('prerequisite-incomplete', missing) :
      { allowed: true, evidenceId: evidence.evidenceId };
  } catch {
    return deny('invalid-input');
  }
}

function isId(value) {
  return typeof value === 'string' && value.trim().length > 0;
}
function sameSet(a, b) {
  return a.length === b.length && new Set(a).size === a.length &&
    new Set(b).size === b.length && a.every(x => b.includes(x));
}
function deny(reason, missingWorkIds) {
  return { allowed: false, reason, ...(missingWorkIds ? { missingWorkIds } : {}) };
}
