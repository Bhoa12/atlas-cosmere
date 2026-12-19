/**
 * Provider-neutral, fail-closed Hoid answer transaction.
 *
 * Trust boundaries:
 * - loadReaderContext authenticates the session and reads progress from trusted storage.
 * - retrieveEvidence returns candidate evidence only; every item is separately authorized.
 * - provider.generate is an untrusted, replaceable text-generation adapter.
 * - validateAnswer must verify claims/citations and return a publishable answer.
 * - getProgressRevision reads the authoritative revision immediately before publication.
 *
 * This module contains no Cosmere content and never accepts client-supplied progress.
 */

export class HoidTransactionError extends Error {
  constructor(code, message) {
    super(message);
    this.name = "HoidTransactionError";
    this.code = code;
  }
}

function fail(code, message) {
  throw new HoidTransactionError(code, message);
}

function isRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function freezeCopy(value) {
  if (Array.isArray(value)) return Object.freeze(value.map(freezeCopy));
  if (isRecord(value)) {
    const copy = {};
    for (const [key, item] of Object.entries(value)) {
      Object.defineProperty(copy, key, {
        value: freezeCopy(item), enumerable: true, writable: false, configurable: false
      });
    }
    return Object.freeze(copy);
  }
  return value;
}

function validateContext(context) {
  if (!isRecord(context) ||
      typeof context.readerId !== "string" || !context.readerId ||
      typeof context.progressRevision !== "string" || !context.progressRevision ||
      typeof context.workId !== "string" || !context.workId ||
      typeof context.editionId !== "string" || !context.editionId ||
      !isRecord(context.position)) {
    fail("INVALID_READER_CONTEXT", "No se ha podido verificar el progreso y la edición del lector.");
  }
}

function validateEvidence(evidence) {
  if (!Array.isArray(evidence)) {
    fail("INVALID_EVIDENCE", "El catálogo no ha devuelto evidencias válidas.");
  }
  for (const item of evidence) {
    if (!isRecord(item) || typeof item.evidenceId !== "string" || !item.evidenceId) {
      fail("INVALID_EVIDENCE", "Una evidencia carece de identificador verificable.");
    }
  }
}

/**
 * @param {object} deps Trusted repositories, policy engine, provider and validator.
 * @param {object} request { sessionToken, question } only; progress is never accepted here.
 */
export async function answerTransaction(deps, request) {
  if (!isRecord(deps) ||
      typeof deps.loadReaderContext !== "function" ||
      typeof deps.retrieveEvidence !== "function" ||
      typeof deps.authorizeEvidence !== "function" ||
      typeof deps.getProgressRevision !== "function" ||
      typeof deps.validateAnswer !== "function" ||
      !isRecord(deps.provider) || typeof deps.provider.generate !== "function") {
    fail("INCOMPLETE_DEPENDENCIES", "El servicio de Hoid no tiene todos los componentes de confianza configurados.");
  }
  if (!isRecord(request) ||
      typeof request.sessionToken !== "string" || !request.sessionToken.trim() ||
      typeof request.question !== "string" || !request.question.trim()) {
    fail("INVALID_REQUEST", "Se necesita una sesión autenticada y una pregunta.");
  }

  // The trusted repository authenticates the token and supplies authoritative state.
  const loadedContext = await deps.loadReaderContext(request.sessionToken);
  validateContext(loadedContext);
  const context = freezeCopy(loadedContext);
  const startingRevision = context.progressRevision;

  const candidates = await deps.retrieveEvidence({
    question: request.question.trim(),
    readerContext: context
  });
  validateEvidence(candidates);

  const authorized = [];
  for (const candidate of candidates) {
    const decision = await deps.authorizeEvidence({ evidence: candidate, readerContext: context });
    if (decision === true) authorized.push(freezeCopy(candidate));
    else if (decision !== false) {
      fail("INVALID_AUTHORIZATION_DECISION", "El motor antiespoilers devolvió una decisión no válida.");
    }
  }

  if (authorized.length === 0) {
    fail("NO_AUTHORIZED_EVIDENCE", "No hay fuentes verificadas que pueda utilizar sin riesgo de spoilers.");
  }

  // Provider sees only authorized evidence and a read-only context snapshot.
  const { readerId: _readerId, ...providerSafeContext } = context;
  const draft = await deps.provider.generate({
    question: request.question.trim(),
    readerContext: freezeCopy(providerSafeContext),
    evidence: Object.freeze(authorized)
  });

  const publication = await deps.validateAnswer({
    draft,
    question: request.question.trim(),
    readerContext: context,
    authorizedEvidence: Object.freeze(authorized)
  });
  if (!isRecord(publication) ||
      typeof publication.answer !== "string" || !publication.answer.trim() ||
      !Array.isArray(publication.citations) || publication.citations.length === 0) {
    fail("ANSWER_VALIDATION_FAILED", "La explicación no ha superado la validación de afirmaciones y referencias.");
  }

  // Optimistic concurrency check: never publish against stale reading progress.
  const currentRevision = await deps.getProgressRevision(context.readerId);
  if (currentRevision !== startingRevision) {
    fail("PROGRESS_CHANGED", "Tu progreso de lectura ha cambiado durante la respuesta. Se ha descartado para evitar spoilers.");
  }

  return freezeCopy({
    answer: publication.answer,
    citations: publication.citations,
    progressRevision: startingRevision,
    spoilerAuthorization: "passed"
  });
}
