-- Metadata and generated answer payload only. Never store EPUB text or extracted passages.
-- Progress is scoped per authenticated reader, canonical work, and concrete edition.
CREATE TABLE IF NOT EXISTS hoid_reader_progress (
  subject_id TEXT NOT NULL,
  work_id TEXT NOT NULL,
  edition_id TEXT NOT NULL,
  revision TEXT NOT NULL,
  max_unit_order INTEGER NOT NULL CHECK (max_unit_order >= 0),
  authorized BOOLEAN NOT NULL DEFAULT TRUE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT hoid_reader_progress_scope_pk PRIMARY KEY (subject_id, work_id, edition_id)
);

CREATE TABLE IF NOT EXISTS hoid_published_answers (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  subject_id TEXT NOT NULL,
  idempotency_key TEXT NOT NULL,
  work_id TEXT NOT NULL,
  edition_id TEXT NOT NULL,
  progress_revision TEXT NOT NULL,
  payload JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT hoid_published_answers_subject_idempotency_unique UNIQUE (subject_id, idempotency_key),
  CONSTRAINT hoid_published_answers_progress_scope_fk
    FOREIGN KEY (subject_id, work_id, edition_id)
    REFERENCES hoid_reader_progress (subject_id, work_id, edition_id)
    ON DELETE RESTRICT
);

CREATE INDEX IF NOT EXISTS hoid_published_answers_subject_created_idx
  ON hoid_published_answers (subject_id, created_at DESC);
