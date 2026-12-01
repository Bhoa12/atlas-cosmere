import { describe, expect, it } from "vitest";
import { HOID_SOURCE_BIBLIOGRAPHY } from "./bibliography";
import { resolveHoidChapterIdentityInManifest } from "./chapterIdentity";
import { getHoidReadingManifest } from "./readingManifest";
import {
  createHoidInvestigationSession,
  HOID_INVESTIGATION_SESSION_LIMIT,
  isHoidInvestigationHistoryEntry,
} from "./investigationSession";

const FINGERPRINT_A = "a".repeat(64);
const FINGERPRINT_B = "b".repeat(64);
const SINGLE_SCOPE = Object.freeze({
  mode: "single-work" as const,
  bookIds: Object.freeze(["tfe"]),
});
const CROSS_SCOPE = Object.freeze({
  mode: "cross-work" as const,
  bookIds: Object.freeze(["tfe", "twok"]),
});

function citationFor(chapterNumber = 1, bookId = "tfe") {
  const manifestResult = getHoidReadingManifest(bookId);
  if (manifestResult.status !== "ready") throw new Error("Citation manifest unavailable");
  const unit = manifestResult.manifest.units.find(item =>
    item.chapterNumber === chapterNumber && typeof item.locatorId === "string"
  );
  if (!unit?.locatorId) throw new Error("Citation chapter locator unavailable");
  const identity = resolveHoidChapterIdentityInManifest(manifestResult.manifest, {
    chapterNumber,
    unitId: unit.id,
    locatorId: unit.locatorId,
  });
  const work = HOID_SOURCE_BIBLIOGRAPHY.find(item => item.id === bookId);
  if (identity.status !== "resolved" || !work) throw new Error("Citation identity unavailable");
  return Object.freeze({
    sourceBookId: bookId,
    title: work.title,
    chapter: chapterNumber,
    chapterOrdinal: identity.identity.ordinal,
    chapterLabelAmbiguous: manifestResult.manifest.ambiguousChapterNumbers.includes(chapterNumber),
  });
}

const ANSWER_CITATIONS = Object.freeze([citationFor(1)]);

function context(overrides: Record<string, unknown> = {}) {
  return {
    subjectLabel: "Personaje Alfa",
    topic: "knowledge",
    progressRevision: 7,
    progressFingerprint: FINGERPRINT_A,
    bookScope: SINGLE_SCOPE,
    ...overrides,
  };
}

function completedContext(overrides: Record<string, unknown> = {}) {
  return { ...context(overrides), answerCitations: ANSWER_CITATIONS };
}

function suggestions() {
  return Object.freeze([
    Object.freeze({
      dimension: "knowledge" as const,
      question: "¿Qué conocimientos están documentados?",
      citations: ANSWER_CITATIONS,
    }),
    Object.freeze({
      dimension: "relationship" as const,
      question: "¿Qué relaciones están documentadas?",
      citations: ANSWER_CITATIONS,
    }),
    Object.freeze({
      dimension: "capability" as const,
      question: "¿Qué capacidades están documentadas?",
      citations: ANSWER_CITATIONS,
    }),
  ]);
}

