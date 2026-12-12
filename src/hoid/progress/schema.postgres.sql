-- Hoid authoritative reader progress.
-- Apply through the deployment's migration system; never run automatically at app startup.
CREATE TABLE IF NOT EXISTS hoid_reader_progress (
  reader_id TEXT PRIMARY KEY,
  revision BIGINT NOT NULL CHECK (revision >= 1),
  envelope JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CHECK (jsonb_typeof(envelope -> 'payload') = 'object'),
  CHECK (
    envelope #>> '{payload,readerId}' IS NOT NULL
    AND envelope #>> '{payload,readerId}' = reader_id
  ),
  CHECK (
    envelope #>> '{payload,revision}' IS NOT NULL
    AND envelope #>> '{payload,revision}' ~ '^[0-9]+$'
    AND (envelope #>> '{payload,revision}')::NUMERIC = revision::NUMERIC
  )
);
