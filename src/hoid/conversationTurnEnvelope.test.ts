import { describe, expect, it } from "vitest";
import { HOID_SOURCE_BIBLIOGRAPHY } from "./bibliography";
import { getHoidReadingManifest, createHoidReadingCursor } from "./readingManifest";
import {
  createHoidNarrativeAnswerEnvelope,
  type HoidNarrativeDomain,
} from "./narrativeAnswerEnvelope";
import { fingerprintHoidCursorProgressSnapshot } from "./knowledgeGraph";
import {
  createProductionHoidInvestigationContextConversationAdapter,
} from "./investigationContextConversation";
import {
  createHoidConversationTurnEnvelope,
  isHoidConversationTurnEnvelope,
  resolveHoidConversationFollowUpDraft,
} from "./conversationTurnEnvelope";

const NOW = "2026-11-28T13:00:00.000Z";
const readySources = HOID_SOURCE_BIBLIOGRAPHY.filter(work => {
  const result = getHoidReadingManifest(work.id);
  return result.status === "ready" && result.manifest.units.length > 0;
});
if (readySources.length < 2) throw new Error("Turn-envelope tests require two indexed works");
const source = readySources[0]!;
const otherSource = readySources[1]!;
const manifestResult = getHoidReadingManifest(source.id);
if (manifestResult.status !== "ready") throw new Error("Source manifest unavailable");
const unit = manifestResult.manifest.units[0];
if (!unit) throw new Error("Source chapter unit unavailable");
const matchingUnits = manifestResult.manifest.units.filter(item => item.chapterNumber === unit.chapterNumber);
const citation = Object.freeze({
  sourceBookId: source.id,
  title: source.title,
  chapter: unit.chapterNumber,
  chapterOrdinal: unit.ordinal,
  chapterLabelAmbiguous: matchingUnits.length > 1 ||
    manifestResult.manifest.ambiguousChapterNumbers.includes(unit.chapterNumber),
});
const bookScope = Object.freeze({
  mode: "single-work" as const,
  bookIds: Object.freeze([source.id]),
});

function snapshot(bookId: string, revision: number) {
  const cursor = createHoidReadingCursor(bookId, 1);
  if (cursor.status !== "ready") throw new Error("Synthetic cursor unavailable");
  return Object.freeze({
    schemaVersion: 2,
    revision,
    positions: Object.freeze([
      Object.freeze({ bookId, cursor: cursor.cursor }),
    ]),
    updatedAt: NOW,
  });
}

const progressIdentity = fingerprintHoidCursorProgressSnapshot(snapshot(source.id, 12));
if (progressIdentity.status !== "ready") throw new Error("Synthetic progress identity unavailable");
const progressScope = Object.freeze({
  revision: progressIdentity.revision,
  fingerprint: progressIdentity.sha256,
});

function answer(domain: HoidNarrativeDomain = "character-evolution") {
  const result = createHoidNarrativeAnswerEnvelope({
    domain,
    progressScope,
    bookScope,
    displayText: "Explicación sintética para pruebas.",
    citations: [citation],
    segments: [{
      claimId: "synthetic-claim",
      text: "Afirmación sintética para pruebas.",
      citations: [citation],
      epistemicKind: "evidence-backed-assertion",
    }],
    layout: "plain",
  });
  if (!result) throw new Error("Synthetic answer envelope unavailable");
  return result;
}

function contextAt(bookId: string, revision: number, scope: Readonly<{
  mode: "single-work";
  bookIds: readonly string[];
}>) {
  const progress = snapshot(bookId, revision);
  const adapter = createProductionHoidInvestigationContextConversationAdapter(() => progress);
  if (!adapter) throw new Error("Production context adapter unavailable");
  const result = adapter.present({ progress, history: [], bookScope: scope });
  if (result.status !== "ready") throw new Error("Synthetic context presentation unavailable");
  return result;
}

