import { evaluateNarrativeDisclosure, isTrustedNarrativeDependencyIndex } from "./narrative-dependency-graph.mjs";

const denied = reason => Object.freeze({ allowed: false, reason });

/**
 * Server-side adapter. Both repository ports are created in the trusted
 * composition root and must enforce reader authorization server-side.
 * Progress and its revision are read atomically for all work/edition pairs.
 * Evidence resolution must return only IDs whose source authorization,
 * provenance, quarantine status, and semantic review have already passed.
 */
export async function evaluateNarrativeDisclosureForReader(
  index, edgeId, readerId, progressRepository, evidenceRepository
) {
  if (!isTrustedNarrativeDependencyIndex(index) ||
      typeof readerId !== "string" || readerId.length < 1 || readerId.length > 256 ||
      !progressRepository || typeof progressRepository.readCurrentForReader !== "function" ||
      !evidenceRepository || typeof evidenceRepository.readAuthorizedEvidenceForReader !== "function") {
    return denied("trusted_repositories_unavailable");
  }
  const edge = index.edges.find(item => item.edgeId === edgeId);
  if (!edge || edge.status !== "verified") {
    return denied(edge ? "edge_not_verified" : "unknown_edge");
  }
  const workEditions = edge.gates.map(({ workId, editionId }) =>
    Object.freeze({ workId, editionId })
  );
  try {
    const snapshot = await progressRepository.readCurrentForReader(Object.freeze({
      readerId, workEditions: Object.freeze(workEditions)
    }));
    if (!snapshot || !(snapshot.progressByEdition instanceof Map) ||
        !(snapshot.currentRevisions instanceof Map)) return denied("progress_unavailable");

    const progressDecision = evaluateNarrativeDisclosure(
      index, edgeId, snapshot.progressByEdition, snapshot.currentRevisions
    );
    if (!progressDecision.allowed) return progressDecision;

    const evidence = await evidenceRepository.readAuthorizedEvidenceForReader(Object.freeze({
      readerId,
      evidenceIds: edge.evidenceIds,
      workEditions: Object.freeze(workEditions)
    }));
    if (!evidence || !(evidence.authorizedEvidenceIds instanceof Set)) {
      return denied("authorized_evidence_unavailable");
    }
    const authorized = evidence.authorizedEvidenceIds;
    if (authorized.size !== edge.evidenceIds.length ||
        edge.evidenceIds.some(id => !authorized.has(id))) {
      return denied("evidence_not_fully_authorized");
    }
    return Object.freeze({
      allowed: true,
      reason: "all_gates_and_evidence_authorized",
      evidenceIds: edge.evidenceIds
    });
  } catch {
    return denied("authorization_dependency_unavailable");
  }
}
