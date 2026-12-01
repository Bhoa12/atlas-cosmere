import { awaitHoidOperationWithSignal } from "./abortableOperation";
import {
  HoidAnswer,
  HoidAnswerCallOptions,
  HoidAnswerClaim,
  HoidAnswerEvidence,
  HoidAnswerRequest,
  HoidProvider,
  HoidProviderInvocationContext,
} from "./types";
import { HoidKnowledgeCatalog, HoidKnowledgeEntry } from "./catalog";
import { retrieveAuthorized } from "./retrieval";
import { validatedKnowledge } from "./catalogValidation";
import { guardQuestion, redactProviderAnswer } from "./spoilerGuard";
import { DEFAULT_MAX_PROVIDER_TEXT_LENGTH, validProviderText } from "./providerOutput";
import { filterClaimsByAuthorizedIds } from "./responseFilter";
import { authorizeReading, catalogBookIds } from "./authorizationBoundary";
import { boundAuthorizedContext } from "./contextBudget";
import { invokeWithProviderDeadline } from "./providerTimeout";
import { validHoidQuestion } from "./requestValidation";
import { validReadingPositions } from "./readingValidation";
import { evidenceCitationFor } from "./evidenceScope";
import { HOID_SOURCE_BIBLIOGRAPHY } from "./bibliography";
import {
  authorizeHoidCatalogAliasMentions,
  sameHoidAliasProgressWitness,
  type HoidAliasDisclosureDecision,
  type HoidAliasDisclosurePort,
} from "./aliasDisclosureBoundary";

type CanonicalHoidPipelineInput = Readonly<{
  question: unknown;
  reading: unknown;
}>;

/**
 * Read only the two fields Hoid accepts at this boundary.
 *
 * Deliberately do not spread, enumerate or serialize the caller's object:
 * runtime-only reader state may contain local EPUB blocks, XHTML, file URIs
 * or opaque package handles. Ignored fields must not be evaluated merely
 * because they happen to be attached to the request.
 */
function canonicalPipelineInput(value: unknown): CanonicalHoidPipelineInput | null {
  try {
    if (value === null || typeof value !== "object" || Array.isArray(value)) return null;
    const prototype = Object.getPrototypeOf(value);
    if (prototype !== Object.prototype && prototype !== null) return null;

    const question = Object.getOwnPropertyDescriptor(value, "question");
    const reading = Object.getOwnPropertyDescriptor(value, "reading");
    if (
      !question ||
      !Object.prototype.hasOwnProperty.call(question, "value") ||
      question.enumerable !== true ||
      !reading ||
      !Object.prototype.hasOwnProperty.call(reading, "value") ||
      reading.enumerable !== true
    ) return null;

    return Object.freeze({
      question: question.value,
      reading: reading.value,
    });
  } catch {
    return null;
  }
}

export type ProviderKnowledgeContextEntry = Readonly<{
  id: string;
  kind: HoidKnowledgeEntry["kind"];
  firstSafeAppearance: Readonly<{ bookId: string; chapter: number }>;
  /** Exact verified evidence location; no private EPUB locator is exposed. */
  evidenceSource: Readonly<{ bookId: string; chapter: number }>;
  summary: string;
}>;

export interface ContextualHoidProvider extends HoidProvider {
  answerWithContext(
    request: HoidAnswerRequest,
    context: readonly ProviderKnowledgeContextEntry[],
    invocation?: HoidProviderInvocationContext,
  ): Promise<string>;
}

export type EvidenceBoundClaim = { text: string; evidenceIds: readonly string[] };

export interface EvidenceBoundHoidProvider {
  answerWithEvidence(
    request: HoidAnswerRequest,
    context: readonly ProviderKnowledgeContextEntry[],
    invocation?: HoidProviderInvocationContext,
  ): Promise<readonly EvidenceBoundClaim[]>;
}

type ProviderSnapshots = Readonly<{
  request: HoidAnswerRequest;
  context: readonly ProviderKnowledgeContextEntry[];
}>;

