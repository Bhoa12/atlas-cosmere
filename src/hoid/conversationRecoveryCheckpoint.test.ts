import { describe, expect, it } from "vitest";
import { HOID_SOURCE_BIBLIOGRAPHY } from "./bibliography";
import {
  createHoidConversationRecoveryCheckpoint,
  createHoidConversationRecoveryCoordinator,
  deserializeHoidConversationRecoveryCheckpoint,
  planHoidConversationRecovery,
  serializeHoidConversationRecoveryCheckpoint,
  type HoidConversationRecoveryStorePort,
} from "./conversationRecoveryCheckpoint";

const firstBook = HOID_SOURCE_BIBLIOGRAPHY[0].id;
const secondBook = HOID_SOURCE_BIBLIOGRAPHY[1].id;
const progressScope = Object.freeze({ revision: 12, fingerprint: "a".repeat(64) });
const changedScope = Object.freeze({ revision: 13, fingerprint: "b".repeat(64) });

function input(overrides: Record<string, unknown> = {}) {
  return {
    schemaVersion: 1,
    progressScope,
    readingFocusBookId: firstBook,
    answerScope: { mode: "single-work", bookIds: [firstBook] },
    selectedTopicIds: ["character"],
    investigationIntent: { domain: "character-evolution", topic: "capability" },
    explanationDepth: "detailed",
    ...overrides,
  };
}

function activeContext(
  scope: Readonly<{ revision: number; fingerprint: string }> = progressScope,
  books: string[] = [firstBook, secondBook],
) {
  return { currentProgressScope: scope, activeBookIds: books };
}

