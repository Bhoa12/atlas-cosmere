/**
 * Cross-work spoiler authorization.
 *
 * The policy is deliberately deny-by-default: a work may only contribute
 * evidence when it is the active work or an explicitly completed prerequisite.
 * Unknown works, editions, dependencies and evidence positions are rejected.
 */

/**
 * @typedef {{workId:string, editionId:string, completedThrough:number}} ReaderWorkProgress
 * @typedef {{workId:string, editionId:string, chapter:number, evidenceId:string}} EvidenceRef
 */

/**
 * Build a normalized, immutable dependency policy from server-owned catalogue data.
 * Each dependency edge means that the source work may reveal information from
 * the target work; target progress must therefore be complete through the
 * configured chapter before the source evidence is allowed.
 *
 * @param {{works:Array<{workId:string,editionIds:string[]}>, dependencies:Array<{fromWorkId:string,toWorkId:string,requiredThrough:number}>}} catalogue
 */
export function createSpoilerPolicy(catalogue) {
  if (!catalogue || !Array.isArray(catalogue.works) || !Array.isArray(catalogue.dependencies)) {
    throw new TypeError("Invalid catalogue policy");
  }
  const works = new Map();
  for (const work of catalogue.works) {
    if (!work || typeof work.workId !== "string" || !work.workId ||
        !Array.isArray(work.editionIds) || work.editionIds.some(x => typeof x !== "string" || !x)) {
      throw new TypeError("Invalid work definition");
    }
    if (works.has(work.workId)) throw new TypeError("Duplicate workId");
    works.set(work.workId, new Set(work.editionIds));
  }
  const dependencies = new Map();
  for (const edge of catalogue.dependencies) {
    if (!edge || !works.has(edge.fromWorkId) || !works.has(edge.toWorkId) ||
        edge.fromWorkId === edge.toWorkId ||
        !Number.isSafeInteger(edge.requiredThrough) || edge.requiredThrough < 0) {
      throw new TypeError("Invalid dependency edge");
    }
    const key = edge.fromWorkId;
    const list = dependencies.get(key) ?? [];
    if (list.some(x => x.toWorkId === edge.toWorkId)) throw new TypeError("Duplicate dependency edge");
    list.push(Object.freeze({ toWorkId: edge.toWorkId, requiredThrough: edge.requiredThrough }));
    dependencies.set(key, list);
  }
  for (const [key, list] of dependencies) dependencies.set(key, Object.freeze(list.slice()));
  return Object.freeze({
    hasWork: id => works.has(id),
    hasEdition: (workId, editionId) => works.get(workId)?.has(editionId) === true,
    dependenciesFor: workId => dependencies.get(workId) ?? Object.freeze([])
  });
}

/**
 * Authorize one evidence reference against a trusted progress snapshot.
 * Snapshot shape: {activeWorkId, activeEditionId, revision, works:[ReaderWorkProgress]}.
 * Missing dependency progress always blocks; a currently-open chapter is not enough.
 */
export function authorizeCrossWorkEvidence({ policy, snapshot, evidence }) {
  if (!policy || !snapshot || !evidence ||
      typeof snapshot.activeWorkId !== "string" ||
      typeof snapshot.activeEditionId !== "string" ||
      !Number.isSafeInteger(snapshot.revision) || snapshot.revision < 0 ||
      typeof evidence.evidenceId !== "string" || !evidence.evidenceId ||
      !Number.isSafeInteger(evidence.chapter) || evidence.chapter < 1 ||
      !policy.hasWork(evidence.workId) ||
      !policy.hasEdition(evidence.workId, evidence.editionId)) {
    return Object.freeze({ allowed: false, reason: "invalid-or-unknown-context" });
  }
  const progress = new Map();
  if (!Array.isArray(snapshot.works)) {
    return Object.freeze({ allowed: false, reason: "progress-unavailable" });
  }
  for (const item of snapshot.works) {
    if (!item || typeof item.workId !== "string" ||
        typeof item.editionId !== "string" ||
        !Number.isSafeInteger(item.completedThrough) || item.completedThrough < 0 ||
        progress.has(item.workId)) {
      return Object.freeze({ allowed: false, reason: "invalid-progress" });
    }
    progress.set(item.workId, item);
  }
  const active = progress.get(snapshot.activeWorkId);
  if (!active || active.editionId !== snapshot.activeEditionId) {
    return Object.freeze({ allowed: false, reason: "active-progress-mismatch" });
  }
  if (evidence.workId === snapshot.activeWorkId) {
    if (evidence.editionId !== snapshot.activeEditionId) {
      return Object.freeze({ allowed: false, reason: "edition-mismatch" });
    }
    return Object.freeze({
      allowed: evidence.chapter <= active.completedThrough,
      reason: evidence.chapter <= active.completedThrough ? "active-work-evidence" : "chapter-not-completed"
    });
  }
  const required = policy.dependenciesFor(snapshot.activeWorkId)
    .find(edge => edge.toWorkId === evidence.workId);
  if (!required) return Object.freeze({ allowed: false, reason: "cross-work-not-authorized" });
  const prerequisite = progress.get(evidence.workId);
  if (!prerequisite || prerequisite.editionId !== evidence.editionId) {
    return Object.freeze({ allowed: false, reason: "prerequisite-progress-unavailable" });
  }
  if (prerequisite.completedThrough < required.requiredThrough ||
      evidence.chapter > prerequisite.completedThrough) {
    return Object.freeze({ allowed: false, reason: "prerequisite-not-completed" });
  }
  return Object.freeze({ allowed: true, reason: "completed-prerequisite" });
}
