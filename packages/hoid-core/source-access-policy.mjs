/**
 * Provider-neutral source eligibility policy.
 * Metadata only: this module never loads or emits source text.
 */
const PUBLICATION_STATES = new Set(["released", "unreleased"]);
const SOURCE_TYPES = new Set(["primary", "secondary", "community", "stream"]);

const deny = (reason) => Object.freeze({ allowed: false, reason });

export function evaluateSourceAccess(source, reader, quarantine = []) {
  if (!source || !reader || typeof source !== "object" || typeof reader !== "object") return deny("invalid_context");
  if (!source.id || !source.scope || !source.publicationStatus || !source.type) return deny("incomplete_source_metadata");
  if (!reader.subjectId || !reader.workId || !reader.editionId ||
      !Number.isInteger(reader.completedUnit) || reader.completedUnit < 0) return deny("invalid_reader_progress");
  if (!PUBLICATION_STATES.has(source.publicationStatus)) return deny("unknown_publication_state");
  if (source.publicationStatus !== "released") return deny("source_not_released");
  if (!SOURCE_TYPES.has(source.type)) return deny("unknown_source_type");

  const blocked = quarantine.some((entry) => entry?.active === true && (
    entry.sourceId === source.id ||
    entry.scope === "global" ||
    (entry.scope === "work" && entry.workId === source.scope.workId)
  ));
  if (blocked) return deny("source_quarantined");

  if (source.scope.kind === "global") {
    if (reader.allowCrossWorkKnowledge !== true) return deny("cross_work_knowledge_not_enabled");
    if (source.type === "stream" || source.type === "community") return deny("untrusted_global_source");
    return Object.freeze({ allowed: true, reason: "explicit_global_access" });
  }

  if (source.scope.kind !== "work" || !source.scope.workId || !source.scope.editionId ||
      !Number.isInteger(source.scope.maxUnit) || source.scope.maxUnit < 0) return deny("invalid_source_scope");
  if (source.scope.workId !== reader.workId) return deny("different_work");
  if (source.scope.editionId !== reader.editionId) return deny("different_edition");
  if (source.scope.maxUnit > reader.completedUnit) return deny("beyond_reader_progress");
  return Object.freeze({ allowed: true, reason: "within_reader_progress" });
}
