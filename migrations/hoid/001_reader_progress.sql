-- Metadata only; no EPUB text or narrative summaries.
CREATE TABLE IF NOT EXISTS hoid_reader_progress (
  reader_id TEXT NOT NULL,
  work_id TEXT NOT NULL,
  edition_id TEXT NOT NULL,
  manifest_revision TEXT NOT NULL,
  completed_through_chapter INTEGER NOT NULL CHECK (completed_through_chapter >= 0),
  revision BIGINT NOT NULL CHECK (revision >= 1),
  updated_at TIMESTAMPTZ NOT NULL,
  PRIMARY KEY (reader_id, work_id, edition_id, manifest_revision)
);
CREATE INDEX IF NOT EXISTS hoid_reader_progress_reader_idx
  ON hoid_reader_progress (reader_id, updated_at DESC);
