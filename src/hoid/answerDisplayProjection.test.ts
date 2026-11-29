import { describe, expect, it } from "vitest";
import type { HoidAnswerPresentation, HoidPresentedCitation } from "./answerPresentation";
import type { HoidCrossBookEvidenceSummary } from "./crossBookEvidence";
import { getHoidReadingManifest } from "./readingManifest";
import {
  projectHoidAnswerForDisplay,
  projectHoidCrossBookEvidenceForDisplay,
  projectHoidExactUnitAnswerForDisplay,
  summarizeHoidExactUnitCrossBookDisplay,
} from "./answerDisplayProjection";
import { createHoidChapterReference } from "./chapterReference";
import { composeHoidNarrative } from "./narrativeComposition";
import type {
  HoidExactEvidenceAnswer,
  HoidExactEvidenceAnswerSegment,
  HoidExactEvidenceCitation,
} from "./exactUnitEvidenceRuntime";

const elantrisManifest = getHoidReadingManifest("elantris");
if (elantrisManifest.status !== "ready") throw new Error("Elantris manifest fixture unavailable");
const elantrisChapterFour = elantrisManifest.manifest.units.find(unit => unit.chapterNumber === 4);
if (!elantrisChapterFour?.locatorId) throw new Error("Elantris chapter-four locator unavailable");

const citation: HoidPresentedCitation = Object.freeze({
  evidenceId: "evidence-one",
  sourceBookId: "elantris",
  title: "Elantris",
  chapter: 4,
  locatorId: elantrisChapterFour.locatorId,
});

function readyPresentation(
  overrides: Partial<Extract<HoidAnswerPresentation, { status: "ready" }>> = {},
): Extract<HoidAnswerPresentation, { status: "ready" }> {
  return Object.freeze({
    status: "ready",
    text: "Explicación respaldada.",
    claimIds: Object.freeze(["claim-one"]),
    evidenceIds: Object.freeze(["evidence-one"]),
    citations: Object.freeze([citation]),
    layout: "plain",
    segments: Object.freeze([Object.freeze({
      claimId: "claim-one",
      text: "Explicación respaldada.",
      evidenceIds: Object.freeze(["evidence-one"]),
      citations: Object.freeze([citation]),
    })]),
    ...overrides,
  });
}

function crossBookSummary(): HoidCrossBookEvidenceSummary {
  const elantris = Object.freeze({
    sourceBookId: "elantris",
    title: "Elantris",
    chapters: Object.freeze([4]),
    evidenceIds: Object.freeze(["evidence-one"]),
  });
  const warbreaker = Object.freeze({
    sourceBookId: "warbreaker",
    title: "El aliento de los dioses",
    chapters: Object.freeze([2, 5]),
    evidenceIds: Object.freeze(["evidence-two", "evidence-three"]),
  });
  return Object.freeze({
    workCount: 2,
    works: Object.freeze([elantris, warbreaker]),
    segments: Object.freeze([Object.freeze({
      claimId: "claim-one",
      sourceBookIds: Object.freeze(["elantris", "warbreaker"]),
      works: Object.freeze([elantris, warbreaker]),
    })]),
  });
}

