'use strict';
const REQUIRED_RECEIPT=['readerId','workId','editionId','manifestRevision','revision','completedThroughChapter','issuedAt','signature'];
const REQUIRED_RECORD=['id','workId','editionId','manifestRevision','chapterStart','chapterEnd','sourceId','sourceRevision','checksum','status'];
const QUERY_FIELDS=['workId','editionId','manifestRevision'];
function invalid(code){return Object.freeze({allowed:false,code,records:Object.freeze([])});}
function snapshotPlainData(value,seen=new WeakSet(),budget={nodes:0},depth=0){
 if(depth>8||++budget.nodes>256)throw new TypeError('Snapshot limits exceeded');
 if(value===null||typeof value==='string'||typeof value==='boolean')return value;
 if(typeof value==='number'&&Number.isFinite(value))return value;
 if(typeof value!=='object'||seen.has(value))throw new TypeError('Unsupported snapshot value');
 const proto=Object.getPrototypeOf(value);
 if(Array.isArray(value)){
  if(proto!==Array.prototype||Reflect.ownKeys(value).some(k=>k!=='length'&&(!Number.isInteger(Number(k))||String(Number(k))!==k||Number(k)<0||Number(k)>=value.length)))throw new TypeError('Invalid array');
  seen.add(value);const out=[];
  for(let i=0;i<value.length;i++){const d=Object.getOwnPropertyDescriptor(value,String(i));if(!d||!Object.prototype.hasOwnProperty.call(d,'value'))throw new TypeError('Sparse or accessor array');out.push(snapshotPlainData(d.value,seen,budget,depth+1));}
  seen.delete(value);return Object.freeze(out);
 }
 if(proto!==Object.prototype&&proto!==null)throw new TypeError('Custom prototype');
 const keys=Reflect.ownKeys(value);if(keys.some(k=>typeof k!=='string'))throw new TypeError('Symbol key');
 seen.add(value);const out=Object.create(null);
 for(const key of keys){const d=Object.getOwnPropertyDescriptor(value,key);if(!d||!Object.prototype.hasOwnProperty.call(d,'value'))throw new TypeError('Accessor property');out[key]=snapshotPlainData(d.value,seen,budget,depth+1);}
 seen.delete(value);return Object.freeze(out);
}
function snapshotPlainObject(value,fields){
 try{if(!value||typeof value!=='object'||Array.isArray(value))return null;const proto=Object.getPrototypeOf(value);if(proto!==Object.prototype&&proto!==null)return null;
 const keys=Reflect.ownKeys(value);if(keys.some(k=>typeof k!=='string'||!fields.includes(k)))return null;const copy=Object.create(null);
 for(const field of fields){const d=Object.getOwnPropertyDescriptor(value,field);if(!d||!Object.prototype.hasOwnProperty.call(d,'value'))return null;copy[field]=snapshotPlainData(d.value);}
 return Object.freeze(copy);}catch{return null;}
}
function validateReceipt(receipt,query,authenticatedReaderId){
 if(typeof authenticatedReaderId!=='string'||!authenticatedReaderId.trim())return'MISSING_AUTHENTICATED_READER';
 if(!receipt||typeof receipt!=='object'||Array.isArray(receipt))return'INVALID_PROGRESS_RECEIPT';
 for(const key of REQUIRED_RECEIPT)if(receipt[key]===undefined||receipt[key]===null||receipt[key]==='')return'INCOMPLETE_PROGRESS_RECEIPT';
 for(const key of ['readerId','workId','editionId','manifestRevision','signature'])if(typeof receipt[key]!=='string'||!receipt[key].trim())return'INVALID_PROGRESS_RECEIPT';
 if(receipt.readerId!==authenticatedReaderId)return'READER_IDENTITY_MISMATCH';
 if(!Number.isSafeInteger(receipt.revision)||receipt.revision<1||!Number.isSafeInteger(receipt.completedThroughChapter)||receipt.completedThroughChapter<0||!Number.isSafeInteger(receipt.issuedAt)||receipt.issuedAt<1)return'INVALID_PROGRESS_RECEIPT';
 if(receipt.workId!==query.workId||receipt.editionId!==query.editionId||receipt.manifestRevision!==query.manifestRevision)return'PROGRESS_SCOPE_MISMATCH';
 return null;
}
function validateRecord(record){
 if(!record||typeof record!=='object'||Array.isArray(record))return false;
 for(const key of REQUIRED_RECORD)if(record[key]===undefined||record[key]===null||record[key]==='')return false;
 for(const key of ['id','workId','editionId','manifestRevision','sourceId','sourceRevision','checksum','status'])if(typeof record[key]!=='string'||!record[key].trim())return false;
 if(!Number.isSafeInteger(record.chapterStart)||record.chapterStart<1||!Number.isSafeInteger(record.chapterEnd)||record.chapterEnd<record.chapterStart)return false;
 if(record.status!=='verified'||['text','passage','content'].some(k=>k in record))return false;return true;
}
function createScopedEvidenceRegistry({listRecords,verifyProgressReceipt,verifyProvenance}){
 if(typeof listRecords!=='function'||typeof verifyProgressReceipt!=='function'||typeof verifyProvenance!=='function')throw new TypeError('All trust and storage ports are required');
 return Object.freeze({async findAuthorized(queryInput,receiptInput,authenticatedReaderId){
  const query=snapshotPlainObject(queryInput,QUERY_FIELDS),receipt=snapshotPlainObject(receiptInput,REQUIRED_RECEIPT);
  if(!query||QUERY_FIELDS.some(k=>typeof query[k]!=='string'||!query[k].trim()))return invalid('INVALID_QUERY');
  if(!receipt)return invalid('INVALID_PROGRESS_RECEIPT');
  const error=validateReceipt(receipt,query,authenticatedReaderId);if(error)return invalid(error);
  let trusted=false;try{trusted=await verifyProgressReceipt(receipt);}catch{return invalid('PROGRESS_VERIFICATION_FAILED');}
  if(trusted!==true)return invalid('UNTRUSTED_PROGRESS');
  let records;try{records=await listRecords(query);}catch{return invalid('REGISTRY_UNAVAILABLE');}
  if(!Array.isArray(records))return invalid('INVALID_REGISTRY_RESPONSE');
  const authorized=[],seen=new Set();
  for(const input of records){const record=snapshotPlainObject(input,[...REQUIRED_RECORD,'locator']);
   if(!record||!validateRecord(record)||seen.has(record.id))continue;seen.add(record.id);
   if(record.workId!==query.workId||record.editionId!==query.editionId||record.manifestRevision!==query.manifestRevision||record.chapterEnd>receipt.completedThroughChapter)continue;
   let ok=false;try{ok=await verifyProvenance(record);}catch{ok=false;}if(ok===true)authorized.push(record);
  }
  return Object.freeze({allowed:true,code:authorized.length?'AUTHORIZED_EVIDENCE':'NO_AUTHORIZED_EVIDENCE',readerId:authenticatedReaderId,progressRevision:receipt.revision,records:Object.freeze(authorized)});
 }});
}
module.exports={snapshotPlainData,snapshotPlainObject,validateReceipt,validateRecord,createScopedEvidenceRegistry};