describe("Hoid session-scoped investigation history", () => {
  it("records only a completed topic for the exact progress and book scope", () => {
    const session = createHoidInvestigationSession();
    const ticket = session.begin();

    expect(session.recordCompleted(ticket, completedContext())).toBe(true);
    expect(session.hasCompleted(context())).toBe(true);
    expect(session.hasCompleted(context({ topic: "relationship" }))).toBe(false);
    expect(session.hasCompleted(context({ progressRevision: 8 }))).toBe(false);
    expect(session.hasCompleted(context({ progressFingerprint: FINGERPRINT_B }))).toBe(false);
    expect(session.hasCompleted(context({ bookScope: CROSS_SCOPE }))).toBe(false);
  });

  it("refuses to remember a completed investigation without canonical answer citations", () => {
    const session = createHoidInvestigationSession();
    const ticket = session.begin();
    expect(session.recordCompleted(ticket, context())).toBe(false);
    expect(session.recordCompleted(ticket, { ...completedContext(), answerCitations: [] })).toBe(false);
    expect(session.recordCompleted(ticket, {
      ...completedContext(),
      answerCitations: [{ ...citationFor(1), title: "Título no canónico" }],
    })).toBe(false);
    expect(session.getHistory()).toEqual([]);
  });

  it("binds metadata memory to a digest of its canonical citation set", () => {
    const first = createHoidInvestigationSession();
    const firstTicket = first.begin();
    expect(first.recordCompleted(firstTicket, completedContext())).toBe(true);
    const second = createHoidInvestigationSession();
    const secondTicket = second.begin();
    expect(second.recordCompleted(secondTicket, {
      ...completedContext(),
      answerCitations: [citationFor(2)],
    })).toBe(true);
    expect(first.getHistory()[0].citationFingerprint).not.toBe(second.getHistory()[0].citationFingerprint);
    expect(first.getHistory()[0].citationCount).toBe(1);
    expect(JSON.stringify(first.getHistory()[0])).not.toContain(JSON.stringify(ANSWER_CITATIONS[0]));
  });

  it("suppresses only the completed dimension and keeps other safe suggestions", () => {
    const session = createHoidInvestigationSession();
    const ticket = session.begin();
    expect(session.recordCompleted(ticket, completedContext())).toBe(true);

    const visible = session.filterSuggestions(ticket, {
      subjectLabel: "PERSONAJE ÁLFA",
      progressRevision: 7,
      progressFingerprint: FINGERPRINT_A,
      bookScope: SINGLE_SCOPE,
      answerCitations: ANSWER_CITATIONS,
      suggestions: suggestions(),
    });

    expect(visible.map(item => "dimension" in item ? item.dimension : item.topic)).toEqual(["relationship", "capability"]);
  });

  it("does not suppress suggestions after the progress or selected book scope changes", () => {
    const session = createHoidInvestigationSession();
    const ticket = session.begin();
    expect(session.recordCompleted(ticket, completedContext())).toBe(true);

    const forNewProgress = session.filterSuggestions(ticket, {
      subjectLabel: "Personaje Alfa",
      progressRevision: 8,
      progressFingerprint: FINGERPRINT_B,
      bookScope: SINGLE_SCOPE,
      answerCitations: ANSWER_CITATIONS,
      suggestions: suggestions(),
    });
    const forCrossWorkScope = session.filterSuggestions(ticket, {
      subjectLabel: "Personaje Alfa",
      progressRevision: 7,
      progressFingerprint: FINGERPRINT_A,
      bookScope: CROSS_SCOPE,
      answerCitations: ANSWER_CITATIONS,
      suggestions: suggestions(),
    });

    expect(forNewProgress).toHaveLength(3);
    expect(forCrossWorkScope).toHaveLength(3);
  });

  it("does not treat a broad dossier overview as completion of individual dimensions", () => {
    const session = createHoidInvestigationSession();
    const ticket = session.begin();
    const dossierContext = completedContext({
      subjectLabel: "Entidad Alfa",
      domain: "entity-dossier",
      topic: "overview",
    });
    expect(session.recordCompleted(ticket, dossierContext)).toBe(true);

    const visible = session.filterSuggestions(ticket, {
      subjectLabel: "Entidad Alfa",
      domain: "entity-dossier",
      progressRevision: 7,
      progressFingerprint: FINGERPRINT_A,
      bookScope: SINGLE_SCOPE,
      answerCitations: ANSWER_CITATIONS,
      suggestions: [
        {
          topic: "knowledge",
          question: "¿Qué conocimientos están documentados?",
          citations: ANSWER_CITATIONS,
        },
        {
          topic: "capability",
          question: "¿Qué capacidades están documentadas?",
          citations: ANSWER_CITATIONS,
        },
      ],
    });

    expect(visible).toHaveLength(2);
  });

  it("does not treat the timeline root as completion of event or evidence dimensions", () => {
    const session = createHoidInvestigationSession();
    const ticket = session.begin();
    const timelineContext = completedContext({
      subjectLabel: "Entidad Alfa",
      domain: "entity-timeline",
      topic: "timeline",
    });
    expect(session.recordCompleted(ticket, timelineContext)).toBe(true);

    const visible = session.filterSuggestions(ticket, {
      subjectLabel: "Entidad Alfa",
      domain: "entity-timeline",
      progressRevision: 7,
      progressFingerprint: FINGERPRINT_A,
      bookScope: SINGLE_SCOPE,
      answerCitations: ANSWER_CITATIONS,
      suggestions: [
        {
          topic: "event",
          question: "¿Qué acontecimientos están documentados?",
          citations: ANSWER_CITATIONS,
        },
        {
          topic: "sequence",
          question: "¿Qué orden documental está respaldado?",
          citations: ANSWER_CITATIONS,
        },
        {
          topic: "evidence",
          question: "¿Qué evidencias respaldan la secuencia?",
          citations: ANSWER_CITATIONS,
        },
      ],
    });

    expect(visible).toHaveLength(3);
  });

  it("normalizes the canonical label without retaining the label or question text", () => {
    const session = createHoidInvestigationSession();
    const ticket = session.begin();
    expect(session.recordCompleted(ticket, completedContext())).toBe(true);

    const history = session.getHistory();
    expect(history).toHaveLength(1);
    expect(JSON.stringify(history)).not.toContain("Personaje Alfa");
    expect(JSON.stringify(history)).not.toContain("conocimientos");
    expect(history[0].subjectFingerprint).toMatch(/^[a-f0-9]{64}$/u);
  });

  it("stores only the declared metadata fields and never leaks raw book scope IDs", () => {
    const session = createHoidInvestigationSession();
    const ticket = session.begin();
    expect(session.recordCompleted(ticket, completedContext())).toBe(true);

    const [entry] = session.getHistory();
    expect(Object.keys(entry).sort()).toEqual([
      "subjectFingerprint",
      "domain",
      "topic",
      "progressRevision",
      "progressFingerprint",
      "scopeFingerprint",
      "citationFingerprint",
      "citationCount",
      "sequence",
    ].sort());
    expect(entry).not.toHaveProperty("bookScope");
    expect(entry.citationFingerprint).toMatch(/^[a-f0-9]{64}$/u);
    expect(entry.citationCount).toBe(1);
    expect(isHoidInvestigationHistoryEntry(entry)).toBe(true);
    expect(isHoidInvestigationHistoryEntry(JSON.parse(JSON.stringify(entry)))).toBe(false);
    expect(JSON.stringify(entry)).not.toContain("tfe");
    expect(JSON.stringify(entry)).not.toContain("twok");
  });

  it("deduplicates repeated completions without growing the history", () => {
    const session = createHoidInvestigationSession();
    const ticket = session.begin();
    expect(session.recordCompleted(ticket, completedContext())).toBe(true);
    expect(session.recordCompleted(ticket, completedContext())).toBe(true);
    expect(session.getHistory()).toHaveLength(1);
    expect(session.getHistory()[0].sequence).toBe(1);
  });

  it("rejects a superseded request ticket while retaining prior completed history", () => {
    const session = createHoidInvestigationSession();
    const oldTicket = session.begin();
    expect(session.recordCompleted(oldTicket, completedContext())).toBe(true);

    const currentTicket = session.begin();
    expect(session.isCurrent(oldTicket)).toBe(false);
    expect(session.recordCompleted(oldTicket, completedContext({ topic: "relationship" }))).toBe(false);
    expect(session.recordCompleted(currentTicket, completedContext({ topic: "relationship" }))).toBe(true);
    expect(session.getHistory()).toHaveLength(2);
  });

  it("reset clears the history and invalidates outstanding tickets", () => {
    const session = createHoidInvestigationSession();
    const ticket = session.begin();
    expect(session.recordCompleted(ticket, completedContext())).toBe(true);

    session.reset();

    expect(session.isCurrent(ticket)).toBe(false);
    expect(session.getHistory()).toEqual([]);
    expect(session.recordCompleted(ticket, completedContext({ topic: "relationship" }))).toBe(false);
  });

  it("rejects malformed identities, unknown topics and non-canonical records", () => {
    const session = createHoidInvestigationSession();
    const ticket = session.begin();

    expect(session.recordCompleted(ticket, completedContext({ topic: "future-dimension" }))).toBe(false);
    expect(session.recordCompleted(ticket, completedContext({ progressFingerprint: "not-a-sha" }))).toBe(false);
    expect(session.recordCompleted(ticket, completedContext({ subjectLabel: " " }))).toBe(false);
    expect(session.recordCompleted(ticket, { ...completedContext(), extra: true })).toBe(false);
    expect(session.getHistory()).toHaveLength(0);
  });

  it("fails closed for malformed suggestions and stale tickets", () => {
    const session = createHoidInvestigationSession();
    const ticket = session.begin();
    const malformed = [{ dimension: "knowledge", question: "Pregunta", citations: [] }];

    expect(session.filterSuggestions(ticket, {
      subjectLabel: "Personaje Alfa",
      progressRevision: 7,
      progressFingerprint: FINGERPRINT_A,
      bookScope: SINGLE_SCOPE,
      answerCitations: ANSWER_CITATIONS,
      suggestions: malformed,
    })).toEqual([]);

    const newer = session.begin();
    expect(session.filterSuggestions(ticket, {
      subjectLabel: "Personaje Alfa",
      progressRevision: 7,
      progressFingerprint: FINGERPRINT_A,
      bookScope: SINGLE_SCOPE,
      answerCitations: ANSWER_CITATIONS,
      suggestions: suggestions(),
    })).toEqual([]);
    expect(session.isCurrent(newer)).toBe(true);
  });

  it("keeps a bounded history and evicts the oldest metadata entry", () => {
    const session = createHoidInvestigationSession();
    const ticket = session.begin();

    for (let index = 0; index < HOID_INVESTIGATION_SESSION_LIMIT + 1; index += 1) {
      expect(session.recordCompleted(ticket, completedContext({
        subjectLabel: "Personaje " + index,
      }))).toBe(true);
    }

    const history = session.getHistory();
    expect(history).toHaveLength(HOID_INVESTIGATION_SESSION_LIMIT);
    expect(history[0].sequence).toBe(2);
    expect(history[history.length - 1].sequence).toBe(HOID_INVESTIGATION_SESSION_LIMIT + 1);
  });

  it("keeps magic-system facets separate from character dimensions for the same subject", () => {
    const session = createHoidInvestigationSession();
    const ticket = session.begin();
    const magicContext = context({
      subjectLabel: "Sistema Alfa",
      domain: "magic-system",
      topic: "rule",
    });
    expect(session.recordCompleted(ticket, { ...magicContext, answerCitations: ANSWER_CITATIONS })).toBe(true);
    expect(session.hasCompleted(magicContext)).toBe(true);
    expect(session.hasCompleted(context({
      subjectLabel: "Sistema Alfa",
      domain: "magic-system",
      topic: "principle",
    }))).toBe(false);
    expect(session.hasCompleted(context({
      subjectLabel: "Sistema Alfa",
      domain: "character-evolution",
      topic: "knowledge",
    }))).toBe(false);
  });

  it("records dossier, relationship and timeline investigations in separate domains", () => {
    const session = createHoidInvestigationSession();
    const ticket = session.begin();
    const cases = [
      { subjectLabel: "Entidad Alfa", domain: "entity-dossier", topic: "overview" },
      { subjectLabel: "Entidad Alfa ↔ Entidad Beta", domain: "entity-relationship", topic: "relationship" },
      { subjectLabel: "Entidad Alfa", domain: "entity-timeline", topic: "timeline" },
    ] as const;
    for (const item of cases) {
      expect(session.recordCompleted(ticket, completedContext(item))).toBe(true);
      expect(session.hasCompleted(context(item))).toBe(true);
    }
    expect(session.getHistory().map(item => item.domain)).toEqual([
      "entity-dossier", "entity-relationship", "entity-timeline",
    ]);
    expect(session.getHistory().map(item => item.topic)).toEqual([
      "overview", "relationship", "timeline",
    ]);
  });

  it("tracks dossier, relationship and timeline follow-up topics independently", () => {
    const session = createHoidInvestigationSession();
    const ticket = session.begin();
    const cases = [
      {
        subjectLabel: "Entidad Alfa",
        domain: "entity-dossier",
        completedTopic: "capability",
        candidateTopics: ["capability", "knowledge"],
        visibleTopics: ["knowledge"],
      },
      {
        subjectLabel: "Entidad Alfa ↔ Entidad Beta",
        domain: "entity-relationship",
        completedTopic: "cause",
        candidateTopics: ["cause", "consequence"],
        visibleTopics: ["consequence"],
      },
      {
        subjectLabel: "Entidad Alfa",
        domain: "entity-timeline",
        completedTopic: "sequence",
        candidateTopics: ["sequence", "evidence"],
        visibleTopics: ["evidence"],
      },
    ] as const;

    for (const item of cases) {
      const completed = completedContext({
        subjectLabel: item.subjectLabel,
        domain: item.domain,
        topic: item.completedTopic,
      });
      expect(session.recordCompleted(ticket, completed)).toBe(true);

      const visible = session.filterSuggestions(ticket, {
        subjectLabel: item.subjectLabel,
        domain: item.domain,
        progressRevision: 7,
        progressFingerprint: FINGERPRINT_A,
        bookScope: SINGLE_SCOPE,
        answerCitations: ANSWER_CITATIONS,
        suggestions: item.candidateTopics.map(topic => ({
          topic,
          question: "¿Qué está documentado en las fuentes autorizadas?",
          citations: ANSWER_CITATIONS,
        })),
      });
      expect(visible.map(item => "topic" in item ? item.topic : item.dimension))
        .toEqual(item.visibleTopics);
    }
  });

  it("filters generic topic suggestions only within the matching domain and subject", () => {
    const session = createHoidInvestigationSession();
    const ticket = session.begin();
    const shared = {
      subjectLabel: "Sistema Alfa",
      domain: "magic-system" as const,
      progressRevision: 7,
      progressFingerprint: FINGERPRINT_A,
      bookScope: SINGLE_SCOPE,
    };
    expect(session.recordCompleted(ticket, { ...shared, topic: "rule", answerCitations: ANSWER_CITATIONS })).toBe(true);
    const visible = session.filterSuggestions(ticket, {
      ...shared,
      answerCitations: ANSWER_CITATIONS,
      suggestions: [
        { topic: "rule", question: "¿Qué reglas están documentadas?", citations: ANSWER_CITATIONS },
        { topic: "limitation", question: "¿Qué limitaciones están documentadas?", citations: ANSWER_CITATIONS },
      ],
    });
    expect(visible.map(item => "topic" in item ? item.topic : item.dimension)).toEqual(["limitation"]);
  });


  it("only exposes follow-ups whose edition-bound citations were already displayed in the same answer", () => {
    const session = createHoidInvestigationSession();
    const ticket = session.begin();
    expect(session.recordCompleted(ticket, completedContext())).toBe(true);
    const allowed = citationFor(1);
    const notInAnswer = citationFor(2);
    const outsideScope = citationFor(1, "twok");
    const forgedOrdinal = Object.freeze({ ...allowed, chapterOrdinal: allowed.chapterOrdinal + 1 });

    const visible = session.filterSuggestions(ticket, {
      subjectLabel: "Personaje Alfa",
      progressRevision: 7,
      progressFingerprint: FINGERPRINT_A,
      bookScope: SINGLE_SCOPE,
      answerCitations: [allowed],
      suggestions: [
        { dimension: "relationship", question: "¿Qué relaciones están documentadas?", citations: [allowed] },
        { dimension: "capability", question: "¿Qué capacidades están documentadas?", citations: [notInAnswer] },
        { dimension: "motivation", question: "¿Qué motivaciones están documentadas?", citations: [outsideScope] },
        { dimension: "affiliation", question: "¿Qué afiliaciones están documentadas?", citations: [forgedOrdinal] },
      ],
    });

    expect(visible.map(item => "dimension" in item ? item.dimension : item.topic)).toEqual(["relationship"]);
  });

  it("fails closed when the answer citation projection is missing or malformed", () => {
    const session = createHoidInvestigationSession();
    const ticket = session.begin();
    const candidate = {
      dimension: "relationship",
      question: "¿Qué relaciones están documentadas?",
      citations: ANSWER_CITATIONS,
    };
    expect(session.filterSuggestions(ticket, {
      subjectLabel: "Personaje Alfa",
      progressRevision: 7,
      progressFingerprint: FINGERPRINT_A,
      bookScope: SINGLE_SCOPE,
      suggestions: [candidate],
    })).toEqual([]);
    expect(session.filterSuggestions(ticket, {
      subjectLabel: "Personaje Alfa",
      progressRevision: 7,
      progressFingerprint: FINGERPRINT_A,
      bookScope: SINGLE_SCOPE,
      answerCitations: [{ ...citationFor(1), title: "Título no canónico" }],
      suggestions: [candidate],
    })).toEqual([]);
  });

  it("rejects domains paired with topics outside their own taxonomy", () => {
    const session = createHoidInvestigationSession();
    const ticket = session.begin();
    expect(session.recordCompleted(ticket, completedContext({ domain: "magic-system", topic: "relationship" }))).toBe(false);
    expect(session.recordCompleted(ticket, completedContext({ domain: "entity-timeline", topic: "knowledge" }))).toBe(false);
    expect(session.recordCompleted(ticket, completedContext({ domain: "unknown-domain", topic: "overview" }))).toBe(false);
  });


  it("filters magic-system follow-ups by the exact completed facet", () => {
    const session = createHoidInvestigationSession();
    const ticket = session.begin();
    const completed = completedContext({ subjectLabel: "Sistema Alfa", domain: "magic-system", topic: "rule" });
    expect(session.recordCompleted(ticket, completed)).toBe(true);

    const visible = session.filterSuggestions(ticket, {
      subjectLabel: "Sistema Alfa",
      domain: "magic-system",
      progressRevision: 7,
      progressFingerprint: FINGERPRINT_A,
      bookScope: SINGLE_SCOPE,
      answerCitations: ANSWER_CITATIONS,
      suggestions: [
        {
          topic: "rule",
          question: "¿Qué reglas están documentadas para Sistema Alfa?",
          citations: ANSWER_CITATIONS,
        },
        {
          topic: "limitation",
          question: "¿Qué limitaciones están documentadas para Sistema Alfa?",
          citations: ANSWER_CITATIONS,
        },
      ],
    });

    expect(visible.map(item => "topic" in item ? item.topic : null)).toEqual(["limitation"]);
  });


  it("aborts the previous investigation ticket when a newer turn begins", () => {
    const session = createHoidInvestigationSession();
    const first = session.begin();
    const second = session.begin();

    expect(first.signal.aborted).toBe(true);
    expect(second.signal.aborted).toBe(false);
    expect(session.isCurrent(first)).toBe(false);
    expect(session.isCurrent(second)).toBe(true);
  });

  it("cancels the active ticket without erasing completed investigation metadata", () => {
    const session = createHoidInvestigationSession();
    const ticket = session.begin();
    expect(session.recordCompleted(ticket, completedContext())).toBe(true);

    expect(session.cancelCurrent()).toBe(true);

    expect(ticket.signal.aborted).toBe(true);
    expect(session.isCurrent(ticket)).toBe(false);
    expect(session.cancelCurrent()).toBe(false);
    expect(session.hasCompleted(context())).toBe(true);
    expect(session.filterSuggestions(ticket, {
      subjectLabel: "Personaje Alfa",
      progressRevision: 7,
      progressFingerprint: FINGERPRINT_A,
      bookScope: SINGLE_SCOPE,
      answerCitations: ANSWER_CITATIONS,
      suggestions: suggestions(),
    })).toEqual([]);
  });

  it("reset aborts the active ticket and clears its screen-local history", () => {
    const session = createHoidInvestigationSession();
    const ticket = session.begin();
    expect(session.recordCompleted(ticket, completedContext())).toBe(true);

    session.reset();

    expect(ticket.signal.aborted).toBe(true);
    expect(session.isCurrent(ticket)).toBe(false);
    expect(session.getHistory()).toEqual([]);
    expect(session.cancelCurrent()).toBe(false);
  });

  it("rejects forged investigation tickets without evaluating accessors", () => {
    const session = createHoidInvestigationSession();
    const ticket = session.begin();
    let getterCalls = 0;
    const forged = Object.defineProperty({}, "signal", {
      get: () => {
        getterCalls += 1;
        throw new Error("must not inspect a forged ticket");
      },
    });

    expect(session.isCurrent(forged)).toBe(false);
    expect(session.isCurrent(ticket)).toBe(true);
    expect(getterCalls).toBe(0);
  });
});
