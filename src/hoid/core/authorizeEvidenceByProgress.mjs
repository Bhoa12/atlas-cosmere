/**
 * Conservative progress gate for evidence candidates.
 * Work, edition and manifest revision must match exactly; ordinals must come
 * from that verified manifest. Hostile objects are denied without propagation.
 */
export function authorizeEvidenceByProgress(input) {
  try {
    const args = readRecord(input);
    if (!args.ok) return deny("invalid_input");
    const progressValue = ownData(args.value, "progress");
    const evidenceValue = ownData(args.value, "evidence");
    if (!progressValue.ok || !evidenceValue.ok) return deny("invalid_input");

    const progress = readRecord(progressValue.value);
    const evidence = readRecord(evidenceValue.value);
    if (!progress.ok || !evidence.ok) return deny("invalid_input");

    // Snapshot each field exactly once; never repeatedly consult caller-controlled objects.
    const fields = [
      ownData(progress.value, "workId"), ownData(evidence.value, "workId"),
      ownData(progress.value, "editionId"), ownData(evidence.value, "editionId"),
      ownData(progress.value, "manifestRevision"), ownData(evidence.value, "manifestRevision"),
      ownData(progress.value, "chapterOrdinal"), ownData(evidence.value, "chapterOrdinal")
    ];
    if (!fields.every(x => x.ok)) return deny("invalid_input");
    const [pWork, eWork, pEdition, eEdition, pManifest, eManifest, pOrdinal, eOrdinal] = fields.map(x => x.value);

    if (![pWork, eWork, pEdition, eEdition, pManifest, eManifest].every(x => typeof x === "string" && x.trim())) {
      return deny("missing_scope");
    }
    if (pWork !== eWork) return deny("different_work");
    if (pEdition !== eEdition) return deny("different_edition");
    if (pManifest !== eManifest) return deny("different_manifest");
    if (!Number.isSafeInteger(pOrdinal) || pOrdinal < 0 ||
        !Number.isSafeInteger(eOrdinal) || eOrdinal < 0) {
      return deny("unknown_position");
    }
    if (eOrdinal > pOrdinal) return deny("beyond_progress");
    return Object.freeze({ allowed: true, reason: "within_progress" });
  } catch {
    return deny("invalid_input");
  }
}

function readRecord(value) {
  if (value === null || typeof value !== "object" || Array.isArray(value)) return { ok: false };
  const proto = Object.getPrototypeOf(value);
  if (proto !== Object.prototype && proto !== null) return { ok: false };
  return { ok: true, value };
}

function ownData(record, key) {
  const descriptor = Object.getOwnPropertyDescriptor(record, key);
  if (!descriptor || !Object.prototype.hasOwnProperty.call(descriptor, "value")) return { ok: false };
  return { ok: true, value: descriptor.value };
}

function deny(reason) {
  return Object.freeze({ allowed: false, reason });
}
