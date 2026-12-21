import { evaluateNarrativeDisclosure, isTrustedNarrativeDependencyIndex } from "./narrative-dependency-graph.mjs";

/**
 * Server-side adapter. The repository is a trusted infrastructure port created
 * in the composition root; never pass a client object as this dependency.
 * The port must read the authenticated reader's current progress and revision
 * atomically for all requested work/edition pairs.
 */
export async function evaluateNarrativeDisclosureForReader(index, edgeId, readerId, progressRepository) {
  if (!isTrustedNarrativeDependencyIndex(index) ||
      typeof readerId !== "string" || readerId.length < 1 || readerId.length > 256 ||
      !progressRepository || typeof progressRepository.readCurrentForReader !== "function") {
    return Object.freeze({ allowed: false, reason: "trusted_progress_repository_unavailable" });
  }
  const edge = index.edges.find(item => item.edgeId === edgeId);
  if (!edge || edge.status !== "verified") {
    return Object.freeze({ allowed: false, reason: edge ? "edge_not_verified" : "unknown_edge" });
  }
  const workEditions = edge.gates.map(({ workId, editionId }) => Object.freeze({ workId, editionId }));
  try {
    // One repository call is required so progress and revision are from one consistent read.
    const snapshot = await progressRepository.readCurrentForReader(Object.freeze({
      readerId,
      workEditions: Object.freeze(workEditions)
    }));
    if (!snapshot || !(snapshot.progressByEdition instanceof Map) ||
        !(snapshot.currentRevisions instanceof Map)) {
      return Object.freeze({ allowed: false, reason: "progress_unavailable" });
    }
    return evaluateNarrativeDisclosure(index, edgeId, snapshot.progressByEdition, snapshot.currentRevisions);
  } catch {
    return Object.freeze({ allowed: false, reason: "progress_unavailable" });
  }
}