describe("Hoid conversation recovery checkpoint", () => {
  it("round-trips only canonical reader intent and excludes narrative or provider data", () => {
    const checkpoint = createHoidConversationRecoveryCheckpoint(input());
    expect(checkpoint).not.toBeNull();
    const serialized = serializeHoidConversationRecoveryCheckpoint(checkpoint);
    expect(serialized).not.toBeNull();
    expect(serialized).not.toMatch(/answerText|citations|evidenceIds|cursor|locatorId|providerPayload|turnEnvelope/u);
    const decoded = deserializeHoidConversationRecoveryCheckpoint(serialized);
    expect(decoded.status).toBe("valid");
    if (decoded.status !== "valid") return;
    expect(decoded.checkpoint.readingFocusBookId).toBe(firstBook);
    expect(decoded.checkpoint.answerScope.mode).toBe("single-work");
    expect(decoded.checkpoint.selectedTopicIds).toEqual(["character"]);
    expect(decoded.checkpoint.investigationIntent).toEqual({
      domain: "character-evolution",
      topic: "capability",
    });
    expect(decoded.checkpoint.explanationDepth).toBe("detailed");
  });

  it("rejects unknown fields, unsupported books, unknown topics and invalid domain/topic pairs", () => {
    expect(createHoidConversationRecoveryCheckpoint(input({ provider: "remote" }))).toBeNull();
    expect(createHoidConversationRecoveryCheckpoint(input({ digest: "0".repeat(64) }))).toBeNull();
    expect(createHoidConversationRecoveryCheckpoint(input({
      readingFocusBookId: "unknown-work",
    }))).toBeNull();
    expect(createHoidConversationRecoveryCheckpoint(input({
      selectedTopicIds: ["future-spoiler-topic"],
    }))).toBeNull();
    expect(createHoidConversationRecoveryCheckpoint(input({
      investigationIntent: { domain: "magic-system", topic: "relationship" },
    }))).toBeNull();
    expect(createHoidConversationRecoveryCheckpoint(input({
      investigationIntent: { domain: "toString", topic: "call" },
    }))).toBeNull();
    expect(createHoidConversationRecoveryCheckpoint(input({
      explanationDepth: "spoiler-mode",
    }))).toBeNull();
  });

  it("rejects malformed, duplicate and invalid answer-scope selections", () => {
    expect(createHoidConversationRecoveryCheckpoint(input({
      answerScope: { mode: "automatic", bookIds: [firstBook] },
    }))).toBeNull();
    expect(createHoidConversationRecoveryCheckpoint(input({
      answerScope: { mode: "single-work", bookIds: [firstBook, secondBook] },
    }))).toBeNull();
    expect(createHoidConversationRecoveryCheckpoint(input({
      answerScope: { mode: "cross-work", bookIds: [firstBook, firstBook] },
    }))).toBeNull();
  });

  it("rejects accessors without invoking them", () => {
    let calls = 0;
    const hostileScope = Object.create(null);
    Object.defineProperties(hostileScope, {
      revision: { enumerable: true, value: 12 },
      fingerprint: {
        enumerable: true,
        get() {
          calls += 1;
          return progressScope.fingerprint;
        },
      },
    });
    expect(createHoidConversationRecoveryCheckpoint(input({
      progressScope: hostileScope,
    }))).toBeNull();
    expect(calls).toBe(0);
  });

  it("keeps legacy checkpoints readable and defaults their explanation preference safely", () => {
    const legacyInput = input();
    delete (legacyInput as unknown as Record<string, unknown>).explanationDepth;
    const checkpoint = createHoidConversationRecoveryCheckpoint(legacyInput);
    expect(checkpoint?.explanationDepth).toBeUndefined();
    const serialized = serializeHoidConversationRecoveryCheckpoint(checkpoint);
    const decoded = deserializeHoidConversationRecoveryCheckpoint(serialized);
    expect(decoded.status).toBe("valid");
    const plan = planHoidConversationRecovery(
      decoded.status === "valid" ? decoded.checkpoint : null,
      activeContext(),
    );
    expect(plan?.explanationDepth).toBe("detailed");
  });

  it("preserves explanation depth when the old book scope is pruned", () => {
    const crossWork = createHoidConversationRecoveryCheckpoint(input({
      explanationDepth: "comparative",
      readingFocusBookId: secondBook,
      answerScope: { mode: "cross-work", bookIds: [firstBook, secondBook] },
    }));
    const plan = planHoidConversationRecovery(crossWork, activeContext(progressScope, [firstBook]));
    expect(plan?.status).toBe("scope-pruned");
    expect(plan?.explanationDepth).toBe("comparative");
  });

  it("detects payload corruption through its digest", () => {
    const serialized = serializeHoidConversationRecoveryCheckpoint(input());
    expect(serialized).not.toBeNull();
    if (!serialized) return;
    const altered = serialized.replace('"topic":"capability"', '"topic":"knowledge"');
    expect(deserializeHoidConversationRecoveryCheckpoint(altered).status).toBe("invalid");
  });

  it("strips all book-bound and investigation intent when progress has changed", () => {
    const checkpoint = createHoidConversationRecoveryCheckpoint(input());
    const plan = planHoidConversationRecovery(checkpoint, activeContext(changedScope));
    expect(plan?.status).toBe("progress-changed");
    expect(plan?.readingFocusBookId).toBeUndefined();
    expect(plan?.answerScope).toEqual({ mode: "automatic", bookIds: [] });
    expect(plan?.selectedTopicIds).toEqual(["character"]);
    expect(plan?.investigationIntent).toBeUndefined();
    expect(plan?.explanationDepth).toBe("detailed");
    expect(plan?.requiresExplicitResume).toBe(true);
  });

  it("restores a matching focus and scope as intent, never as an authorization", () => {
    const checkpoint = createHoidConversationRecoveryCheckpoint(input());
    const plan = planHoidConversationRecovery(checkpoint, activeContext());
    expect(plan?.status).toBe("ready");
    expect(plan?.readingFocusBookId).toBe(firstBook);
    expect(plan?.answerScope).toEqual({ mode: "single-work", bookIds: [firstBook] });
    expect(plan?.investigationIntent?.topic).toBe("capability");
    expect(plan?.explanationDepth).toBe("detailed");
    expect(plan?.requiresExplicitResume).toBe(true);
    expect(plan && "turnEnvelope" in plan).toBe(false);
  });

  it("prunes inactive books and clears investigation intent after scope changes", () => {
    const crossWork = createHoidConversationRecoveryCheckpoint(input({
      readingFocusBookId: secondBook,
      answerScope: { mode: "cross-work", bookIds: [firstBook, secondBook] },
    }));
    const plan = planHoidConversationRecovery(crossWork, activeContext(progressScope, [firstBook]));
    expect(plan?.status).toBe("scope-pruned");
    expect(plan?.readingFocusBookId).toBeUndefined();
    expect(plan?.answerScope).toEqual({ mode: "automatic", bookIds: [] });
    expect(plan?.investigationIntent).toBeUndefined();
  });

  it("drops a singular reading focus when restoring a cross-work comparison", () => {
    const crossWork = createHoidConversationRecoveryCheckpoint(input({
      readingFocusBookId: firstBook,
      answerScope: { mode: "cross-work", bookIds: [firstBook, secondBook] },
    }));
    const plan = planHoidConversationRecovery(crossWork, activeContext());
    expect(plan?.status).toBe("scope-pruned");
    expect(plan?.readingFocusBookId).toBeUndefined();
    expect(plan?.answerScope).toEqual({
      mode: "cross-work",
      bookIds: [firstBook, secondBook].sort(),
    });
    expect(plan?.investigationIntent).toBeUndefined();
  });

  it("rejects malformed restore contexts and invalid active-book collections", () => {
    const checkpoint = createHoidConversationRecoveryCheckpoint(input());
    expect(planHoidConversationRecovery(checkpoint, {
      currentProgressScope: progressScope,
      activeBookIds: ["unknown-work"],
    })).toBeNull();
    expect(planHoidConversationRecovery(checkpoint, {
      currentProgressScope: progressScope,
      activeBookIds: new Array(1),
    })).toBeNull();
  });
});

