const EXTERNAL_ONLY = new Set(["author_qa","author_interview","publisher_metadata","marketing_sample","fan_reference"]);
const REQUIRED_BOOK = ["admissionStatus","quarantined","workId","editionId","manifestRevision","chapterIndex","readerFrontier"];
function ownDataRecord(value) {
  if (value === null || typeof value !== "object") return null;
  try {
    const proto = Object.getPrototypeOf(value);
    if (proto !== Object.prototype && proto !== null) return null;
    const out = Object.create(null);
    for (const [key, d] of Object.entries(Object.getOwnPropertyDescriptors(value))) {
      if (!Object.hasOwn(d, "value") || d.get || d.set) return null;
      out[key] = d.value;
    }
    return out;
  } catch { return null; }
}
/** External commentary is never chapter evidence, even when authoritative. */
export function classifyEvidenceChannel(input, expected) {
  const record = ownDataRecord(input);
  if (!record || typeof record.sourceKind !== "string") return { decision: "deny", code: "MALFORMED_RECORD" };
  if (EXTERNAL_ONLY.has(record.sourceKind)) return {
    decision: "external_only",
    code: record.quarantined === true ? "QUARANTINED_EXTERNAL_SOURCE" : "NOT_CHAPTER_EVIDENCE",
    usableForChapterAnswer: false
  };
  if (record.sourceKind !== "book_text") return { decision: "deny", code: "UNKNOWN_SOURCE_KIND" };
  const scope = ownDataRecord(expected);
  if (!scope) return { decision: "deny", code: "MALFORMED_SCOPE" };
  for (const key of REQUIRED_BOOK) if (!Object.hasOwn(record, key)) return { decision: "deny", code: "MISSING_FIELD" };
  if (record.admissionStatus !== "admitted" || record.quarantined !== false) return { decision: "deny", code: "SOURCE_NOT_ADMITTED" };
  if (record.workId !== scope.workId || record.editionId !== scope.editionId || record.manifestRevision !== scope.manifestRevision)
    return { decision: "deny", code: "SCOPE_MISMATCH" };
  if (!Number.isSafeInteger(record.chapterIndex) || !Number.isSafeInteger(record.readerFrontier) || record.chapterIndex < 0 || record.readerFrontier < 0)
    return { decision: "deny", code: "INVALID_FRONTIER" };
  if (record.chapterIndex > record.readerFrontier) return { decision: "deny", code: "BEYOND_READING_FRONTIER" };
  return { decision: "allow", code: "CHAPTER_EVIDENCE_ALLOWED", usableForChapterAnswer: true };
}