const KEYS = ["schemaVersion","eventId","requestId","decision","policyVersion","progressRevision","evidenceIds","attestationIds","createdAt","previousDigest","digest"];
const ID = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;
const SHA = /^[a-f0-9]{64}$/;
const TIME = /^\\d{4}-\\d{2}-\\d{2}T\\d{2}:\\d{2}:\\d{2}\\.\\d{3}Z$/;

function record(value) {
  if (value === null || typeof value !== "object" || Array.isArray(value)) return false;
  const proto = Object.getPrototypeOf(value);
  if (proto !== Object.prototype && proto !== null) return false;
  const keys = Reflect.ownKeys(value);
  if (keys.some(k => typeof k !== "string" || !KEYS.includes(k)) || keys.length !== KEYS.length) return false;
  for (const key of KEYS) {
    const d = Object.getOwnPropertyDescriptor(value,key);
    if (!d || !("value" in d) || d.get || d.set || !d.enumerable) return false;
  }
  return true;
}

function snapshotIds(value,max=1000) {
  if (!Array.isArray(value) || Object.getPrototypeOf(value) !== Array.prototype || value.length > max) return null;
  const keys = Reflect.ownKeys(value);
  if (keys.length !== value.length + 1 || !keys.includes("length")) return null;
  const out = [];
  const seen = new Set();
  for (let i=0;i<value.length;i++) {
    const d = Object.getOwnPropertyDescriptor(value,String(i));
    if (!d || !("value" in d) || !d.enumerable || typeof d.value !== "string" || !ID.test(d.value) || seen.has(d.value)) return null;
    seen.add(d.value);
    out.push(d.value);
  }
  return out;
}

function requestInput(value) {
  const allowed = ["eventId","requestId","decision","policyVersion","progressRevision","evidenceIds","attestationIds","createdAt"];
  if (value === null || typeof value !== "object" || Array.isArray(value)) return null;
  const proto = Object.getPrototypeOf(value);
  if (proto !== Object.prototype && proto !== null) return null;
  const keys = Reflect.ownKeys(value);
  if (keys.length !== allowed.length || keys.some(k => typeof k !== "string" || !allowed.includes(k))) return null;
  const out = Object.create(null);
  for (const key of allowed) {
    const d = Object.getOwnPropertyDescriptor(value,key);
    if (!d || !("value" in d) || !d.enumerable) return null;
    out[key] = d.value;
  }
  out.evidenceIds = snapshotIds(out.evidenceIds);
  out.attestationIds = snapshotIds(out.attestationIds);
  if (out.evidenceIds === null || out.attestationIds === null) return null;
  return out;
}

function uniqueIds(value,max) {
  return Array.isArray(value) && value.length <= max &&
    value.every((id,i) => Object.hasOwn(value,i) && typeof id === "string" && ID.test(id)) &&
    new Set(value).size === value.length;
}

function validRequest(value) {
  for (const key of ["eventId","requestId","policyVersion","progressRevision"])
    if (typeof value[key] !== "string" || !ID.test(value[key])) return false;
  if (!["allow","deny","abstain"].includes(value.decision)) return false;
  return TIME.test(value.createdAt) && Number.isFinite(Date.parse(value.createdAt)) &&
    new Date(value.createdAt).toISOString() === value.createdAt &&
    uniqueIds(value.evidenceIds,1000) && uniqueIds(value.attestationIds,1000);
}

