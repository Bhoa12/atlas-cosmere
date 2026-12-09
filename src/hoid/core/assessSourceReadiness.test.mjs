import { describe, expect, it } from "vitest";
import { assessSourceReadiness } from "./assessSourceReadiness.mjs";

describe("assessSourceReadiness", () => {
  it("does not promote catalog membership to evidence access", () => {
    expect(assessSourceReadiness({ sourceId: "mistborn-1", status: "catalog_only" }))
      .toMatchObject({ status: "catalog_only", usableAsEvidence: false });
  });

  it("requires a verified content locator and edition", () => {
    expect(assessSourceReadiness({
      sourceId: "book", status: "content_located",
      editionId: "edition-1",
      locator: { resourceId: "chapter-1.xhtml", fragment: "p-4" }
    })).toMatchObject({ status: "content_located", usableAsEvidence: true });
    expect(assessSourceReadiness({
      sourceId: "book", status: "content_located",
      locator: { resourceId: "chapter-1.xhtml", fragment: "p-4" }
    })).toMatchObject({ status: "unverified", usableAsEvidence: false });
  });

  it("rejects malformed statuses and accessor-backed fields without invoking them", () => {
    let called = false;
    const record = { sourceId: "book" };
    Object.defineProperty(record, "status", { get() { called = true; return "content_located"; } });
    expect(assessSourceReadiness(record)).toMatchObject({ usableAsEvidence: false });
    expect(called).toBe(false);
  });

  it("does not treat navigation verification as a passage locator", () => {
    expect(assessSourceReadiness({ sourceId: "book", status: "navigation_verified" }))
      .toMatchObject({ usableAsEvidence: false });
  });
});
