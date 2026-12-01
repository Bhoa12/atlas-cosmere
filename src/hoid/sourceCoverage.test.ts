import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { getHoidSourceCoverageReport } from "./sourceCoverage";
import { HOID_EDITORIAL_DRAFTS } from "./editorialDrafts";
import { getVerifiedChapterDocumentNumbers } from "./verifiedChapterDocuments";

function work(id: string) {
  const result = getHoidSourceCoverageReport().works.find(candidate => candidate.workId === id);
  if (!result) throw new Error(`Missing source coverage for ${id}`);
  return result;
}

describe("Hoid metadata-only source coverage", () => {
  it("covers the complete supplied 24-work bibliography without implying narrative inspection", () => {
    const report = getHoidSourceCoverageReport();

    expect(report.integrity).toBe("consistent");
    expect(report.scope).toBe("metadata-only");
    expect(report.catalogue).toEqual({
      totalWorks: 24,
      cosmereWorks: 17,
      rosharWorks: 7,
      fingerprint: "4cc935583679307826664e2555f2df6ae55d8784b758c6aaf35afbc05e43b01b",
      accessStatus: "not-asserted",
      sourceContentIncluded: false,
    });
    expect(report.works).toHaveLength(24);
  });

  it("distinguishes verified navigation locators from inspected chapter bodies", () => {
    const report = getHoidSourceCoverageReport();

    expect(report.navigation).toEqual({
      worksWithVerifiedLocators: 20,
      totalVerifiedChapterLocators: 1110,
    });
    expect(report.chapterBodies).toEqual({
      worksWithInspectedDocuments: 8,
      totalInspectedChapterDocuments: 121,
    });
  });

  it("reports only the eight works with individually inspected chapter documents", () => {
    expect(work("tfe").inspectedChapterNumbers).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
    expect(work("twok").inspectedChapterNumbers).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26]);
    expect(work("wor").inspectedChapterNumbers).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
    expect(work("ob").inspectedChapterNumbers).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
    expect(work("row").inspectedChapterNumbers).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
    expect(work("sawt").inspectedChapterNumbers).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
    expect(work("edgedancer").inspectedChapterNumbers).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20]);
    expect(work("dawnshard").inspectedChapterNumbers).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19]);

    for (const id of ["woa", "hoa", "aol", "sos", "bom", "tlm", "warbreaker", "elantris", "tress", "yumi", "sunlit", "isles", "arcanum"]) {
      expect(work(id).inspectedChapterDocumentCount).toBe(0);
    }
  });

  it("keeps the current 76 summaries in pending review and production empty", () => {
    const report = getHoidSourceCoverageReport();

    expect(report.editorial).toEqual({
      worksWithStagedSummaries: 7,
      stagedSummaryCount: 76,
      pendingReviewSummaryCount: 76,
      draftRegistryStatus: "pending-review",
      productionKnowledgeEntryCount: 0,
      approvedClaimCount: 0,
      productionRegistryStatus: "empty",
    });
    expect(work("tfe").stagedSummaryChapterNumbers).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 11, 12]);
    expect(work("wor").stagedSummaryChapterNumbers).toEqual([11]);
    expect(work("ob").stagedSummaryChapterNumbers).toEqual([11]);
    expect(work("row").stagedSummaryChapterNumbers).toEqual([11]);
    expect(work("twok").stagedSummaryChapterNumbers).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 19, 20, 21, 22, 23, 24, 25, 26]);
    expect(work("edgedancer").stagedSummaryChapterNumbers).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 20]);
    expect(work("dawnshard").stagedSummaryChapterNumbers).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18]);
  });

  it("reports Elantris and Viento y Verdad as partial rather than complete", () => {
    const elantris = work("elantris").navigation;
    expect(elantris).toMatchObject({
      kind: "ambiguous-numbered-chapters",
      status: "partial",
      chapterCount: 63,
      safeNumericProgressThroughChapter: 47,
      ambiguousChapterNumbers: [48, 51, 57],
      verifiedLocatorCount: 47,
      manifestUnitCount: 47,
      safePrefixComplete: true,
    });

    const sawt = work("sawt").navigation;
    expect(sawt).toMatchObject({
      kind: "ambiguous-numbered-chapters",
      status: "partial",
      chapterCount: 147,
      safeNumericProgressThroughChapter: 11,
      ambiguousChapterNumbers: [12, 14],
      verifiedLocatorCount: 15,
      manifestUnitCount: 15,
      safePrefixComplete: true,
    });
  });

  it("keeps White Sand volume segmentation and Arcanum section segmentation blocked", () => {
    for (const id of ["white-sand-1", "white-sand-2", "white-sand-3"]) {
      expect(work(id).navigation).toMatchObject({
        kind: "requires-volume-segmentation",
        status: "blocked",
        verifiedLocatorCount: 0,
      });
      expect(work(id).readingManifest).toEqual({
        status: "unavailable",
        reason: "segmentation-unverified",
      });
    }

    expect(work("arcanum").navigation).toMatchObject({
      kind: "collection-sections",
      status: "blocked",
      verifiedLocatorCount: 0,
    });
  });

  it("does not expose summary prose, document hashes or chapter titles", () => {
    const report = getHoidSourceCoverageReport();
    for (const entry of report.works) {
      expect(entry).not.toHaveProperty("summary");
      expect(entry).not.toHaveProperty("documentSha256");
      expect(entry).not.toHaveProperty("navigationSha256");
      expect(entry).not.toHaveProperty("chapterTitles");
    }
    expect(JSON.stringify(report)).not.toContain("Rysn recibe");
  });

  it("returns immutable, sorted inspected chapter-number snapshots", () => {
    const numbers = getVerifiedChapterDocumentNumbers("twok");
    expect(numbers).toEqual(work("twok").inspectedChapterNumbers);
    expect(Object.isFrozen(numbers)).toBe(true);
    expect(getVerifiedChapterDocumentNumbers("unknown-work")).toEqual([]);
    expect(Object.isFrozen(getVerifiedChapterDocumentNumbers(null))).toBe(true);

    const report = getHoidSourceCoverageReport();
    expect(Object.isFrozen(report)).toBe(true);
    expect(Object.isFrozen(report.works)).toBe(true);
    expect(Object.isFrozen(report.works[0])).toBe(true);
    expect(Object.isFrozen(report.works[0].inspectedChapterNumbers)).toBe(true);
  });
  it("keeps every human-readable coverage row synchronized with the metadata report", () => {
    const report = getHoidSourceCoverageReport();
    const document = readFileSync("docs/hoid/SOURCE_COVERAGE_AUDIT.md", "utf8");
    const lines = document.split(/\r?\n/u);

    const metric = (label: string): number => {
      const row = lines.find(line => line.startsWith(`| ${label} |`));
      if (!row) throw new Error(`Missing coverage metric in documentation: ${label}`);
      return Number(row.split("|")[2].trim().replace(/,/gu, ""));
    };

    expect(metric("Bibliography entries")).toBe(report.catalogue.totalWorks);
    expect(metric("Edition structures")).toBe(report.catalogue.totalWorks);
    expect(metric("Verified numbered-chapter locators")).toBe(report.navigation.totalVerifiedChapterLocators);
    expect(metric("Works with at least one verified locator")).toBe(report.navigation.worksWithVerifiedLocators);
    expect(metric("Individually inspected chapter documents")).toBe(report.chapterBodies.totalInspectedChapterDocuments);
    expect(metric("Works with inspected chapter documents")).toBe(report.chapterBodies.worksWithInspectedDocuments);
    expect(metric("Original staged chapter summaries")).toBe(report.editorial.stagedSummaryCount);
    expect(metric("Summaries pending review")).toBe(report.editorial.pendingReviewSummaryCount);
    expect(metric("Production knowledge entries")).toBe(report.editorial.productionKnowledgeEntryCount);
    expect(metric("Approved production claims")).toBe(report.editorial.approvedClaimCount);

    for (const entry of report.works) {
      const rows = lines.filter(line => line.startsWith("| `" + entry.workId + "` |"));
      expect(rows, "documentation row for " + entry.workId).toHaveLength(1);
      if (rows.length !== 1) continue;
      const cells = rows[0].split("|").map(cell => cell.trim());
      expect(Number(cells[3]), entry.workId + " navigation locators").toBe(entry.navigation.verifiedLocatorCount);
      expect(Number(cells[4]), entry.workId + " inspected documents").toBe(entry.inspectedChapterDocumentCount);
      expect(Number(cells[5]), entry.workId + " staged summaries").toBe(entry.stagedSummaryCount);
    }
  });

  it("binds the newly staged chapter-25 summary to the inspected XHTML and next-cursor boundary", () => {
    const draft = HOID_EDITORIAL_DRAFTS.find(item =>
      item.id === "twok.chapter-025.kaladin-lirin-hesina-and-roshone-arrival"
    );
    expect(draft).toBeDefined();
    expect(draft).toMatchObject({
      firstSafeAppearance: { bookId: "twok", chapter: 25 },
      evidenceSource: { bookId: "twok", chapter: 25, locatorId: "nav:roshar-omnibus-v1:08280d2afd0845699e5a9987d38c11c4f68626b372404700ac67ce604bf00025:L1-048.xhtml" },
      evidenceUnlock: { bookId: "twok", chapter: 25 },
      sourceIntegrity: {
        editionId: "roshar-omnibus-v1",
        navigationSha256: "08280d2afd0845699e5a9987d38c11c4f68626b372404700ac67ce604bf00025",
        documentSha256: "fe1ffc0569d5c4ca0cd57089de84a48cbf94a263883665c5da65a34aae060fe0",
      },
      summaryIntegrity: { sha256: "25647b66b4403e574d6fd3a8922ad9609eb3dc5272d65b20065aa0898884feff" },
      review: { status: "pending-review" },
    });
    expect(draft?.summary).toContain("siete años antes");
    expect(draft?.summaryKind).toBe("original-editorial-summary");
  });

});
