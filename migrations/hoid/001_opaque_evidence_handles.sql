-- Opaque evidence handles only; no copyrighted text or embeddings.
-- Runtime role must not own these tables and must not have BYPASSRLS.
CREATE TABLE hoid_evidence_index_revisions (
 reader_id text NOT NULL, work_id text NOT NULL, edition_id text NOT NULL,
 source_id text NOT NULL, index_revision text NOT NULL,
 PRIMARY KEY(reader_id,work_id,edition_id,source_id)
);
CREATE TABLE hoid_evidence_source_handles (
 reader_id text NOT NULL, work_id text NOT NULL, edition_id text NOT NULL,
 source_id text NOT NULL, evidence_handle text NOT NULL,
 PRIMARY KEY(reader_id,work_id,edition_id,source_id,evidence_handle),
 FOREIGN KEY(reader_id,work_id,edition_id,source_id)
 REFERENCES hoid_evidence_index_revisions(reader_id,work_id,edition_id,source_id) ON DELETE CASCADE
);
ALTER TABLE hoid_evidence_index_revisions ENABLE ROW LEVEL SECURITY;
ALTER TABLE hoid_evidence_index_revisions FORCE ROW LEVEL SECURITY;
ALTER TABLE hoid_evidence_source_handles ENABLE ROW LEVEL SECURITY;
ALTER TABLE hoid_evidence_source_handles FORCE ROW LEVEL SECURITY;
CREATE POLICY hoid_reader_work_scope_revisions ON hoid_evidence_index_revisions
 USING(reader_id=current_setting('app.reader_id',true) AND work_id=current_setting('app.work_id',true))
 WITH CHECK(reader_id=current_setting('app.reader_id',true) AND work_id=current_setting('app.work_id',true));
CREATE POLICY hoid_reader_work_scope_handles ON hoid_evidence_source_handles
 USING(reader_id=current_setting('app.reader_id',true) AND work_id=current_setting('app.work_id',true))
 WITH CHECK(reader_id=current_setting('app.reader_id',true) AND work_id=current_setting('app.work_id',true));
CREATE INDEX hoid_evidence_handles_source_lookup ON hoid_evidence_source_handles(reader_id,work_id,edition_id,source_id);
