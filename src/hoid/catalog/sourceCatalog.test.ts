import { describe, expect, it } from "vitest";
import { findCatalogTitle, sourceCatalog } from "./sourceCatalog";

describe("metadata-only source catalog", () => {
  it("contains the 17 user-supplied Cosmere titles without claiming content access", () => {
    const cosmere = sourceCatalog.filter(item => item.collection === "cosmere");
    expect(cosmere).toHaveLength(17);
    expect(cosmere.every(item => item.contentAccess === "not-verified")).toBe(true);
    expect(cosmere.every(item => item.titleStatus === "user-supplied")).toBe(true);
  });

  it("preserves five unnamed Roshar novels as unresolved metadata, not invented titles", () => {
    const unresolved = sourceCatalog.filter(item => item.titleStatus === "unresolved");
    expect(unresolved).toHaveLength(5);
    expect(unresolved.every(item => item.title === undefined)).toBe(true);
  });

  it("does exact case-insensitive title lookup and does not resolve partial titles", () => {
    expect(findCatalogTitle("  ELANTRIS ")?.id).toBe("cosmere-09");
    expect(findCatalogTitle("Elan")).toBeUndefined();
    expect(findCatalogTitle("")).toBeUndefined();
  });

  it("does not imply an EPUB or passage was inspected", () => {
    expect(sourceCatalog.every(item => item.contentAccess === "not-verified")).toBe(true);
  });
});
