-- Hoid progress row and idempotent answer publication.
-- Apply through the project's migration runner; do not execute against production without review.

CREATE TABLE IF NOT EXISTS hoid_reader_progress (
  reader_id       text        NOT NULL,
  work_id         text        NOT NULL,
  edition_id      text        NOT NULL,
  manifest_digest text        NOT NULL,
  revision        bigint      NOT NULL CHECK (revision > 0),
  completed_unit_ids jsonb    NOT NULL DEFAULT '[]'::jsonb
    CHECK (jsonb_typeof(completed_unit_ids) = 'array'),
  updated_at      timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (reader_id, work_id, edition_id)
);

CREATE TABLE IF NOT EXISTS hoid_answers (
  answer_id         bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  reader_id         text        NOT NULL,
  work_id           text        NOT NULL,
  edition_id        text        NOT NULL,
  progress_revision bigint      NOT NULL CHECK (progress_revision > 0),
  manifest_digest   text        NOT NULL,
  evidence_digest   text        NOT NULL,
  decision_id       text        NOT NULL,
  idempotency_key   text        NOT NULL,
  answer_text       text        NOT NULL,
  answer_digest     text        NOT NULL,
  created_at        timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT hoid_answers_reader_idempotency_unique
    UNIQUE (reader_id, idempotency_key)
);

CREATE INDEX IF NOT EXISTS hoid_answers_scope_created_idx
  ON hoid_answers (reader_id, work_id, edition_id, created_at DESC);
