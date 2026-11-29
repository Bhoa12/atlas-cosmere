import { describe, expect, it } from "vitest";
import {
  HOID_SOURCE_BIBLIOGRAPHY,
} from "./bibliography";
import { getHoidReadingManifest } from "./readingManifest";
import {
  createHoidNarrativeAbstentionEnvelope,
  createHoidNarrativeAnswerEnvelope,
  isHoidNarrativeAnswerEnvelope,
  resolveHoidNarrativeDomain,
} from "./narrativeAnswerEnvelope";

const readySources = HOID_SOURCE_BIBLIOGRAPHY.filter(work => {
  const result = getHoidReadingManifest(work.id);
  return result.status === "ready" && result.manifest.units.length >= 2;
});
if (readySources.length < 2) {
  throw new Error("Narrative envelope tests require two verified chapter manifests");
}
const availableSource = readySources[0] as (typeof HOID_SOURCE_BIBLIOGRAPHY)[number];
const secondSource = readySources[1] as (typeof HOID_SOURCE_BIBLIOGRAPHY)[number];

function requireManifest(bookId: string) {
  const result = getHoidReadingManifest(bookId);
  if (result.status !== "ready") {
    throw new Error("Narrative envelope fixture manifest is unavailable");
  }
  return result.manifest;
}

const availableManifest = requireManifest(availableSource.id);
const secondManifest = requireManifest(secondSource.id);
const firstUnit = availableManifest.units[0];
if (!firstUnit) {
  throw new Error("Narrative envelope tests require an indexed chapter unit");
}
const secondUnit = availableManifest.units.find(
  unit => unit.ordinal !== firstUnit.ordinal,
);
const secondSourceUnit = secondManifest.units[0];
if (!secondUnit || !secondSourceUnit) {
  throw new Error("Narrative envelope tests require two indexed chapter units per work");
}

function citationFor(
  source: (typeof HOID_SOURCE_BIBLIOGRAPHY)[number],
  manifest: ReturnType<typeof requireManifest>,
  unit: Readonly<{ ordinal: number; chapterNumber: number }>,
) {
  const matching = manifest.units.filter(
    candidate => candidate.chapterNumber === unit.chapterNumber,
  );
  return Object.freeze({
    sourceBookId: source.id,
    title: source.title,
    chapter: unit.chapterNumber,
    chapterOrdinal: unit.ordinal,
    chapterLabelAmbiguous: matching.length > 1 ||
      manifest.ambiguousChapterNumbers.includes(unit.chapterNumber),
  });
}

const firstCitation = citationFor(availableSource, availableManifest, firstUnit);
const secondCitation = citationFor(availableSource, availableManifest, secondUnit);
const secondSourceCitation = citationFor(secondSource, secondManifest, secondSourceUnit);
const progressScope = Object.freeze({
  revision: 12,
  fingerprint: "a".repeat(64),
});
const bookScope = Object.freeze({
  mode: "single-work" as const,
  bookIds: Object.freeze([availableSource.id]),
});

function validInput() {
  return {
    domain: "conversation",
    progressScope,
    bookScope,
    displayText: "Respuesta sintética de prueba.",
    citations: [firstCitation],
    segments: [{
      claimId: "synthetic-claim-1",
      text: "Afirmación sintética de prueba.",
      citations: [firstCitation],
    }],
    layout: "plain",
  };
}

