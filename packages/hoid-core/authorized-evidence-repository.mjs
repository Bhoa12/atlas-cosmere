import { resolveAdmittedEvidenceHandles } from "./admitted-evidence-handle-retrieval.mjs";
const hasOwn = (v,k) => Object.prototype.hasOwnProperty.call(v,k);
function snap(v, keys) {
  if (!v || typeof v !== "object" || Array.isArray(v)) return null;
  try {
    const p=Object.getPrototypeOf(v), own=Reflect.ownKeys(v);
    if ((p!==Object.prototype && p!==null) || own.some(k=>typeof k!=="string"||!keys.includes(k))) return null;
    const out=Object.create(null);
    for(const k of own){const d=Object.getOwnPropertyDescriptor(v,k);if(!d||!hasOwn(d,"value")||!d.enumerable)return null;out[k]=d.value;}
    return out;
  } catch { return null; }
}
function handlesSnapshot(v) {
  if(!Array.isArray(v))return null;
  try {
    if(Object.getPrototypeOf(v)!==Array.prototype)return null;
    const n=Object.getOwnPropertyDescriptor(v,"length")?.value;
    if(!Number.isSafeInteger(n)||Reflect.ownKeys(v).length!==n+1)return null;
    const out=[];
    for(let i=0;i<n;i++){const d=Object.getOwnPropertyDescriptor(v,String(i));if(!d||!hasOwn(d,"value")||typeof d.value!=="string"||!/^[a-z0-9][a-z0-9._-]{1,127}$/.test(d.value))return null;out.push(d.value);}
    return new Set(out).size===out.length?out:null;
  } catch { return null; }
}
const REQUEST_KEYS=["requiredSourceIds","requestedSourceIds","registry","evidenceIndex","grant","currentPolicyVersion","store","expectedIndexRevision"];
export async function retrieveAuthorizedEvidenceHandles(raw) {
  const request=snap(raw,REQUEST_KEYS);
  if(!request||!request.store||typeof request.store!=="object"||Array.isArray(request.store))return Object.freeze({allowed:false,reason:"invalid_request"});
  const store=snap(request.store,["readSourceHandles"]);
  if(!store||typeof store.readSourceHandles!=="function"||typeof request.expectedIndexRevision!=="string"||!request.expectedIndexRevision.trim())return Object.freeze({allowed:false,reason:"invalid_store_contract"});
  const grant=snap(request.grant,["readerId","workId","editionId","maxReadingUnit","policyVersion"]);
  if(!grant||["readerId","workId","editionId"].some(k=>typeof grant[k]!=="string"||!grant[k].trim()))return Object.freeze({allowed:false,reason:"invalid_grant"});
  const auth=resolveAdmittedEvidenceHandles({requiredSourceIds:request.requiredSourceIds,requestedSourceIds:request.requestedSourceIds,registry:request.registry,evidenceIndex:request.evidenceIndex,grant,currentPolicyVersion:request.currentPolicyVersion});
  if(!auth.allowed)return auth;
  const result=[],seen=new Set();
  try {
    for(const sourceId of auth.sourceIds){
      const stored=await store.readSourceHandles({readerId:grant.readerId,workId:grant.workId,sourceId,editionId:grant.editionId,expectedRevision:request.expectedIndexRevision});
      const snapshot=snap(stored,["revision","handles"]);
      if(!snapshot||snapshot.revision!==request.expectedIndexRevision)return Object.freeze({allowed:false,reason:"evidence_index_revision_mismatch"});
      const ids=handlesSnapshot(snapshot.handles);
      if(!ids||ids.length===0)return Object.freeze({allowed:false,reason:"invalid_persisted_evidence_handles"});
      for(const id of ids){if(seen.has(id))return Object.freeze({allowed:false,reason:"duplicate_persisted_evidence_handle"});seen.add(id);result.push(id);}
    }
  } catch { return Object.freeze({allowed:false,reason:"evidence_store_unavailable"}); }
  return Object.freeze({allowed:true,reason:null,evidenceIds:Object.freeze(result),sourceIds:auth.sourceIds,lineageIds:auth.lineageIds,indexRevision:request.expectedIndexRevision});
}
