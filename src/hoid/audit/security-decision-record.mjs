const KEYS = ["schemaVersion","eventId","requestId","decision","policyVersion","progressRevision","evidenceIds","attestationIds","createdAt","previousDigest","digest"];
const ID = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;
const SHA = /^[a-f0-9]{64}$/;
const TIME = /^\\d{4}-\\d{2}-\\d{2}T\\d{2}:\\d{2}:\\d{2}\\.\\d{3}Z$/;

function record(value) {
  if (value === null || typeof value !== "object" || Array.isArray(value)) return false;
  const proto = Object.getPrototypeOf(value);
  if (proto !== Object.prototype && proto !== null) return false;
  const keys = Reflect.ownKeys(value);
  if (keys.some(k => typeof k !== "string" || !KEYS.includes(k))) return false;
  if (keys.length !== KEYS.length) return false;
  for (const key of KEYS) {
    const d = Object.getOwnPropertyDescriptor(value, key);
    if (!d || !("value" in d) || d.get || d.set || !d.enumerable) return false;
  }
  return true;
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
  return out;
}

function uniqueIds(value, max) {
  if (!Array.isArray(value) || value.length > max) return false;
  const seen = new Set();
  for (let i=0;i<value.length;i++) {
    if (!Object.hasOwn(value,i)) return false;
    const d = Object.getOwnPropertyDescriptor(value,String(i));
    if (!d || !("value" in d) || typeof d.value !== "string" || !ID.test(d.value) || seen.has(d.value)) return false;
    seen.add(d.value);
  }
  return true;
}

function validRequest(value) {
  if (!value || typeof value !== "object") return false;
  for (const key of ["eventId","requestId","policyVersion","progressRevision"])
    if (typeof value[key] !== "string" || !ID.test(value[key])) return false;
  if (!["allow","deny","abstain"].includes(value.decision)) return false;
  if (!TIME.test(value.createdAt) || !Number.isFinite(Date.parse(value.createdAt)) || new Date(value.createdAt).toISOString() !== value.createdAt) return false;
  return uniqueIds(value.evidenceIds,1000) && uniqueIds(value.attestationIds,1000);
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
export async function appendSecurityDecision({input,store,digestPort}) {
  if (!store || typeof store.appendIfHeadMatches !== "function" ||
      !digestPort || typeof digestPort.sha256 !== "function")
    return {appended:false,reason:"missing_trusted_port"};
  try {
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
    const canonical = JSON.stringify(payload);
    const digest = await digestPort.sha256(canonical);
    if (typeof digest !== "string" || !SHA.test(digest))
      return {appended:false,reason:"invalid_digest_port_result"};
    const checked = validateSecurityDecisionRecord({...payload,digest});
    if (!checked.valid) return {appended:false,reason:checked.reason};
    const result = await store.appendIfHeadMatches({
      expectedRevision:head.revision,
      expectedDigest:head.digest,
      record:checked.record
    });
    return result?.appended === true
      ? {appended:true,revision:result.revision,digest}
      : {appended:false,reason:"ledger_head_conflict"};
  } catch {
    return {appended:false,reason:"audit_unavailable"};
  }
}
