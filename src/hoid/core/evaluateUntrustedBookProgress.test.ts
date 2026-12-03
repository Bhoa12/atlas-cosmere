import { describe, expect, it } from "vitest";
import { evaluateUntrustedBookProgress } from "./evaluateUntrustedBookProgress";

const progress = {
  workId: "work-a",
  editionId: "edition-1",
  manifestRevision: "rev-1",
  completedThrough: 4,
};
const evidence = {
  workId: "work-a",
  editionId: "edition-1",
  manifestRevision: "rev-1",
  sectionOrdinal: 3,
};

describe("evaluateUntrustedBookProgress", () => {
  it("passes plain data to the book-local evaluator", () => {
    expect(evaluateUntrustedBookProgress(progress, evidence)).toEqual({
      allowed: true,
      reason: "within-completed-progress",
    });
  });

  it("rejects accessor-backed values without invoking getters", () => {
    let invoked = false;
    const hostile = Object.defineProperty({ ...evidence }, "workId", {
      enumerable: true,
      get() {
        invoked = true;
        throw new Error("must not execute");
      },
    });
    expect(evaluateUntrustedBookProgress(progress, hostile)).toEqual({
      allowed: false,
      reason: "malformed-input",
    });
    expect(invoked).toBe(false);
  });

  it("rejects custom prototypes and extra keys", () => {
    expect(
      evaluateUntrustedBookProgress(progress, Object.assign(Object.create({ x: 1 }), evidence)),
    ).toEqual({ allowed: false, reason: "malformed-input" });
    expect(
      evaluateUntrustedBookProgress(progress, { ...evidence, spoilerOverride: true }),
    ).toEqual({ allowed: false, reason: "malformed-input" });
  });

  it("fails closed when proxy reflection throws", () => {
    const hostile = new Proxy(evidence, {
      ownKeys() {
        throw new Error("reflection failure");
      },
    });
    expect(evaluateUntrustedBookProgress(progress, hostile)).toEqual({
      allowed: false,
      reason: "malformed-input",
    });
  });

  it("rejects malformed progress as well as malformed evidence", () => {
    expect(evaluateUntrustedBookProgress({ ...progress, extra: true }, evidence)).toEqual({
      allowed: false,
      reason: "malformed-input",
    });
  });
});