describe("Hoid atomic conversation turn envelope", () => {
  it("composes one branded answer with same-scope follow-ups and trusted context", () => {
    const context = contextAt(source.id, 12, bookScope);
    const envelope = createHoidConversationTurnEnvelope({
      answer: answer(),
      followUpQuestions: [{
        dimension: "knowledge",
        question: "¿Qué conocimiento adicional está documentado hasta este capítulo?",
        citations: [citation],
      }],
      investigationContext: context,
    });
    expect(envelope).not.toBeNull();
    expect(isHoidConversationTurnEnvelope(envelope)).toBe(true);
    expect(envelope?.progressScope).toEqual(progressScope);
    expect(envelope?.followUpQuestions).toHaveLength(1);
    expect(envelope?.investigationContext?.links).toEqual([]);
    expect(Object.isFrozen(envelope)).toBe(true);
    expect(Object.isFrozen(envelope?.followUpQuestions)).toBe(true);
  });

  it("accepts only follow-up dimensions belonging to the answer domain", () => {
    expect(createHoidConversationTurnEnvelope({
      answer: answer("magic-system"),
      followUpQuestions: [{
        dimension: "rule",
        question: "¿Qué reglas están documentadas para este sistema?",
        citations: [citation],
      }],
    })).not.toBeNull();
    expect(createHoidConversationTurnEnvelope({
      answer: answer("magic-system"),
      followUpQuestions: [{
        dimension: "knowledge",
        question: "Pregunta de personaje en una respuesta de magia.",
        citations: [citation],
      }],
    })).toBeNull();
    expect(createHoidConversationTurnEnvelope({
      answer: answer(),
      followUpQuestions: [{
        dimension: "rule",
        question: "Pregunta de magia en una respuesta de personaje.",
        citations: [citation],
      }],
    })).toBeNull();
  });

  it("accepts dossier, relationship and timeline follow-up dimensions only in their own domains", () => {
    const validCases = [
      { domain: "entity-dossier", dimension: "capability" },
      { domain: "entity-relationship", dimension: "consequence" },
      { domain: "entity-timeline", dimension: "sequence" },
    ] as const;

    for (const item of validCases) {
      expect(createHoidConversationTurnEnvelope({
        answer: answer(item.domain),
        followUpQuestions: [{
          dimension: item.dimension,
          question: "Pregunta sintética de seguimiento.",
          citations: [citation],
        }],
      })).not.toBeNull();
    }

    const invalidCases = [
      { domain: "entity-dossier", dimension: "rule" },
      { domain: "entity-relationship", dimension: "capability" },
      { domain: "entity-timeline", dimension: "knowledge" },
      { domain: "entity-timeline", dimension: "timeline" },
    ] as const;

    for (const item of invalidCases) {
      expect(createHoidConversationTurnEnvelope({
        answer: answer(item.domain),
        followUpQuestions: [{
          dimension: item.dimension,
          question: "Pregunta sintética fuera del dominio.",
          citations: [citation],
        }],
      })).toBeNull();
    }
  });

  it("resolves an editable draft only from the exact suggestion in a branded turn", () => {
    const envelope = createHoidConversationTurnEnvelope({
      answer: answer("magic-system"),
      followUpQuestions: [{
        dimension: "rule",
        question: "Reglas de Sistema Alfa",
        citations: [citation],
      }],
    });
    expect(envelope).not.toBeNull();
    if (!envelope) return;
    const suggestion = envelope.followUpQuestions?.[0];
    expect(suggestion).toBeDefined();
    expect(resolveHoidConversationFollowUpDraft(envelope, suggestion, true)).toBe("Reglas de Sistema Alfa");
    expect(resolveHoidConversationFollowUpDraft(envelope, { ...suggestion }, true)).toBeNull();
    expect(resolveHoidConversationFollowUpDraft(envelope, suggestion, false)).toBeNull();
    expect(resolveHoidConversationFollowUpDraft(JSON.parse(JSON.stringify(envelope)), suggestion, true)).toBeNull();
  });

  it("rejects a structurally forged or JSON-restored answer brand", () => {
    const forged = JSON.parse(JSON.stringify(answer()));
    expect(createHoidConversationTurnEnvelope({ answer: forged })).toBeNull();
  });

  it("rejects a context presentation from another progress revision", () => {
    const context = contextAt(source.id, 13, bookScope);
    expect(createHoidConversationTurnEnvelope({
      answer: answer(),
      investigationContext: context,
    })).toBeNull();
  });

  it("rejects a context presentation from another selected-work scope", () => {
    const otherScope = Object.freeze({
      mode: "single-work" as const,
      bookIds: Object.freeze([otherSource.id]),
    });
    const context = contextAt(otherSource.id, 12, otherScope);
    expect(createHoidConversationTurnEnvelope({
      answer: answer(),
      investigationContext: context,
    })).toBeNull();
  });

  it("rejects follow-up citations not present in the answer's citation set", () => {
    const otherManifest = getHoidReadingManifest(otherSource.id);
    if (otherManifest.status !== "ready") throw new Error("Second manifest unavailable");
    const otherUnit = otherManifest.manifest.units[0];
    if (!otherUnit) throw new Error("Second chapter unit unavailable");
    const otherCitation = Object.freeze({
      sourceBookId: otherSource.id,
      title: otherSource.title,
      chapter: otherUnit.chapterNumber,
      chapterOrdinal: otherUnit.ordinal,
      chapterLabelAmbiguous: otherManifest.manifest.units.filter(
        item => item.chapterNumber === otherUnit.chapterNumber,
      ).length > 1 || otherManifest.manifest.ambiguousChapterNumbers.includes(otherUnit.chapterNumber),
    });
    expect(createHoidConversationTurnEnvelope({
      answer: answer(),
      followUpQuestions: [{
        dimension: "knowledge",
        question: "Pregunta sintética fuera de las citas.",
        citations: [otherCitation],
      }],
    })).toBeNull();
  });


  it("rejects non-string follow-up dimensions at the untrusted envelope boundary", () => {
    for (const dimension of [null, 1, true, {}, []] as const) {
      expect(createHoidConversationTurnEnvelope({
        answer: answer(),
        followUpQuestions: [{
          dimension,
          question: "Pregunta sintética con dimensión malformada.",
          citations: [citation],
        }],
      })).toBeNull();
    }
  });

  it("rejects duplicate dimensions, malformed questions and unknown fields", () => {
    const suggestion = {
      dimension: "knowledge",
      question: "Pregunta sintética.",
      citations: [citation],
    };
    expect(createHoidConversationTurnEnvelope({
      answer: answer(),
      followUpQuestions: [suggestion, suggestion],
    })).toBeNull();
    expect(createHoidConversationTurnEnvelope({
      answer: answer(),
      followUpQuestions: [{ ...suggestion, question: "  sin normalizar" }],
    })).toBeNull();
    expect(createHoidConversationTurnEnvelope({
      answer: answer(),
      provider: "untrusted",
    })).toBeNull();
  });

  it("rejects a context presentation supplied as a plain object", () => {
    const context = contextAt(source.id, 12, bookScope);
    const forged = JSON.parse(JSON.stringify(context));
    expect(createHoidConversationTurnEnvelope({
      answer: answer(),
      investigationContext: forged,
    })).toBeNull();
  });
});