describe("Hoid answer display projection", () => {
  it("strips EPUB locators and evidence IDs from visible citations", () => {
    const display = projectHoidAnswerForDisplay(readyPresentation());
    expect(display).not.toBeNull();
    expect(display!.citations[0]).toEqual({
      sourceBookId: "elantris",
      title: "Elantris",
      chapter: 4,
      chapterOrdinal: 4,
      chapterLabelAmbiguous: false,
    });
    expect(Object.keys(display!.citations[0]).sort()).toEqual([
      "chapter",
      "chapterLabelAmbiguous",
      "chapterOrdinal",
      "sourceBookId",
      "title",
    ]);
    expect(JSON.stringify(display)).not.toContain("private.xhtml");
    expect(JSON.stringify(display)).not.toContain("locatorId");
    expect(JSON.stringify(display)).not.toContain("evidence-one");
    expect(JSON.stringify(display)).not.toContain("unlockChapter");
  });

  it("strips raw evidence lists while preserving claim-to-source attribution", () => {
    const display = projectHoidAnswerForDisplay(readyPresentation());
    expect(display?.segments?.[0]).toEqual({
      claimId: "claim-one",
      text: "Explicación respaldada.",
      citations: [{
        sourceBookId: "elantris",
        title: "Elantris",
        chapter: 4,
        chapterOrdinal: 4,
        chapterLabelAmbiguous: false,
      }],
    });
    expect(display?.segments?.[0]).not.toHaveProperty("evidenceIds");
    expect(display).not.toHaveProperty("claimIds");
    expect(display).not.toHaveProperty("evidenceIds");
  });

  it("creates a detached, deeply frozen display projection", () => {
    const source = readyPresentation();
    const display = projectHoidAnswerForDisplay(source);
    expect(display).not.toBeNull();
    expect(display).not.toBe(source);
    expect(Object.isFrozen(display)).toBe(true);
    expect(Object.isFrozen(display!.citations)).toBe(true);
    expect(Object.isFrozen(display!.citations[0])).toBe(true);
    expect(Object.isFrozen(display!.segments)).toBe(true);
    expect(Object.isFrozen(display!.segments![0])).toBe(true);
    expect(Object.isFrozen(display!.segments![0].citations)).toBe(true);
    expect(Object.isFrozen(display!.segments![0].citations[0])).toBe(true);
  });

  it("supports non-segmented trusted answers without retaining absent fields", () => {
    const display = projectHoidAnswerForDisplay(readyPresentation({
      layout: undefined,
      segments: undefined,
    }));
    expect(display).toEqual({
      text: "Explicación respaldada.",
      citations: [{
        sourceBookId: "elantris",
        title: "Elantris",
        chapter: 4,
        chapterOrdinal: 4,
        chapterLabelAmbiguous: false,
      }],
    });
    expect(display).not.toHaveProperty("layout");
    expect(display).not.toHaveProperty("segments");
  });

  it("rejects incomplete segment presentation contracts", () => {
    expect(projectHoidAnswerForDisplay(readyPresentation({
      layout: undefined,
    }))).toBeNull();
    expect(projectHoidAnswerForDisplay(readyPresentation({
      segments: undefined,
    }))).toBeNull();
  });

  it("rejects an empty segmented answer instead of hiding the answer text", () => {
    expect(projectHoidAnswerForDisplay(readyPresentation({
      segments: Object.freeze([]),
    }))).toBeNull();
  });

  it("disambiguates a repeated chapter label using its exact locator without exposing that locator", () => {
    const manifest = getHoidReadingManifest("sawt");
    expect(manifest.status).toBe("ready");
    if (manifest.status !== "ready") return;
    const duplicateUnits = manifest.manifest.units.filter(unit => unit.chapterNumber === 12);
    expect(duplicateUnits).toHaveLength(2);

    for (const unit of duplicateUnits) {
      if (!unit.locatorId) throw new Error("Duplicate chapter locator must be verified");
      const exactCitation: HoidPresentedCitation = Object.freeze({
        evidenceId: "evidence-" + String(unit.ordinal),
        sourceBookId: "sawt",
        title: "Viento y verdad",
        chapter: 12,
        locatorId: unit.locatorId,
      });
      const display = projectHoidAnswerForDisplay(readyPresentation({
        evidenceIds: Object.freeze([exactCitation.evidenceId]),
        citations: Object.freeze([exactCitation]),
        segments: Object.freeze([Object.freeze({
          claimId: "claim-one",
          text: "Explicación respaldada.",
          evidenceIds: Object.freeze([exactCitation.evidenceId]),
          citations: Object.freeze([exactCitation]),
        })]),
      }));
      expect(display?.citations[0]).toEqual({
        sourceBookId: "sawt",
        title: "Viento y verdad",
        chapter: 12,
        chapterOrdinal: unit.ordinal,
        chapterLabelAmbiguous: true,
      });
      expect(JSON.stringify(display)).not.toContain(unit.locatorId);
      expect(JSON.stringify(display)).not.toContain(exactCitation.evidenceId);
    }
  });

  it("rejects cross-book summaries that contain an ambiguous chapter without an exact locator", () => {
    const sawt = Object.freeze({
      sourceBookId: "sawt",
      title: "Viento y verdad",
      chapters: Object.freeze([12]),
      evidenceIds: Object.freeze(["evidence-sawt"]),
    });
    const elantris = Object.freeze({
      sourceBookId: "elantris",
      title: "Elantris",
      chapters: Object.freeze([4]),
      evidenceIds: Object.freeze(["evidence-one"]),
    });
    expect(projectHoidCrossBookEvidenceForDisplay({
      workCount: 2,
      works: Object.freeze([elantris, sawt]),
      segments: Object.freeze([Object.freeze({
        claimId: "claim-one",
        sourceBookIds: Object.freeze(["elantris", "sawt"]),
        works: Object.freeze([elantris, sawt]),
      })]),
    })).toBeNull();
  });

  it("removes evidence IDs and source-ID lists from cross-work display summaries", () => {
    const display = projectHoidCrossBookEvidenceForDisplay(crossBookSummary());
    expect(display).toEqual({
      workCount: 2,
      works: [
        { sourceBookId: "elantris", title: "Elantris", chapters: [4] },
        { sourceBookId: "warbreaker", title: "El aliento de los dioses", chapters: [2, 5] },
      ],
      segments: [{
        claimId: "claim-one",
        works: [
          { sourceBookId: "elantris", title: "Elantris", chapters: [4] },
          { sourceBookId: "warbreaker", title: "El aliento de los dioses", chapters: [2, 5] },
        ],
      }],
    });
    expect(JSON.stringify(display)).not.toContain("evidence-one");
    expect(JSON.stringify(display)).not.toContain("sourceBookIds");
    expect(JSON.stringify(display)).not.toContain("evidenceIds");
  });

  it("deeply freezes the cross-work display summary", () => {
    const display = projectHoidCrossBookEvidenceForDisplay(crossBookSummary());
    expect(Object.isFrozen(display)).toBe(true);
    expect(Object.isFrozen(display!.works)).toBe(true);
    expect(Object.isFrozen(display!.works[0])).toBe(true);
    expect(Object.isFrozen(display!.works[0].chapters)).toBe(true);
    expect(Object.isFrozen(display!.segments)).toBe(true);
    expect(Object.isFrozen(display!.segments[0].works)).toBe(true);
  });

  it("rejects an inconsistent cross-work summary", () => {
    expect(projectHoidCrossBookEvidenceForDisplay({
      ...crossBookSummary(),
      workCount: 3,
    })).toBeNull();
  });

function exactReference(bookId: string, chapterNumber: number, unitId?: string) {
  const result = createHoidChapterReference(bookId, {
    chapterNumber,
    ...(unitId ? { unitId } : {}),
  });
  if (result.status !== "ready") throw new Error("Exact chapter reference fixture unavailable");
  return result.reference;
}

function exactCitation(
  evidenceId: string,
  bookId: string,
  chapterNumber: number,
  unitId?: string,
): HoidExactEvidenceCitation {
  const source = exactReference(bookId, chapterNumber, unitId);
  return Object.freeze({
    evidenceId,
    source,
    firstSafeAppearance: source,
    unlock: source,
  });
}

function exactAnswer(
  citations: readonly HoidExactEvidenceCitation[],
  layout: "plain" | "grouped" = "plain",
  metadata: Partial<Pick<HoidExactEvidenceAnswerSegment, "intent" | "assertionKind">> = {},
): HoidExactEvidenceAnswer {
  const claimId = "claim.exact-display";
  const evidenceIds = Object.freeze(citations.map(item => item.evidenceId));
  const segments = Object.freeze([Object.freeze({
    claimId,
    text: "Afirmación editorial sintética para la proyección.",
    evidenceIds,
    sources: citations,
    ...metadata,
  })]);
  const composition = composeHoidNarrative({
    segments: Object.freeze([Object.freeze({
      claimId,
      text: segments[0].text,
      evidenceIds,
    })]),
  }, layout);
  if (composition.status !== "ready") throw new Error("Exact-unit narrative fixture unavailable");
  return Object.freeze({
    text: composition.text,
    claimIds: Object.freeze([claimId]),
    evidenceIds,
    entityIds: Object.freeze([]),
    sources: citations,
    segments,
    layout,
  });
}

describe("Hoid exact-unit answer display projection", () => {
  it("projects exact edition references without exposing internal IDs or fingerprints", () => {
    const answer = exactAnswer([exactCitation("evidence.exact-one", "elantris", 4)]);
    const display = projectHoidExactUnitAnswerForDisplay(answer);
    expect(display).not.toBeNull();
    expect(display?.citations[0]).toEqual({
      sourceBookId: "elantris",
      title: "Elantris",
      chapter: 4,
      chapterOrdinal: 4,
      chapterLabelAmbiguous: false,
    });
    expect(JSON.stringify(display)).not.toContain("evidence.exact-one");
    expect(JSON.stringify(display)).not.toContain("identityFingerprint");
    expect(JSON.stringify(display)).not.toContain("unitId");
    expect(JSON.stringify(display)).not.toContain("locatorId");
  });

  it("uses exact unit identity to disambiguate repeated chapter labels", () => {
    const manifest = getHoidReadingManifest("sawt");
    expect(manifest.status).toBe("ready");
    if (manifest.status !== "ready") return;
    const duplicates = manifest.manifest.units.filter(unit => unit.chapterNumber === 12);
    expect(duplicates).toHaveLength(2);
    const citations = duplicates.map((unit, index) =>
      exactCitation("evidence.exact-" + String(index + 1), "sawt", 12, unit.id),
    );
    const display = projectHoidExactUnitAnswerForDisplay(exactAnswer(citations));
    expect(display?.citations.map(citation => citation.chapterOrdinal)).toEqual(
      duplicates.map(unit => unit.ordinal),
    );
    expect(display?.citations.every(citation => citation.chapterLabelAmbiguous)).toBe(true);
    expect(JSON.stringify(display)).not.toContain("unitId");
    expect(JSON.stringify(display)).not.toContain("identityFingerprint");
  });

  it("builds a cross-work display matrix only from validated exact citations", () => {
    const answer = exactAnswer([
      exactCitation("evidence.exact-elantris", "elantris", 4),
      exactCitation("evidence.exact-warbreaker", "warbreaker", 2),
    ]);
    const display = projectHoidExactUnitAnswerForDisplay(answer);
    expect(display).not.toBeNull();
    const summary = summarizeHoidExactUnitCrossBookDisplay(display!);
    expect(summary).toEqual({
      workCount: 2,
      works: [
        { sourceBookId: "warbreaker", title: "El aliento de los dioses", chapters: [2] },
        { sourceBookId: "elantris", title: "Elantris", chapters: [4] },
      ],
      segments: [{
        claimId: "claim.exact-display",
        works: [
          { sourceBookId: "warbreaker", title: "El aliento de los dioses", chapters: [2] },
          { sourceBookId: "elantris", title: "Elantris", chapters: [4] },
        ],
      }],
    });
    expect(JSON.stringify(summary)).not.toContain("evidence.exact");
    expect(JSON.stringify(summary)).not.toContain("identityFingerprint");
  });

  it("projects an editorial interpretation label from claim-hash-bound metadata", () => {
    const answer = exactAnswer(
      [exactCitation("evidence.exact-one", "elantris", 4)],
      "plain",
      { intent: "explain", assertionKind: "interpretation" },
    );
    const display = projectHoidExactUnitAnswerForDisplay(answer);
    expect(display?.segments?.[0].epistemicKind).toBe("editorial-interpretation");
    expect(display?.segments?.[0].epistemicLabel).toBe("INTERPRETACIÓN EDITORIAL");
    expect(JSON.stringify(display)).not.toContain("assertionKind");
  });

  it("projects an explicitly unconfirmed theory label from claim-hash-bound metadata", () => {
    const answer = exactAnswer(
      [exactCitation("evidence.exact-one", "elantris", 4)],
      "plain",
      { intent: "explain", assertionKind: "theory" },
    );
    const display = projectHoidExactUnitAnswerForDisplay(answer);
    expect(display?.segments?.[0].epistemicKind).toBe("editorial-theory");
    expect(display?.segments?.[0].epistemicLabel).toBe("TEORÍA EDITORIAL · NO CONFIRMADA");
    expect(JSON.stringify(display)).not.toContain("assertionKind");
  });

  it("projects an explicitly unconfirmed theory label from claim-hash-bound metadata", () => {
    const answer = exactAnswer(
      [exactCitation("evidence.exact-one", "elantris", 4)],
      "plain",
      { intent: "explain", assertionKind: "theory" },
    );
    const display = projectHoidExactUnitAnswerForDisplay(answer);
    expect(display?.segments?.[0].epistemicKind).toBe("editorial-theory");
    expect(display?.segments?.[0].epistemicLabel).toBe("TEORÍA EDITORIAL · NO CONFIRMADA");
    expect(JSON.stringify(display)).not.toContain("assertionKind");
  });

  it("labels recommendations separately from explanatory assertions", () => {
    const answer = exactAnswer(
      [exactCitation("evidence.exact-one", "elantris", 4)],
      "plain",
      { intent: "recommend" },
    );
    const display = projectHoidExactUnitAnswerForDisplay(answer);
    expect(display?.segments?.[0].epistemicKind).toBe("reader-recommendation");
    expect(display?.segments?.[0].epistemicLabel).toBe("RECOMENDACIÓN PARA EL LECTOR");
  });

  it("marks legacy claims without assertionKind as unclassified rather than factual", () => {
    const answer = exactAnswer(
      [exactCitation("evidence.exact-one", "elantris", 4)],
      "plain",
      { intent: "explain" },
    );
    const display = projectHoidExactUnitAnswerForDisplay(answer);
    expect(display?.segments?.[0].epistemicKind).toBe("unclassified");
    expect(display?.segments?.[0].epistemicLabel).toBe("TIPO DE AFIRMACIÓN SIN CLASIFICAR");
  });

  it("rejects invalid epistemic metadata instead of displaying an arbitrary label", () => {
    const answer = exactAnswer(
      [exactCitation("evidence.exact-one", "elantris", 4)],
      "plain",
      { intent: "explain" },
    );
    const hostile = Object.freeze({
      ...answer,
      segments: Object.freeze([Object.freeze({
        ...answer.segments[0],
        assertionKind: "rumour",
      })]),
    });
    expect(projectHoidExactUnitAnswerForDisplay(hostile)).toBeNull();
  });

  it("rejects non-canonical Unicode in legacy answer projections", () => {
    expect(projectHoidAnswerForDisplay(readyPresentation({ text: "Explicación Cafe\u0301." }))).toBeNull();
    expect(projectHoidAnswerForDisplay(readyPresentation({
      segments: Object.freeze([Object.freeze({
        claimId: "claim-one",
        text: "Explicación.\u0085",
        evidenceIds: Object.freeze(["evidence-one"]),
        citations: Object.freeze([citation]),
      })]),
    }))).toBeNull();
  });

  it("rejects non-canonical Unicode in exact-unit answer projections", () => {
    const answer = exactAnswer([exactCitation("evidence.exact-one", "elantris", 4)]);
    expect(projectHoidExactUnitAnswerForDisplay(Object.freeze({ ...answer, text: "Explicación Cafe\u0301." }))).toBeNull();
    expect(projectHoidExactUnitAnswerForDisplay(Object.freeze({
      ...answer,
      segments: Object.freeze([Object.freeze({ ...answer.segments[0], text: "Explicación.\u0085" })]),
    }))).toBeNull();
  });

  it("rejects altered narrative text and evidence/source mismatches", () => {
    const answer = exactAnswer([exactCitation("evidence.exact-one", "elantris", 4)]);
    expect(projectHoidExactUnitAnswerForDisplay(Object.freeze({
      ...answer,
      text: "Texto no respaldado.",
    }))).toBeNull();
    expect(projectHoidExactUnitAnswerForDisplay(Object.freeze({
      ...answer,
      evidenceIds: Object.freeze(["evidence.other"]),
    }))).toBeNull();
  });
});

});
