import { describe, expect, it } from "vitest";
import { HOID_SOURCE_BIBLIOGRAPHY } from "./bibliography";
import { getHoidReadingManifest } from "./readingManifest";
import { createHoidNarrativeAnswerEnvelope } from "./narrativeAnswerEnvelope";
import {
  labelHoidSegmentCitationHeading,
  projectHoidEpistemicGuideForDisplay,
} from "./epistemicSummaryPresentation";

const source = HOID_SOURCE_BIBLIOGRAPHY.find(work => {
  const result = getHoidReadingManifest(work.id);
  return result.status === "ready" && result.manifest.units.length > 0;
});
if (!source) throw new Error("Epistemic guide tests require a verified synthetic manifest");
const manifestResult = getHoidReadingManifest(source.id);
if (manifestResult.status !== "ready") throw new Error("Epistemic guide manifest unavailable");
const unit = manifestResult.manifest.units[0];
if (!unit) throw new Error("Epistemic guide chapter fixture unavailable");
const matchingUnits = manifestResult.manifest.units.filter(
  candidate => candidate.chapterNumber === unit.chapterNumber,
);
const citation = Object.freeze({
  sourceBookId: source.id,
  title: source.title,
  chapter: unit.chapterNumber,
  chapterOrdinal: unit.ordinal,
  chapterLabelAmbiguous: matchingUnits.length > 1 ||
    manifestResult.manifest.ambiguousChapterNumbers.includes(unit.chapterNumber),
});
const progressScope = Object.freeze({
  revision: 7,
  fingerprint: "b".repeat(64),
});
const bookScope = Object.freeze({
  mode: "single-work" as const,
  bookIds: Object.freeze([source.id]),
});

function makeEnvelope(kinds: readonly (string | undefined)[]) {
  const segments = kinds.map((kind, index) => ({
    claimId: "claim.guide-" + String(index + 1),
    text: "Afirmación sintética " + String(index + 1) + ".",
    citations: [citation],
    ...(kind ? { epistemicKind: kind } : {}),
  }));
  return createHoidNarrativeAnswerEnvelope({
    domain: "conversation",
    progressScope,
    bookScope,
    displayText: segments.map(segment => segment.text).join("\n\n"),
    citations: [citation],
    segments,
    layout: "plain",
  });
}

describe("Hoid epistemic guide presentation", () => {
  it("explains only the epistemic categories present in a trusted answer", () => {
    const envelope = makeEnvelope([
      "evidence-backed-assertion",
      "editorial-interpretation",
      "editorial-theory",
      "reader-recommendation",
      undefined,
    ]);
    const guide = projectHoidEpistemicGuideForDisplay(envelope);

    expect(guide).not.toBeNull();
    expect(guide?.heading).toBe("Cómo interpretar esta respuesta");
    expect(guide?.rows.map(row => [row.kind, row.count])).toEqual([
      ["evidence-backed-assertion", 1],
      ["editorial-interpretation", 1],
      ["editorial-theory", 1],
      ["reader-recommendation", 1],
      ["unclassified", 1],
    ]);
    expect(guide?.rows.find(row => row.kind === "editorial-theory")?.explanation)
      .toContain("no demuestran la conclusión");
    expect(guide?.note).toContain("No amplían tu progreso");
  });

  it("omits zero-count categories without changing the remaining order", () => {
    const envelope = makeEnvelope([
      "editorial-theory",
      "editorial-theory",
      "evidence-backed-assertion",
    ]);
    const guide = projectHoidEpistemicGuideForDisplay(envelope);

    expect(guide?.rows.map(row => [row.kind, row.count])).toEqual([
      ["evidence-backed-assertion", 1],
      ["editorial-theory", 2],
    ]);
  });

  it("does not produce a guide for an unsegmented answer", () => {
    const envelope = createHoidNarrativeAnswerEnvelope({
      domain: "conversation",
      progressScope,
      bookScope,
      displayText: "Respuesta sintética sin segmentos.",
      citations: [citation],
    });
    expect(projectHoidEpistemicGuideForDisplay(envelope)).toBeNull();
  });

  it("rejects structurally copied and JSON-restored envelopes", () => {
    const envelope = makeEnvelope(["editorial-theory"]);
    expect(envelope).not.toBeNull();
    expect(projectHoidEpistemicGuideForDisplay({ ...envelope })).toBeNull();
    expect(projectHoidEpistemicGuideForDisplay(JSON.parse(JSON.stringify(envelope))))
      .toBeNull();
  });

  it("returns deeply immutable presentation rows", () => {
    const guide = projectHoidEpistemicGuideForDisplay(
      makeEnvelope(["evidence-backed-assertion", "editorial-theory"]),
    );
    expect(Object.isFrozen(guide)).toBe(true);
    expect(Object.isFrozen(guide?.rows)).toBe(true);
    expect(Object.isFrozen(guide?.rows[0])).toBe(true);
  });

  it("does not copy answer text, claim IDs, evidence IDs or provider payloads", () => {
    const envelope = makeEnvelope(["editorial-theory"]);
    const guide = projectHoidEpistemicGuideForDisplay(envelope);
    const serialized = JSON.stringify(guide);
    expect(serialized).not.toContain("Afirmación sintética");
    expect(serialized).not.toContain("claim.guide");
    expect(serialized).not.toContain("evidenceId");
    expect(serialized).not.toContain("provider");
  });
});


describe("Hoid epistemic citation headings", () => {
  it.each([
    ["evidence-backed-assertion", "EVIDENCIAS DE ESTA AFIRMACIÓN"],
    ["editorial-interpretation", "FUENTES DE ESTA INTERPRETACIÓN"],
    ["editorial-theory", "INDICIOS Y CONTEXTO · NO CONFIRMAN LA TEORÍA"],
    ["reader-recommendation", "FUENTES DE CONTEXTO PARA LA RECOMENDACIÓN"],
    ["unclassified", "FUENTES CITADAS · CLASIFICACIÓN PENDIENTE"],
  ] as const)("uses the correct citation role for %s", (kind, expected) => {
    expect(labelHoidSegmentCitationHeading(kind)).toBe(expected);
  });

  it("fails closed to the unclassified heading for unknown or malformed values", () => {
    expect(labelHoidSegmentCitationHeading(undefined)).toBe(
      "FUENTES CITADAS · CLASIFICACIÓN PENDIENTE",
    );
    expect(labelHoidSegmentCitationHeading("evidence-backed-assertion; spoiler")).toBe(
      "FUENTES CITADAS · CLASIFICACIÓN PENDIENTE",
    );
    expect(labelHoidSegmentCitationHeading({ toString: () => "editorial-theory" })).toBe(
      "FUENTES CITADAS · CLASIFICACIÓN PENDIENTE",
    );
  });
});
