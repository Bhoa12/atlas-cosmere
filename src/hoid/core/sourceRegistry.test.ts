import { describe, expect, it } from "vitest";
import { isRetrievalEligible, validateSourceRegistryEntry, type SourceRegistryEntry } from "./sourceRegistry";

const entry = (overrides: Partial<SourceRegistryEntry> = {}): SourceRegistryEntry => ({
  sourceId: "source-1",
  workId: "work-1",
  editionId: "edition-1",
  manifestRevision: "manifest-1",
  access: "available",
  inspection: "reading-structure",
  artifactDigest: "sha256:synthetic",
  accessReceiptId: "receipt-1",
  checkedAt: "2026-12-04T09:00:00Z",
  ...overrides,
});

describe("source registry", () => {
  it("accepts a host-receipted source with inspected reading structure", () => {
    const result = validateSourceRegistryEntry(entry());
    expect(result.ok).toBe(true);
    if (result.ok) expect(isRetrievalEligible(result.entry)).toBe(true);
  });

  it("keeps catalog-only entries unknown and ineligible", () => {
    const result = validateSourceRegistryEntry({
      sourceId: "catalog-title",
      workId: "work-1",
      editionId: "edition-unknown",
      manifestRevision: "catalog-only",
      access: "unknown",
      inspection: "none",
    });
    expect(result.ok).toBe(true);
    if (result.ok) expect(isRetrievalEligible(result.entry)).toBe(false);
  });

  it("rejects available entries without an access receipt or digest", () => {
    expect(validateSourceRegistryEntry(entry({ accessReceiptId: undefined })).ok).toBe(false);
    expect(validateSourceRegistryEntry(entry({ artifactDigest: undefined })).ok).toBe(false);
  });

  it("rejects impossible state combinations", () => {
    expect(validateSourceRegistryEntry(entry({ access: "unavailable" })).ok).toBe(false);
    expect(validateSourceRegistryEntry(entry({ access: "unknown", inspection: "metadata" })).ok).toBe(false);
    expect(validateSourceRegistryEntry(entry({ access: "available", inspection: "none" })).ok).toBe(true);
  });

  it("rejects accessor-bearing and proxy values without throwing", () => {
    const accessor = Object.defineProperty({ ...entry() }, "workId", { get: () => "work-1" });
    expect(validateSourceRegistryEntry(accessor).ok).toBe(false);
    const hostile = new Proxy({}, { ownKeys() { throw new Error("trap"); } });
    expect(() => validateSourceRegistryEntry(hostile)).not.toThrow();
    expect(validateSourceRegistryEntry(hostile).ok).toBe(false);
  });
});