function providerSnapshots(
  request: HoidAnswerRequest,
  context: HoidKnowledgeEntry[],
): ProviderSnapshots | null {
  const reading = request.reading.map(position => Object.freeze({ ...position }));
  const providerRequest = Object.freeze({
    question: request.question,
    reading: Object.freeze(reading),
  }) as unknown as HoidAnswerRequest;

  const providerContext: ProviderKnowledgeContextEntry[] = [];
  for (const entry of context) {
    const citation = evidenceCitationFor(entry);
    if (!citation) return null;
    providerContext.push(Object.freeze({
      id: entry.id,
      kind: entry.kind,
      summary: entry.summary ?? "",
      firstSafeAppearance: Object.freeze({ ...entry.firstSafeAppearance }),
      evidenceSource: Object.freeze({
        bookId: citation.sourceBookId,
        chapter: citation.sourceChapter,
      }),
    }));
  }

  return Object.freeze({
    request: providerRequest,
    context: Object.freeze(providerContext),
  });
}

type EvidenceBoundOutput = Readonly<{
  text: string;
  claims: readonly HoidAnswerClaim[];
}>;

/**
 * Rebuild user-facing citations locally from the authorized catalog snapshot.
 * Provider-supplied IDs are membership-checked; provider-supplied book names,
 * chapters, locators and prose are never accepted as citation metadata.
 */
function evidenceOutput(
  rawClaims: unknown,
  context: readonly ProviderKnowledgeContextEntry[],
): EvidenceBoundOutput | null {
  const allowed = new Set(context.map(item => item.id));
  const accepted = filterClaimsByAuthorizedIds(rawClaims, allowed);
  if (accepted.length === 0) return null;

  const byId = new Map(context.map(item => [item.id, item] as const));
  const answerClaims: HoidAnswerClaim[] = [];
  const parts: string[] = [];
  let totalLength = 0;

  for (const claim of accepted) {
    const evidence: HoidAnswerEvidence[] = [];
    for (const evidenceId of claim.evidenceIds) {
      const item = byId.get(evidenceId);
      if (!item) return null;
      const sourceWork = HOID_SOURCE_BIBLIOGRAPHY.find(work => work.id === item.evidenceSource.bookId);
      if (!sourceWork) return null;
      evidence.push(Object.freeze({
        evidenceId,
        kind: item.kind,
        source: Object.freeze({
          bookId: sourceWork.id,
          title: sourceWork.title,
          chapter: item.evidenceSource.chapter,
        }),
      }));
    }

    const separatorLength = parts.length === 0 ? 0 : 2;
    if (totalLength + separatorLength + claim.text.length > DEFAULT_MAX_PROVIDER_TEXT_LENGTH) return null;
    parts.push(claim.text);
    totalLength += separatorLength + claim.text.length;
    answerClaims.push(Object.freeze({
      text: claim.text,
      evidence: Object.freeze(evidence),
    }));
  }

  const text = validProviderText(parts.join("\n\n"), DEFAULT_MAX_PROVIDER_TEXT_LENGTH);
  if (text === null) return null;
  return Object.freeze({
    text,
    claims: Object.freeze(answerClaims),
  });
}

function blocked(reason: "reading-position" | "provider-output", text: string): HoidAnswer {
  return { blocked: true, reason, text };
}

function cancelledAnswer(): HoidAnswer {
  return {
    blocked: false,
    reason: "request-cancelled",
    text: "Consulta cancelada. Hoid ha descartado cualquier resultado parcial o tardío.",
  };
}

function sameAliasDecision(initial: HoidAliasDisclosureDecision, final: HoidAliasDisclosureDecision): boolean {
  return initial.status === "allowed" && final.status === "allowed" &&
    sameHoidAliasProgressWitness(initial.progressWitness, final.progressWitness);
}

export class HoidPipeline {
  private readonly knowledge: HoidKnowledgeEntry[];

