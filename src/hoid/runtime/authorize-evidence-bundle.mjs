import { authorizeEvidence } from "./authorize-evidence.mjs";

const deny = (code) => Object.freeze({ allowed: false, code });

function record(value, keys) {
  try {
    if (!value || typeof value !== "object" || Array.isArray(value)) return null;
    const proto = Object.getPrototypeOf(value);
    if (proto !== Object.prototype && proto !== null) return null;
    const own = Reflect.ownKeys(value);
    if (own.length !== keys.length || own.some(k => typeof k !== "string" || !keys.includes(k))) return null;
    const copy = Object.create(null);
    for (const key of keys) {
      const descriptor = Object.getOwnPropertyDescriptor(value, key);
      if (!descriptor || !("value" in descriptor) || !descriptor.enumerable) return null;
      copy[key] = descriptor.value;
    }
    return copy;
  } catch {
    return null;
  }
}

function dataArray(value, max, min = 1) {
  try {
    if (!Array.isArray(value)) return null;
    const lengthDescriptor = Object.getOwnPropertyDescriptor(value, "length");
    const length = lengthDescriptor && "value" in lengthDescriptor ? lengthDescriptor.value : null;
    if (!Number.isSafeInteger(length) || length < min || length > max) return null;
    const keys = Reflect.ownKeys(value);
    if (keys.length !== length + 1 || keys.some(k =>
      k !== "length" && !(typeof k === "string" && /^(0|[1-9][0-9]*)$/.test(k) && Number(k) < length)
    )) return null;
    const result = [];
    for (let i = 0; i < length; i += 1) {
      const descriptor = Object.getOwnPropertyDescriptor(value, String(i));
      if (!descriptor || !("value" in descriptor) || !descriptor.enumerable) return null;
      result.push(descriptor.value);
    }
    return result;
  } catch {
    return null;
  }
}

function snapshotProgress(value) {
  try {
    if (!value || typeof value !== "object" || Array.isArray(value)) return null;
    const proto = Object.getPrototypeOf(value);
    if (proto !== Object.prototype && proto !== null) return null;
    const keys = Reflect.ownKeys(value);
    if (keys.length === 0 || keys.length > 100 || keys.some(k => typeof k !== "string")) return null;
    const copy = Object.create(null);
    for (const workId of keys) {
      const descriptor = Object.getOwnPropertyDescriptor(value, workId);
      if (!descriptor || !("value" in descriptor) || !descriptor.enumerable) return null;
      const state = record(descriptor.value, ["editionId", "throughChapter"]);
      if (!state || typeof state.editionId !== "string" || !state.editionId ||
          !Number.isSafeInteger(state.throughChapter) || state.throughChapter < 0) return null;
      copy[workId] = Object.freeze(state);
    }
    return Object.freeze(copy);
  } catch {
    return null;
  }
}

/**
 * Authorizes a complete evidence bundle spanning one or more works.
 * No partial receipts are returned: one denied or malformed item denies the
 * entire bundle. Progress is snapshotted per work before the canonical
 * chapter-frontier gate is invoked.
 */
export function authorizeEvidenceBundle(input) {
  const root = record(input, ["reader", "progress", "sources", "evidence", "consents"]);
  if (!root) return deny("INVALID_BUNDLE_INPUT");
  const reader = record(root.reader, ["readerId"]);
  const progressInput = record(root.progress, ["readerId", "byWork"]);
  const sourcesRaw = dataArray(root.sources, 100);
  const evidenceRaw = dataArray(root.evidence, 500);
  const consentsRaw = root.consents === null ? [] : dataArray(root.consents, 100, 0);
  const byWork = progressInput && snapshotProgress(progressInput.byWork);
  if (!reader || !progressInput || !sourcesRaw || !evidenceRaw || !consentsRaw || !byWork ||
      typeof reader.readerId !== "string" || !reader.readerId ||
      reader.readerId !== progressInput.readerId) return deny("INVALID_BUNDLE_CONTEXT");
  const progress = Object.freeze({ readerId: reader.readerId, byWork });

  const sourceById = new Map();
  for (const raw of sourcesRaw) {
    const source = record(raw, ["sourceId", "workId", "editionId", "manifestRevision", "digest", "status", "spoilerRisk"]);
    if (!source || Object.values(source).some(v => typeof v !== "string" || !v) ||
        sourceById.has(source.sourceId)) return deny("INVALID_OR_DUPLICATE_SOURCE");
    sourceById.set(source.sourceId, Object.freeze(source));
  }

  const consentBySource = new Map();
  for (const raw of consentsRaw) {
    const consent = record(raw, ["readerId", "workId", "sourceDigest", "scope", "explicit"]);
    if (!consent || typeof consent.readerId !== "string" || typeof consent.workId !== "string" ||
        typeof consent.sourceDigest !== "string" || typeof consent.scope !== "string" ||
        consent.explicit !== true) return deny("INVALID_CONSENT");
    const key = consent.workId + "\u0000" + consent.sourceDigest;
    if (consentBySource.has(key)) return deny("DUPLICATE_CONSENT");
    consentBySource.set(key, Object.freeze(consent));
  }

  const evidenceIds = new Set();
  const receipts = [];
  for (const raw of evidenceRaw) {
    const evidence = record(raw, ["sourceId", "editionId", "manifestRevision", "digest", "unitId", "unitOrdinal", "requiredUnitOrdinals"]);
    const prerequisites = evidence && dataArray(evidence.requiredUnitOrdinals, 100, 0);
    if (!evidence || typeof evidence.sourceId !== "string" || typeof evidence.unitId !== "string" ||
        !evidence.unitId || evidenceIds.has(evidence.unitId) || !prerequisites ||
        prerequisites.some(n => !Number.isSafeInteger(n) || n < 1)) {
      return deny("INVALID_OR_DUPLICATE_EVIDENCE");
    }
    evidenceIds.add(evidence.unitId);
    const normalizedEvidence = Object.freeze({ ...evidence, requiredUnitOrdinals: Object.freeze(prerequisites) });
    const source = sourceById.get(evidence.sourceId);
    if (!source) return deny("EVIDENCE_SOURCE_MISSING");
    const consent = consentBySource.get(source.workId + "\u0000" + source.digest) ?? null;
    const result = authorizeEvidence({ reader, progress, source, evidence: normalizedEvidence, consent });
    if (!result.allowed) return deny(result.code);
    receipts.push(Object.freeze({
      evidenceId: result.evidenceId,
      sourceId: source.sourceId,
      workId: source.workId,
      editionId: source.editionId,
      manifestRevision: source.manifestRevision,
      sourceDigest: source.digest
    }));
  }

  return Object.freeze({
    allowed: true,
    code: "COMPLETE_EVIDENCE_BUNDLE_AUTHORIZED",
    receipts: Object.freeze(receipts)
  });
}