describe("Hoid narrative answer envelope", () => {
  it("maps only known typed routes to stable domains", () => {
    expect(resolveHoidNarrativeDomain("conversation")).toBe("conversation");
    expect(resolveHoidNarrativeDomain("dossier")).toBe("entity-dossier");
    expect(resolveHoidNarrativeDomain("relationship")).toBe("entity-relationship");
    expect(resolveHoidNarrativeDomain("timeline")).toBe("entity-timeline");
    expect(resolveHoidNarrativeDomain("character-evolution")).toBe("character-evolution");
    expect(resolveHoidNarrativeDomain("magic-system")).toBe("magic-system");
    expect(resolveHoidNarrativeDomain("provider-fallback")).toBeNull();
  });

  it("creates an immutable answer bound to progress, scope and chapter provenance", () => {
    const envelope = createHoidNarrativeAnswerEnvelope(validInput());
    expect(envelope).not.toBeNull();
    expect(envelope?.status).toBe("ready");
    expect(isHoidNarrativeAnswerEnvelope(envelope)).toBe(true);
    expect(isHoidNarrativeAnswerEnvelope(JSON.parse(JSON.stringify(envelope)))).toBe(false);
    expect(envelope?.progressScope).toEqual(progressScope);
    expect(envelope?.bookScope).toEqual(bookScope);
    expect(envelope?.citations[0]).toEqual(firstCitation);
    expect(envelope?.epistemicSummary.segmentCount).toBe(1);
    expect(envelope?.epistemicSummary.byKind.unclassified).toBe(1);
    expect(Object.isFrozen(envelope)).toBe(true);
    expect(Object.isFrozen(envelope?.citations)).toBe(true);
    expect(Object.isFrozen(envelope?.segments)).toBe(true);
  });

  it("derives epistemic labels from approved classification metadata", () => {
    const input = validInput();
    const envelope = createHoidNarrativeAnswerEnvelope({
      ...input,
      segments: [{
        ...input.segments[0],
        epistemicKind: "evidence-backed-assertion",
      }],
    });
    expect(envelope?.status).toBe("ready");
    if (envelope?.status !== "ready") return;
    expect(envelope.segments?.[0].epistemicKind).toBe("evidence-backed-assertion");
    expect(envelope.segments?.[0].epistemicLabel).toBe("AFIRMACIÓN EDITORIAL CON EVIDENCIAS");
    expect(envelope.epistemicSummary.byKind["evidence-backed-assertion"]).toBe(1);
  });

  it("counts and preserves the explicit unconfirmed-theory classification", () => {
    const input = validInput();
    const envelope = createHoidNarrativeAnswerEnvelope({
      ...input,
      segments: [{
        ...input.segments[0],
        epistemicKind: "editorial-theory",
      }],
    });
    expect(envelope?.status).toBe("ready");
    if (envelope?.status !== "ready") return;
    expect(envelope.segments?.[0].epistemicKind).toBe("editorial-theory");
    expect(envelope.segments?.[0].epistemicLabel).toBe("TEORÍA EDITORIAL · NO CONFIRMADA");
    expect(envelope.epistemicSummary.byKind["editorial-theory"]).toBe(1);
  });

  it("counts and preserves the explicit unconfirmed-theory classification", () => {
    const input = validInput();
    const envelope = createHoidNarrativeAnswerEnvelope({
      ...input,
      segments: [{
        ...input.segments[0],
        epistemicKind: "editorial-theory",
      }],
    });
    expect(envelope?.status).toBe("ready");
    if (envelope?.status !== "ready") return;
    expect(envelope.segments?.[0].epistemicKind).toBe("editorial-theory");
    expect(envelope.segments?.[0].epistemicLabel).toBe("TEORÍA EDITORIAL · NO CONFIRMADA");
    expect(envelope.epistemicSummary.byKind["editorial-theory"]).toBe(1);
  });

  it("rejects provider payloads and unknown extension fields", () => {
    expect(createHoidNarrativeAnswerEnvelope({
      ...validInput(),
      provider: "untrusted",
      rawPrompt: "synthetic",
    })).toBeNull();
  });

  it("rejects malformed or stale-shaped progress identities", () => {
    expect(createHoidNarrativeAnswerEnvelope({
      ...validInput(),
      progressScope: { revision: -1, fingerprint: "a".repeat(64) },
    })).toBeNull();
    expect(createHoidNarrativeAnswerEnvelope({
      ...validInput(),
      progressScope: { revision: 12, fingerprint: "not-a-sha" },
    })).toBeNull();
  });

  it("rejects unknown works and non-canonical bibliography titles", () => {
    expect(createHoidNarrativeAnswerEnvelope({
      ...validInput(),
      citations: [{ ...firstCitation, sourceBookId: "unknown-work" }],
    })).toBeNull();
    expect(createHoidNarrativeAnswerEnvelope({
      ...validInput(),
      citations: [{ ...firstCitation, title: "Título inventado" }],
    })).toBeNull();
  });

  it("rejects a chapter ordinal that does not identify the cited chapter", () => {
    expect(createHoidNarrativeAnswerEnvelope({
      ...validInput(),
      citations: [{ ...firstCitation, chapterOrdinal: 999_999 }],
    })).toBeNull();
  });

  it("rejects citations outside the explicit book scope", () => {
    const otherKnownWork = HOID_SOURCE_BIBLIOGRAPHY.find(
      work => work.id !== availableSource.id,
    );
    expect(otherKnownWork).toBeDefined();
    expect(createHoidNarrativeAnswerEnvelope({
      ...validInput(),
      bookScope: {
        mode: "single-work",
        bookIds: [otherKnownWork?.id ?? "tfe"],
      },
    })).toBeNull();
  });

  it("rejects segment citations that are not present in the top-level citation set", () => {
    expect(createHoidNarrativeAnswerEnvelope({
      ...validInput(),
      segments: [{
        claimId: "synthetic-claim-1",
        text: "Afirmación sintética de prueba.",
        citations: [secondCitation],
      }],
    })).toBeNull();
  });

  it("rejects unused top-level citations", () => {
    expect(createHoidNarrativeAnswerEnvelope({
      ...validInput(),
      citations: [firstCitation, secondCitation],
    })).toBeNull();
  });

  it("requires segments and layout to be supplied together", () => {
    const input = validInput();
    const withoutSegments = { ...input } as Record<string, unknown>;
    delete withoutSegments.segments;
    expect(createHoidNarrativeAnswerEnvelope(withoutSegments)).toBeNull();

    const withoutLayout = { ...input } as Record<string, unknown>;
    delete withoutLayout.layout;
    expect(createHoidNarrativeAnswerEnvelope(withoutLayout)).toBeNull();
  });

  it("rejects epistemic labels that do not match their classification", () => {
    const input = validInput();
    expect(createHoidNarrativeAnswerEnvelope({
      ...input,
      segments: [{
        ...input.segments[0],
        epistemicKind: "editorial-interpretation",
        epistemicLabel: "AFIRMACIÓN EDITORIAL CON EVIDENCIAS",
      }],
    })).toBeNull();
  });

  it("accepts a cross-work matrix only when it matches the exact cited works and chapters", () => {
    const works = [
      {
        sourceBookId: availableSource.id,
        title: availableSource.title,
        chapters: [firstCitation.chapter],
      },
      {
        sourceBookId: secondSource.id,
        title: secondSource.title,
        chapters: [secondSourceCitation.chapter],
      },
    ];
    const envelope = createHoidNarrativeAnswerEnvelope({
      ...validInput(),
      bookScope: {
        mode: "cross-work",
        bookIds: [availableSource.id, secondSource.id],
      },
      citations: [firstCitation, secondSourceCitation],
      segments: [{
        claimId: "synthetic-claim-1",
        text: "Afirmación sintética transversal.",
        citations: [firstCitation, secondSourceCitation],
      }],
      crossBookEvidence: {
        workCount: 2,
        works,
        segments: [{
          claimId: "synthetic-claim-1",
          works,
        }],
      },
    });
    expect(envelope?.status).toBe("ready");
    if (envelope?.status !== "ready") return;
    expect(envelope.crossBookEvidence?.workCount).toBe(2);
    expect(envelope.crossBookEvidence?.works).toHaveLength(2);
  });

  it("rejects inconsistent cross-book matrices instead of partially rendering them", () => {
    expect(createHoidNarrativeAnswerEnvelope({
      ...validInput(),
      crossBookEvidence: {
        workCount: 2,
        works: [],
        segments: [],
      },
    })).toBeNull();
  });

  it("rejects non-NFC, C1 and invisible formatting characters in the final UI envelope", () => {
    expect(createHoidNarrativeAnswerEnvelope({ ...validInput(), displayText: "Respuesta Cafe\u0301." })).toBeNull();
    expect(createHoidNarrativeAnswerEnvelope({ ...validInput(), displayText: "Respuesta.\u0085" })).toBeNull();
    expect(createHoidNarrativeAnswerEnvelope({
      ...validInput(),
      segments: [{ ...validInput().segments[0], text: "Afirmación.\u202e" }],
    })).toBeNull();
  });

  it("rejects malformed text and empty evidence", () => {
    expect(createHoidNarrativeAnswerEnvelope({
      ...validInput(),
      displayText: "  texto sin normalizar",
    })).toBeNull();
    expect(createHoidNarrativeAnswerEnvelope({
      ...validInput(),
      citations: [],
    })).toBeNull();
  });
});

describe("Hoid narrative abstention envelope", () => {
  it("uses fixed safe copy and carries no narrative evidence", () => {
    const envelope = createHoidNarrativeAbstentionEnvelope({
      domain: "magic-system",
      progressScope,
      reason: "spoiler-locked",
    });
    expect(envelope).not.toBeNull();
    expect(envelope?.status).toBe("abstained");
    expect(envelope?.reason).toBe("spoiler-locked");
    expect(envelope?.text).toContain("No mostraré su contenido");
    expect(Object.isFrozen(envelope)).toBe(true);
  });

  it("does not accept arbitrary abstention text or unknown reason codes", () => {
    expect(createHoidNarrativeAbstentionEnvelope({
      domain: "conversation",
      progressScope,
      reason: "unavailable",
      text: "Prosa libre no autorizada",
    })).toBeNull();
    expect(createHoidNarrativeAbstentionEnvelope({
      domain: "conversation",
      progressScope,
      reason: "provider-error",
    })).toBeNull();
  });
});
