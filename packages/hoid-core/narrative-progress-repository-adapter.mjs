import { evaluateNarrativeDisclosure, isTrustedNarrativeDependencyIndex } from "./narrative-dependency-graph.mjs";

const denied = reason => Object.freeze({ allowed: false, reason });
const mapGet = (map, key) => Map.prototype.get.call(map, key);
const setHas = (set, value) => Set.prototype.has.call(set, value);
const setSize = set => Object.getOwnPropertyDescriptor(Set.prototype, "size").get.call(set);

// Read only own data properties. Repository ports are trusted composition-root
// objects, but accessors are rejected so a mutable/getter-backed port cannot
// swap behavior between validation and invocation.
function ownDataValue(value, key) {
  if (value === null || (typeof value !== "object" && typeof value !== "function")) return undefined;
  const descriptor = Object.getOwnPropertyDescriptor(value, key);
  return descriptor && "value" in descriptor ? descriptor.value : undefined;
}

function readPort(repository, methodName) {
  if (!repository || typeof repository !== "object") return null;
  const method = ownDataValue(repository, methodName);
  return typeof method === "function" ? method : null;
}

function readSnapshot(snapshot) {
  const progressByEdition = ownDataValue(snapshot, "progressByEdition");
  const currentRevisions = ownDataValue(snapshot, "currentRevisions");
  if (!(progressByEdition instanceof Map) || !(currentRevisions instanceof Map)) return null;
  return { progressByEdition, currentRevisions };
}

/**
 * Server-side adapter. Both repository ports are created in the trusted
 * composition root and must enforce reader authorization server-side.
 * Progress and its revision are read atomically for all work/edition pairs.
 * Evidence resolution must return only IDs whose source authorization,
 * provenance, quarantine status, and semantic review have already passed.
 *
 * Native collection intrinsics bypass subclass overrides. Port methods and
 * snapshot fields are captured from own data descriptors before use; getters
 * and inherited methods are not accepted as repository capabilities.
 */
export async function evaluateNarrativeDisclosureForReader(
  index, edgeId, readerId, progressRepository, evidenceRepository
) {
  const readProgress = readPort(progressRepository, "readCurrentForReader");
  const readEvidence = readPort(evidenceRepository, "readAuthorizedEvidenceForReader");
  if (!isTrustedNarrativeDependencyIndex(index) ||
      typeof readerId !== "string" || readerId.length < 1 || readerId.length > 256 ||
      !readProgress || !readEvidence) {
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
    const request = Object.freeze({ readerId, workEditions: Object.freeze(workEditions) });
    const snapshot = readSnapshot(await readProgress.call(progressRepository, request));
    if (!snapshot) return denied("progress_unavailable");

    const progressDecision = evaluateNarrativeDisclosure(
      index, edgeId, snapshot.progressByEdition, snapshot.currentRevisions
    );
    if (!progressDecision.allowed) return progressDecision;

    const evidence = await readEvidence.call(evidenceRepository, Object.freeze({
      readerId,
      evidenceIds: edge.evidenceIds,
      workEditions: Object.freeze(workEditions)
    }));
    const authorized = ownDataValue(evidence, "authorizedEvidenceIds");
    if (!(authorized instanceof Set)) return denied("authorized_evidence_unavailable");
    if (setSize(authorized) !== edge.evidenceIds.length ||
        edge.evidenceIds.some(id => !setHas(authorized, id))) {
      return denied("evidence_not_fully_authorized");
    }

    // Evidence resolution may be slow. Re-read progress after it completes so
    // stale evidence is never handed to generation if the reader advanced meanwhile.
    const latestSnapshot = readSnapshot(await readProgress.call(progressRepository, request));
    if (!latestSnapshot) return denied("progress_unavailable");
    const latestDecision = evaluateNarrativeDisclosure(
      index, edgeId, latestSnapshot.progressByEdition, latestSnapshot.currentRevisions
    );
    if (!latestDecision.allowed) return latestDecision;
    for (const { workId, editionId } of workEditions) {
      const key = workId + "::" + editionId;
      if (mapGet(snapshot.currentRevisions, key) !== mapGet(latestSnapshot.currentRevisions, key)) {
        return denied("stale_progress_revision");
      }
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
