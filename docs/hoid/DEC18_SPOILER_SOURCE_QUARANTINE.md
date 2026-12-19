# 18 December 2026 spoiler-stream source quarantine

## Decision

The Brandon Sanderson birthday spoiler stream held on 18 December 2026 is classified as a **critical-risk, Cosmere-wide external source**. Its announcement explicitly warned that the stream and associated question thread could contain full-Cosmere spoilers. Arcanum now indexes post-event material, so the record is no longer an upcoming-event notice: it is a completed event under quarantine.

## Retrieval policy

- Exclude the stream, live chat, Reddit question thread, transcripts, and community annotations from ordinary reader retrieval.
- Do not ingest raw transcripts, answers, excerpts, summaries, or embeddings through this record.
- Require human review before creating any derivative.
- Any derivative must carry provenance, spoiler scope, work/chapter authorization, and a separate retrieval policy.
- Never treat a community transcript as a substitute for the private EPUB catalog or a verified literary passage.

## Data minimization

The machine-readable record stores only event metadata, source URLs, trust labels, and the quarantine decision. It deliberately contains no plot claims, Q&A content, transcript fragments, or copyrighted text.

## Sources reviewed on 19 December 2026

- Event announcement and warning: https://manatoastmedia.com/brandon-sanderson-birthday-spoiler-stream-2026/
- Post-event community transcript index: https://wob.coppermind.net/recent/
- Official Dragonsteel Nexus context: https://www.dragonsteelbooks.com/blogs/the-cognitive-realm/dsnx-news

## Validation

Run:

```sh
node --test data/hoid/external-source-adjudications/2026-12-18-birthday-spoiler-stream.test.mjs
```

This is a metadata policy test. It does not assert that any transcript has been reviewed or that private EPUBs are available.