  constructor(
    private readonly provider: HoidProvider | EvidenceBoundHoidProvider | null | undefined,
    knowledge: HoidKnowledgeEntry[],
    private readonly providerTimeoutMs = 15_000,
    private readonly aliasDisclosurePort?: HoidAliasDisclosurePort,
  ) {
    this.knowledge = validatedKnowledge(knowledge).map(entry => Object.freeze({
      ...entry,
      aliases: Object.freeze([...entry.aliases]),
      firstSafeAppearance: Object.freeze({ ...entry.firstSafeAppearance }),
    })) as unknown as HoidKnowledgeEntry[];
  }

  private aliasDisclosureDecision(
    text: string,
    reading: HoidAnswerRequest["reading"],
    catalog: HoidKnowledgeCatalog,
  ): Promise<HoidAliasDisclosureDecision> {
    return authorizeHoidCatalogAliasMentions(text, reading, catalog, this.aliasDisclosurePort);
  }

  async answer(request: HoidAnswerRequest, options?: HoidAnswerCallOptions): Promise<HoidAnswer> {
    const callerSignal = options?.signal;
    if (callerSignal?.aborted) return cancelledAnswer();

    const input = canonicalPipelineInput(request);
    if (!input) {
      return { blocked: true, reason: "input-invalid", text: "La solicitud contiene datos de entrada no válidos. Hoid prefiere no interpretarlos ni enviarlos a ninguna fuente externa." };
    }

    const question = validHoidQuestion(input.question);
    const readingInput = validReadingPositions(input.reading);
    if (question === null || readingInput === null) {
      return { blocked: true, reason: "input-invalid", text: "La solicitud contiene datos de entrada no válidos. Hoid prefiere no interpretarlos ni enviarlos a ninguna fuente externa." };
    }

    // Build a fresh allow-listed request. No caller-owned property other than
    // the validated question and detached reading snapshot crosses this point.
    const normalizedRequest: HoidAnswerRequest = Object.freeze({
      question,
      reading: Object.freeze(readingInput.map(position => Object.freeze({ ...position }))),
    });
    const blockedQuestion = guardQuestion(normalizedRequest);
    if (blockedQuestion) return blockedQuestion;
    const knowledge = this.knowledge;
    const catalog = new HoidKnowledgeCatalog(knowledge);
    const reading = authorizeReading(normalizedRequest.reading, catalogBookIds(knowledge));
    const authorizedRequest = { question, reading };
    if (catalog.lockedMatches(question, reading).length > 0) {
      return blocked("reading-position", "Esa pregunta incluye información que todavía no has desbloqueado. Hoid prefiere guardar ese misterio hasta que llegues a la parte correspondiente.");
    }

    let questionAliasDecision: HoidAliasDisclosureDecision;
    try {
      questionAliasDecision = await awaitHoidOperationWithSignal(
        () => this.aliasDisclosureDecision(question, reading, catalog),
        callerSignal,
      );
    } catch {
      return callerSignal?.aborted
        ? cancelledAnswer()
        : { blocked: false, reason: "provider-unavailable", text: "No se pudo verificar la divulgación de nombres. Hoid no inventará una respuesta." };
    }
    if (callerSignal?.aborted) return cancelledAnswer();
    if (questionAliasDecision.status !== "allowed") {
      return blocked("reading-position", "La pregunta contiene un nombre cuya divulgación no está autorizada para tu progreso actual.");
    }
    if (callerSignal?.aborted) return cancelledAnswer();
    if (!this.provider) {
      return { blocked: false, reason: "provider-unavailable", text: "No hay una fuente de IA configurada. Atlas no enviará esta pregunta a ningún servicio externo." };
    }

    const retrieved = retrieveAuthorized(knowledge, reading, question)
      .filter(entry => evidenceCitationFor(entry) !== null);
    const context = boundAuthorizedContext(retrieved);
    const snapshot = providerSnapshots(authorizedRequest, context);
    if (!snapshot) {
      return blocked("provider-output", "No puedo verificar la procedencia editorial del contexto. Hoid no utilizará esa información.");
    }

    try {
      const provider = this.provider as Partial<EvidenceBoundHoidProvider & ContextualHoidProvider>;
      if (typeof provider.answerWithEvidence === "function") {
        const invocation = await invokeWithProviderDeadline(
          signal => provider.answerWithEvidence!(
            snapshot.request,
            snapshot.context,
            Object.freeze({ signal }),
          ),
          this.providerTimeoutMs,
          callerSignal,
        );
        if (invocation.status === "aborted") return cancelledAnswer();
        if (invocation.status !== "completed" || !Array.isArray(invocation.value)) {
          return { blocked: false, reason: "provider-unavailable", text: "La fuente de conocimiento no está disponible a tiempo. Hoid no inventará una respuesta." };
        }
        if (callerSignal?.aborted) return cancelledAnswer();
        const output = evidenceOutput(invocation.value, snapshot.context);
        if (!output || catalog.lockedMatches(output.text, reading).length > 0) {
          return blocked("provider-output", "No puedo verificar que esa respuesta esté respaldada únicamente por conocimiento que ya hayas desbloqueado.");
        }
        const outputAliasDecision = await awaitHoidOperationWithSignal(
          () => this.aliasDisclosureDecision(output.text, reading, catalog),
          callerSignal,
        );
        if (callerSignal?.aborted) return cancelledAnswer();
        if (!sameAliasDecision(questionAliasDecision, outputAliasDecision)) {
          return blocked("provider-output", "La respuesta contiene un nombre o una autorización de progreso que no coincide con la revisión utilizada al iniciar la consulta.");
        }
        if (callerSignal?.aborted) return cancelledAnswer();
        const answer = redactProviderAnswer(output.text, authorizedRequest);
        if (answer.blocked) return answer;
        return Object.freeze({
          ...answer,
          claims: output.claims,
        });
      }

      const legacy = this.provider as HoidProvider;
      const invocation = await invokeWithProviderDeadline(
        signal => {
          const context = Object.freeze({ signal });
          return typeof provider.answerWithContext === "function"
            ? provider.answerWithContext(snapshot.request, snapshot.context, context)
            : legacy.answer(snapshot.request, context);
        },
        this.providerTimeoutMs,
        callerSignal,
      );
      if (invocation.status === "aborted") return cancelledAnswer();
      if (invocation.status !== "completed") {
        return { blocked: false, reason: "provider-unavailable", text: "La fuente de conocimiento no está disponible a tiempo. Hoid no inventará una respuesta." };
      }
      if (callerSignal?.aborted) return cancelledAnswer();
      const safeText = validProviderText(invocation.value);
      if (safeText === null) {
        return { blocked: false, reason: "provider-unavailable", text: "La fuente de conocimiento devolvió una respuesta inválida. Hoid no inventará una respuesta." };
      }
      const providerAnswer = redactProviderAnswer(safeText, authorizedRequest);
      if (providerAnswer.blocked) return providerAnswer;
      if (catalog.lockedMatches(safeText, reading).length > 0) {
        return blocked("provider-output", "He empezado a revelar información que todavía no has desbloqueado. Mejor dejemos ese misterio sellado por ahora.");
      }
      const outputAliasDecision = await awaitHoidOperationWithSignal(
        () => this.aliasDisclosureDecision(safeText, reading, catalog),
        callerSignal,
      );
      if (callerSignal?.aborted) return cancelledAnswer();
      if (!sameAliasDecision(questionAliasDecision, outputAliasDecision)) {
        return blocked("provider-output", "La respuesta contiene un nombre o una autorización de progreso que no coincide con la revisión utilizada al iniciar la consulta.");
      }
      if (callerSignal?.aborted) return cancelledAnswer();
      return providerAnswer;
    } catch {
      return callerSignal?.aborted
        ? cancelledAnswer()
        : { blocked: false, reason: "provider-unavailable", text: "La fuente de conocimiento no está disponible. Hoid no inventará una respuesta." };
    }
  }
}
