# Hoid recovery decision races

## Purpose

The local recovery checkpoint stores reader intent only. It is not a narrative
answer, evidence record, provider payload, or spoiler authorization.

This document defines the UI decision boundary for asynchronous recovery.

## Decision authority

Each mounted Hoid recovery surface owns one
`HoidConversationRecoveryDecisionSession`. The session issues opaque,
mount-local tickets for:

- `load`: initial inspection of the local checkpoint;
- `resume`: a user-confirmed restore that refreshes reading progress and
  rebuilds a plan against the active catalogue.

Starting a newer operation invalidates the prior ticket. A reader action that
chooses to continue without restoring calls `invalidate()` before changing UI
state. Unmount also invalidates the session.

An asynchronous result may update the screen only while its exact ticket is
current. Structural copies, serialized tickets, and tickets from another
screen instance are never accepted.

## Reader decisions that supersede recovery

The following actions settle the current mount's recovery choice and revoke
pending work:

- choosing “Empezar de nuevo”;
- selecting/changing the reading focus or answer scope;
- changing topic interests;
- submitting a new conversational message.

A successful, explicitly confirmed restore is the only path that applies a
restore plan. It retains its own current ticket while resetting the old
conversation transcript.

## Progress and scope checks

The decision ticket is necessary but not sufficient. A resume operation must
also:

1. refresh durable progress;
2. rebuild the recovery plan against the active work catalogue;
3. compare the latest progress revision and fingerprint with the refreshed
   snapshot immediately before committing UI state;
4. require `requiresExplicitResume === true`;
5. avoid restoring answers, citations, evidence, locators, provider payloads,
   or runtime trust markers.

If progress changes, the operation does not apply its plan. The normal
progress-bound load effect may re-evaluate the stored reader intent.

## Persistence ordering

Checkpoint writes remain serialized through the existing local save queue and
SQLite compare-and-swap generation. A fresh reader decision invalidates pending
restore operations before the settled state schedules its new checkpoint or
logical clear. The store's monotonic generation/tombstone semantics continue
to prevent stale writes from reviving a cleared record.

## Non-goals

This session does not:

- cancel SQLite at the native driver level;
- authorize narrative claims or unlock chapters;
- persist decision tickets;
- synchronize recovery across devices;
- inspect or copy EPUB/XHTML text.

Tests use synthetic data only. Real Android/iOS lifecycle and native SQLite
contention still require device-level validation.


## Reader explanation preference

The checkpoint may also contain one closed presentation preference:
`explanationDepth` (`brief`, `detailed`, or `comparative`). It is not
narrative content and does not change the authorized evidence set or spoiler
boundary. Changing it is a fresh reader decision and invalidates a pending
restore before the UI state is updated.

Older v1 checkpoints without this field remain readable and default to
`detailed`. The digest keeps the legacy v1 input shape when the field is
absent; when present, the selected depth is included in the digest. On restore,
the preference survives progress changes and scope pruning because it is
independent of any book, chapter, entity, claim, or evidence.
