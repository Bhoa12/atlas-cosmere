# EPUB archive preflight

This contract validates a bounded inventory emitted by a trusted ZIP central-directory parser. It does **not** parse ZIP bytes, verify CRC values, defend against parser vulnerabilities, or prove that XML/HTML content is safe.

## Policy

- Require the EPUB `mimetype` entry first, stored (method 0), with the 20-byte media type payload.
- Reject absolute paths, traversal segments, backslashes, control characters, duplicate paths, encrypted entries and symbolic links.
- Accept only ZIP Store and Deflate methods.
- Bound entry count, individual uncompressed size, total uncompressed size and compression ratio.
- Return frozen path/size/method metadata only. Never return archive payloads.

Default limits are intentionally conservative and configurable by the importing application. Limits must be reviewed against the largest legitimate user-provided editions before production use.

## Required adapter responsibilities

The ZIP adapter must enforce input byte limits before parsing, use a maintained parser, validate central/local header consistency, verify CRC, reject malformed offsets and overlapping entries, and execute in a resource-limited process. XML parsing must disable external entities and network access. No archive bytes or literary text belong in Git, CI artifacts, logs, or telemetry.

A successful preflight is not an ingestion result. It does not create reading manifests or authorize chapter evidence.
