import test from "node:test";
import assert from "node:assert/strict";
import { evaluateSourceAccess } from "./source-access-policy.mjs";

const reader = { subjectId: "reader-a", workId: "mistborn-era1", editionId: "epub-es-v1", completedUnit: 12 };
const source = { id: "local-epub-chunk-12", type: "primary", publicationStatus: "released",
  scope: { kind: "work", workId: "mistborn-era1", editionId: "epub-es-v1", maxUnit: 12 } };

test("allows a released source at or before the reader boundary in the exact edition", () => {
  assert.deepEqual(evaluateSourceAccess(source, reader), { allowed: true, reason: "within_reader_progress" });
});
test("blocks a source beyond the completed chapter boundary", () => {
  assert.equal(evaluateSourceAccess({ ...source, scope: { ...source.scope, maxUnit: 13 } }, reader).reason, "beyond_reader_progress");
});
test("blocks sources from a different work", () => {
  assert.equal(evaluateSourceAccess({ ...source, scope: { ...source.scope, workId: "stormlight" } }, reader).reason, "different_work");
});
test("blocks sources from a different EPUB edition even when work and unit match", () => {
  assert.equal(evaluateSourceAccess({ ...source, scope: { ...source.scope, editionId: "epub-en-v2" } }, reader).reason, "different_edition");
});
test("fails closed when the reader or work-scoped source has no edition identity", () => {
  const { editionId: _readerEdition, ...readerWithoutEdition } = reader;
  const { editionId: _sourceEdition, ...sourceScope } = source.scope;
  assert.equal(evaluateSourceAccess(source, readerWithoutEdition).reason, "invalid_reader_progress");
  assert.equal(evaluateSourceAccess({ ...source, scope: sourceScope }, reader).reason, "invalid_source_scope");
});
test("blocks unreleased and unknown publication states", () => {
  assert.equal(evaluateSourceAccess({ ...source, publicationStatus: "unreleased" }, reader).reason, "source_not_released");
  assert.equal(evaluateSourceAccess({ ...source, publicationStatus: "unknown" }, reader).reason, "unknown_publication_state");
});
test("global quarantine overrides otherwise eligible source metadata", () => {
  assert.equal(evaluateSourceAccess(source, reader, [{ scope: "global", active: true }]).reason, "source_quarantined");
});
test("blocks cross-work sources unless explicitly enabled", () => {
  const globalSource = { ...source, scope: { kind: "global" } };
  assert.equal(evaluateSourceAccess(globalSource, reader).reason, "cross_work_knowledge_not_enabled");
  assert.equal(evaluateSourceAccess(globalSource, { ...reader, allowCrossWorkKnowledge: true }).allowed, true);
});
test("fails closed for malformed progress and incomplete source metadata", () => {
  assert.equal(evaluateSourceAccess(source, { ...reader, completedUnit: "12" }).reason, "invalid_reader_progress");
  assert.equal(evaluateSourceAccess({ ...source, id: "" }, reader).reason, "incomplete_source_metadata");
});
test("quarantine by source ID blocks the matching source", () => {
  assert.equal(evaluateSourceAccess(source, reader, [{ sourceId: source.id, active: true }]).reason, "source_quarantined");
});
