# Private-source commit guard

## Purpose

Prevent accidental addition of private ebook containers and unusually large text artifacts to the repository. Hoid's private Cosmere/Roshar bibliography is catalog metadata until source bytes are deliberately processed in an authorized environment.

## Enforced checks

- Reject EPUB, MOBI, AZW/AZW3, FB2 and DJVU containers in pull-request changes.
- Reject files under `private-sources/` and `source-dumps/` directories.
- Apply conservative size ceilings to plain-text and structured-text artifacts: 64 KiB for TXT and 256 KiB for Markdown, HTML, XML, JSON, CSV and YAML.
- Fail if Git cannot resolve the committed blob size; an uncertain result is not treated as safe.
- Run unit tests for the policy and inspect only files added, copied or modified by the pull request.

## Limits

This is an accidental-commit guard, not a copyright classifier or a guarantee that a short excerpt is lawful. It does not inspect semantic content, images, archives with misleading extensions, LFS objects, or files already present in the base branch. Reviewers must still reject unauthorized excerpts and narrative dumps.

The guard intentionally does not ingest EPUBs, extract passages, create summaries, or claim that a private source is accessible. Metadata-only catalog entries remain distinct from verified source evidence.
