'use strict';
const SNAPSHOT_KEYS=['workId','editionId','manifestRevision','completedChapterOrdinal','progressRevision','readerSessionId'];
const EVIDENCE_KEYS=['id','workId','editionId','manifestRevision','chapterOrdinal','locatorDigest'];
function exactObject(value,keys,label){
  if(!value||typeof value!=='object'||Array.isArray(value))throw new TypeError(label+' must be an object');
  const proto=Object.getPrototypeOf(value);
  if(proto!==Object.prototype&&proto!==null)throw new TypeError(label+' must be a plain object');
  const own=Reflect.ownKeys(value);
  if(own.some(k=>typeof k!=='string'||!keys.includes(k)))throw new TypeError(label+' has unknown or symbolic keys');
  for(const key of keys){const d=Object.getOwnPropertyDescriptor(value,key);if(!d||!Object.prototype.hasOwnProperty.call(d,'value'))throw new TypeError(label+' has missing or accessor field: '+key);}
  return value;
}
function denseArray(value,max,label){
  if(!Array.isArray(value)||Object.getPrototypeOf(value)!==Array.prototype||value.length<1||value.length>max)throw new TypeError(label+' must be a bounded dense array');
  const keys=Reflect.ownKeys(value);
  if(keys.length!==value.length+1||!keys.includes('length'))throw new TypeError(label+' must be a bounded dense array');
  const out=[];
  for(let i=0;i<value.length;i++){const d=Object.getOwnPropertyDescriptor(value,String(i));if(!d||!Object.prototype.hasOwnProperty.call(d,'value'))throw new TypeError(label+' must be a bounded dense array');out.push(d.value);}
  return out;
}
function safeText(value,label,max=4000){if(typeof value!=='string'||value.length===0||value.length>max)throw new TypeError(label+' is invalid');return value;}
function validateSnapshot(raw){
 const s=exactObject(raw,SNAPSHOT_KEYS,'progress snapshot');
 safeText(s.workId,'workId',128);safeText(s.editionId,'editionId',128);safeText(s.manifestRevision,'manifestRevision',128);safeText(s.readerSessionId,'readerSessionId',256);
 for(const key of ['completedChapterOrdinal','progressRevision'])if(!Number.isSafeInteger(s[key])||s[key]<0)throw new TypeError(key+' must be a non-negative safe integer');
 return Object.freeze(Object.fromEntries(SNAPSHOT_KEYS.map(k=>[k,s[k]])));
}
function sameSnapshot(a,b){return SNAPSHOT_KEYS.every(k=>a[k]===b[k]);}
function validateEvidenceBatch(raw,snapshot){
 const items=denseArray(raw,200,'evidence');const seen=new Set();
 return Object.freeze(items.map((item,index)=>{
  const e=exactObject(item,EVIDENCE_KEYS,'evidence['+index+']');
  safeText(e.id,'evidence id',160);safeText(e.workId,'evidence workId',128);safeText(e.editionId,'evidence editionId',128);safeText(e.manifestRevision,'evidence manifestRevision',128);safeText(e.locatorDigest,'evidence locatorDigest',128);
  if(!Number.isSafeInteger(e.chapterOrdinal)||e.chapterOrdinal<0)throw new TypeError('invalid evidence chapterOrdinal');
  if(seen.has(e.id))throw new TypeError('duplicate evidence id');seen.add(e.id);
  if(e.workId!==snapshot.workId||e.editionId!==snapshot.editionId||e.manifestRevision!==snapshot.manifestRevision||e.chapterOrdinal>snapshot.completedChapterOrdinal)throw new Error('evidence is outside the authorized reading scope');
  return Object.freeze(Object.fromEntries(EVIDENCE_KEYS.map(k=>[k,e[k]])));
 }));
}
function validateClaims(raw,evidence){
 const items=denseArray(raw,100,'claims');const allowed=new Set(evidence.map(e=>e.id));
 return Object.freeze(items.map((item,index)=>{
  const c=exactObject(item,['text','evidenceIds'],'claim['+index+']');safeText(c.text,'claim text',2000);
  const ids=denseArray(c.evidenceIds,20,'claim evidenceIds');
  if(ids.some(id=>typeof id!=='string'||!allowed.has(id))||new Set(ids).size!==ids.length)throw new Error('claim references unknown or duplicate evidence');
  return Object.freeze({text:c.text,evidenceIds:Object.freeze(ids)});
 }));
}
async function prepareAnswerRelease({progressSnapshot,evidence,claims,semanticReview,readCurrentProgress}){
 const before=validateSnapshot(progressSnapshot);const admittedEvidence=validateEvidenceBatch(evidence,before);const admittedClaims=validateClaims(claims,admittedEvidence);
 if(typeof semanticReview!=='function')throw new Error('semantic reviewer is required; abstaining');
 if(typeof readCurrentProgress!=='function')throw new Error('authoritative progress reader is required; abstaining');
 let approved;
 try{approved=await semanticReview({claims:admittedClaims,evidence:admittedEvidence,progress:before});}
 catch{throw new Error('semantic review failed; abstaining');}
 if(approved!==true)throw new Error('semantic review did not approve every claim; abstaining');
 let latestRaw;
 try{latestRaw=await readCurrentProgress({readerSessionId:before.readerSessionId,workId:before.workId,editionId:before.editionId});}
 catch{throw new Error('authoritative progress re-read failed; abstaining');}
 const latest=validateSnapshot(latestRaw);
 if(!sameSnapshot(before,latest))throw new Error('reading progress changed during generation; discard draft');
 return Object.freeze({status:'authorized-draft',workId:before.workId,editionId:before.editionId,manifestRevision:before.manifestRevision,progressRevision:before.progressRevision,claims:admittedClaims});
}
module.exports={prepareAnswerRelease,validateSnapshot,validateEvidenceBatch,validateClaims};
