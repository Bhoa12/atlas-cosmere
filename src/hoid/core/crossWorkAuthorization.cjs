'use strict';

const fail = (code) => ({ status: 'abstain', code });

function authorizeCrossWorkEvidence({ requestedWorkIds, receipts }) {
  if (!Array.isArray(requestedWorkIds) || requestedWorkIds.length === 0 ||
      !Array.isArray(receipts) || receipts.length !== requestedWorkIds.length) {
    return fail('INVALID_SCOPE');
  }
  if (requestedWorkIds.some((id) => typeof id !== 'string' || !id.trim()) ||
      new Set(requestedWorkIds).size !== requestedWorkIds.length) {
    return fail('INVALID_WORK_SET');
  }

  const byWork = new Map();
  for (const receipt of receipts) {
    if (!receipt || receipt.status !== 'authorized' ||
        typeof receipt.workId !== 'string' ||
        typeof receipt.editionId !== 'string' ||
        typeof receipt.manifestRevision !== 'string' ||
        !Number.isSafeInteger(receipt.progressRevision) ||
        receipt.progressRevision < 0 ||
        !Array.isArray(receipt.evidenceIds) ||
        receipt.evidenceIds.length === 0 ||
        receipt.evidenceIds.some((id) => typeof id !== 'string' || !id.trim()) ||
        byWork.has(receipt.workId)) {
      return fail('INVALID_RECEIPT');
    }
    byWork.set(receipt.workId, receipt);
  }

  if (requestedWorkIds.some((id) => !byWork.has(id)) ||
      [...byWork.keys()].some((id) => !requestedWorkIds.includes(id))) {
    return fail('WORK_SCOPE_MISMATCH');
  }

  const allEvidence = [];
  for (const workId of requestedWorkIds) {
    const receipt = byWork.get(workId);
    for (const evidenceId of receipt.evidenceIds) {
      allEvidence.push({ workId, evidenceId });
    }
  }
  const keys = allEvidence.map(({ workId, evidenceId }) => workId + '\\0' + evidenceId);
  if (new Set(keys).size !== keys.length) return fail('DUPLICATE_EVIDENCE');

  const plan = {
    status: 'authorized',
    works: requestedWorkIds.map((workId) => {
      const r = byWork.get(workId);
      return {
        workId,
        editionId: r.editionId,
        manifestRevision: r.manifestRevision,
        progressRevision: r.progressRevision,
        evidenceIds: [...r.evidenceIds]
      };
    }),
    evidence: allEvidence
  };
  return Object.freeze({
    ...plan,
    works: Object.freeze(plan.works.map((w) => Object.freeze({
      ...w, evidenceIds: Object.freeze(w.evidenceIds)
    }))),
    evidence: Object.freeze(plan.evidence.map((e) => Object.freeze(e)))
  });
}

module.exports = { authorizeCrossWorkEvidence };
