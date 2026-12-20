-- Tenant isolation for Hoid. Run as the schema owner/migration role.
-- The database login identity must be bound to exactly one application subject.
-- Do not use a caller-settable custom GUC as the RLS identity source.
CREATE TABLE IF NOT EXISTS hoid_principal_bindings (
  login_role NAME PRIMARY KEY,
  subject_id TEXT NOT NULL UNIQUE,
  CONSTRAINT hoid_principal_bindings_subject_nonempty CHECK (length(subject_id) BETWEEN 1 AND 200)
);

REVOKE ALL ON hoid_principal_bindings FROM PUBLIC;

CREATE OR REPLACE FUNCTION hoid_current_subject_id()
RETURNS TEXT
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
  SELECT b.subject_id
  FROM public.hoid_principal_bindings AS b
  WHERE b.login_role = session_user::name
$$;

REVOKE ALL ON FUNCTION hoid_current_subject_id() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION hoid_current_subject_id() TO PUBLIC;

ALTER TABLE hoid_reader_progress ENABLE ROW LEVEL SECURITY;
ALTER TABLE hoid_reader_progress FORCE ROW LEVEL SECURITY;
ALTER TABLE hoid_published_answers ENABLE ROW LEVEL SECURITY;
ALTER TABLE hoid_published_answers FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS hoid_progress_select_own ON hoid_reader_progress;
CREATE POLICY hoid_progress_select_own ON hoid_reader_progress
  FOR SELECT USING (subject_id = hoid_current_subject_id());

DROP POLICY IF EXISTS hoid_progress_insert_own ON hoid_reader_progress;
CREATE POLICY hoid_progress_insert_own ON hoid_reader_progress
  FOR INSERT WITH CHECK (subject_id = hoid_current_subject_id());

DROP POLICY IF EXISTS hoid_progress_update_own ON hoid_reader_progress;
CREATE POLICY hoid_progress_update_own ON hoid_reader_progress
  FOR UPDATE
  USING (subject_id = hoid_current_subject_id())
  WITH CHECK (subject_id = hoid_current_subject_id());

DROP POLICY IF EXISTS hoid_answers_select_own ON hoid_published_answers;
CREATE POLICY hoid_answers_select_own ON hoid_published_answers
  FOR SELECT USING (subject_id = hoid_current_subject_id());

DROP POLICY IF EXISTS hoid_answers_insert_own ON hoid_published_answers;
CREATE POLICY hoid_answers_insert_own ON hoid_published_answers
  FOR INSERT WITH CHECK (subject_id = hoid_current_subject_id());

-- Intentionally no UPDATE or DELETE policy for published answers.