describe("Hoid conversation recovery coordinator", () => {
  it("uses atomic generation compare-and-swap and restores only a revalidated plan", async () => {
    let generation = 0;
    let payload: string | null = null;
    const store: HoidConversationRecoveryStorePort = Object.freeze({
      async read() {
        return payload === null ? null : { generation, payload };
      },
      async compareAndSwap(expected, next) {
        if ((payload === null && expected !== null) ||
            (payload !== null && expected !== generation)) return "conflict";
        generation += 1;
        payload = next;
        return "saved";
      },
      async clear(expected) {
        if (payload === null || expected !== generation) return "conflict";
        generation += 1;
        payload = null;
        return "cleared";
      },
    });
    const coordinator = createHoidConversationRecoveryCoordinator(store);
    expect(await coordinator.save(input())).toBe("saved");
    const restored = await coordinator.restore(activeContext());
    expect(restored.status).toBe("ready");
    if (restored.status === "ready") {
      expect(restored.requiresExplicitResume).toBe(true);
      expect("turnEnvelope" in restored).toBe(false);
    }
    expect(await coordinator.clear()).toBe("cleared");
    expect((await coordinator.restore(activeContext())).status).toBe("empty");
  });

  it("rejects malformed stored payloads and never treats them as a restore plan", async () => {
    const store: HoidConversationRecoveryStorePort = Object.freeze({
      async read() { return { generation: 1, payload: "{broken" }; },
      async compareAndSwap() { return "saved"; },
      async clear() { return "cleared"; },
    });
    const coordinator = createHoidConversationRecoveryCoordinator(store);
    expect(await coordinator.restore(activeContext())).toEqual({ status: "invalid-checkpoint" });
  });

  it("refuses to overwrite a structurally invalid store record", async () => {
    let writes = 0;
    const store: HoidConversationRecoveryStorePort = Object.freeze({
      async read() { return { generation: "one", payload: "{}" }; },
      async compareAndSwap() {
        writes += 1;
        return "saved";
      },
      async clear() { return "cleared"; },
    });
    const coordinator = createHoidConversationRecoveryCoordinator(store);
    expect(await coordinator.save(input())).toBe("invalid-store-record");
    expect(writes).toBe(0);
  });

  it("treats a generation-bearing tombstone as empty but carries its generation into the next save", async () => {
    let expectedSeen: number | null | undefined;
    let payload: string | null = "";
    let generation = 7;
    const store: HoidConversationRecoveryStorePort = Object.freeze({
      async read() {
        return payload === null
          ? null
          : { generation, payload };
      },
      async compareAndSwap(expected, next) {
        expectedSeen = expected;
        if (expected !== generation) return "conflict";
        generation += 1;
        payload = next;
        return "saved";
      },
      async clear(expected) {
        if (expected !== generation || payload === null || payload === "") return "conflict";
        generation += 1;
        payload = "";
        return "cleared";
      },
    });
    const coordinator = createHoidConversationRecoveryCoordinator(store);
    expect((await coordinator.restore(activeContext())).status).toBe("empty");
    expect(await coordinator.save(input())).toBe("saved");
    expect(expectedSeen).toBe(7);
    expect(generation).toBe(8);
  });

  it("propagates compare-and-swap conflicts without claiming a save", async () => {
    const store: HoidConversationRecoveryStorePort = Object.freeze({
      async read() { return null; },
      async compareAndSwap() { return "conflict"; },
      async clear() { return "conflict"; },
    });
    const coordinator = createHoidConversationRecoveryCoordinator(store);
    expect(await coordinator.save(input())).toBe("conflict");
  });
});
