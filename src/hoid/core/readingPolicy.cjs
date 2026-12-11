'use strict';
const hasOwn = (v,k) => Object.prototype.hasOwnProperty.call(v,k);
const isRecord = v => v !== null && typeof v === 'object' && (Object.getPrototypeOf(v) === Object.prototype || Object.getPrototypeOf(v) === null);
function normalizeProgress(p) {
  if (!isRecord(p)) throw new TypeError('invalid_progress');
  const keys=['workId','editionId','manifestRevision','progressRevision','completedOrdinal'];
  if (Object.keys(p).length!==5 || keys.some(k=>!hasOwn(p,k))) throw new TypeError('invalid_progress_shape');
  for (const k of keys.slice(0,3)) if(typeof p[k]!=='string'||!p[k].trim()) throw new TypeError('invalid_'+k);
  if(!Number.isSafeInteger(p.progressRevision)||p.progressRevision<1||!Number.isSafeInteger(p.completedOrdinal)||p.completedOrdinal<0) throw new TypeError('invalid_progress_position');
  return Object.freeze({workId:p.workId,editionId:p.editionId,manifestRevision:p.manifestRevision,progressRevision:p.progressRevision,completedOrdinal:p.completedOrdinal});
}
function authorizeEvidence({evidence,activeProgress,grants=[]}={}) {
  const active=normalizeProgress(activeProgress);
  if(!isRecord(evidence)) return Object.freeze({allowed:false,reason:'invalid-evidence'});
  const keys=['evidenceId','workId','editionId','manifestRevision','chapterOrdinal'];
  if(Object.keys(evidence).length!==5||keys.some(k=>!hasOwn(evidence,k))||keys.slice(0,4).some(k=>typeof evidence[k]!=='string'||!evidence[k].trim())||!Number.isSafeInteger(evidence.chapterOrdinal)||evidence.chapterOrdinal<1) return Object.freeze({allowed:false,reason:'invalid-evidence'});
  let scope=evidence.workId===active.workId&&evidence.editionId===active.editionId?active:null;
  if(!scope){if(!Array.isArray(grants))return Object.freeze({allowed:false,reason:'invalid-grants'});for(const g of grants){try{const n=normalizeProgress(g);if(n.workId===evidence.workId&&n.editionId===evidence.editionId){scope=n;break;}}catch{}}}
  if(!scope)return Object.freeze({allowed:false,reason:'work-or-edition-not-authorized'});
  if(evidence.manifestRevision!==scope.manifestRevision)return Object.freeze({allowed:false,reason:'manifest-revision-mismatch'});
  if(evidence.chapterOrdinal>scope.completedOrdinal)return Object.freeze({allowed:false,reason:'chapter-ahead-of-progress'});
  return Object.freeze({allowed:true,evidenceId:evidence.evidenceId,workId:evidence.workId,editionId:evidence.editionId,chapterOrdinal:evidence.chapterOrdinal,progressRevision:scope.progressRevision});
}
function filterAuthorizedEvidence(input){if(!isRecord(input)||!Array.isArray(input.evidence))throw new TypeError('invalid_evidence_batch');const allowed=[],rejected=[];for(const e of input.evidence){const d=authorizeEvidence({evidence:e,activeProgress:input.activeProgress,grants:input.grants||[]});(d.allowed?allowed:rejected).push(d);}return Object.freeze({allowed:Object.freeze(allowed),rejected:Object.freeze(rejected)});}
module.exports={normalizeProgress,authorizeEvidence,filterAuthorizedEvidence};