/** Validate a metadata-only decision receipt. Narrative text is intentionally forbidden. */
export function validateSecurityDecisionRecord(value) {
  try {
    if (!record(value)) return {valid:false,reason:"invalid_record_shape"};
    if (value.schemaVersion !== 1) return {valid:false,reason:"unsupported_schema"};
    for (const key of ["eventId","requestId","policyVersion","progressRevision"])
      if (typeof value[key] !== "string" || !ID.test(value[key])) return {valid:false,reason:"invalid_identifier"};
    if (!["allow","deny","abstain"].includes(value.decision)) return {valid:false,reason:"invalid_decision"};
    if (!TIME.test(value.createdAt) || !Number.isFinite(Date.parse(value.createdAt)) || new Date(value.createdAt).toISOString() !== value.createdAt)
      return {valid:false,reason:"invalid_timestamp"};
    if (!uniqueIds(value.evidenceIds,1000) || !uniqueIds(value.attestationIds,1000))
      return {valid:false,reason:"invalid_reference_list"};
    if (value.previousDigest !== null && (typeof value.previousDigest !== "string" || !SHA.test(value.previousDigest)))
      return {valid:false,reason:"invalid_previous_digest"};
    if (typeof value.digest !== "string" || !SHA.test(value.digest)) return {valid:false,reason:"invalid_digest"};
    return {valid:true,record:Object.freeze({...value,evidenceIds:Object.freeze([...value.evidenceIds]),attestationIds:Object.freeze([...value.attestationIds])})};
  } catch {
    return {valid:false,reason:"uninspectable_input"};
  }
}

/**
 * Append one decision receipt using compare-and-swap semantics.
 * store.appendIfHeadMatches must be a transactional, durable implementation.
 * digestPort.sha256 accepts canonical UTF-8 bytes and returns a lowercase SHA-256 hex string.
 */
export async function appendSecurityDecision(args) {
  try {
    if (args === null || typeof args !== "object" || Array.isArray(args)) 
      return {appended:false,reason:"invalid_request_envelope"};
    const proto = Object.getPrototypeOf(args);
    if (proto !== Object.prototype && proto !== null)
      return {appended:false,reason:"invalid_request_envelope"};
    const keys = Reflect.ownKeys(args);
    const allowed = ["input","store","digestPort"];
    if (keys.length !== allowed.length || keys.some(k => typeof k !== "string" || !allowed.includes(k)))
      return {appended:false,reason:"invalid_request_envelope"};
    const envelope = Object.create(null);
    for (const key of allowed) {
      const d = Object.getOwnPropertyDescriptor(args,key);
      if (!d || !("value" in d) || !d.enumerable)
        return {appended:false,reason:"invalid_request_envelope"};
      envelope[key] = d.value;
    }
    const {input,store,digestPort} = envelope;
    if (!store || typeof store.appendIfHeadMatches !== "function" ||
        typeof store.readHead !== "function" ||
        !digestPort || typeof digestPort.sha256 !== "function")
      return {appended:false,reason:"missing_trusted_port"};
    const safeInput = requestInput(input);
    if (!safeInput || !validRequest(safeInput))
      return {appended:false,reason:"invalid_request_input"};
    const head = await store.readHead();
    if (!head || (head.digest !== null && !SHA.test(head.digest)) ||
        typeof head.revision !== "string" || !ID.test(head.revision))
      return {appended:false,reason:"invalid_ledger_head"};
    const payload = {
      schemaVersion:1,eventId:safeInput.eventId,requestId:safeInput.requestId,
      decision:safeInput.decision,policyVersion:safeInput.policyVersion,
      progressRevision:safeInput.progressRevision,
      evidenceIds:safeInput.evidenceIds,attestationIds:safeInput.attestationIds,
      createdAt:safeInput.createdAt,previousDigest:head.digest
    };
    const digest = await digestPort.sha256(JSON.stringify(payload));
    if (typeof digest !== "string" || !SHA.test(digest))
      return {appended:false,reason:"invalid_digest_port_result"};
    const checked = validateSecurityDecisionRecord({...payload,digest});
    if (!checked.valid) return {appended:false,reason:checked.reason};
    const result = await store.appendIfHeadMatches({
      expectedRevision:head.revision,expectedDigest:head.digest,record:checked.record
    });
    return result?.appended === true
      ? {appended:true,revision:result.revision,digest}
      : {appended:false,reason:"ledger_head_conflict"};
  } catch {
    return {appended:false,reason:"audit_unavailable"};
  }
}
