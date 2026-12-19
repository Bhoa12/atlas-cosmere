/**
 * Versioned wire contract shared by Hoid clients and server adapters.
 *
 * The client may send only a message. Reader identity, work, edition,
 * progress, evidence selection and spoiler permissions are server-owned.
 * This module validates protocol shape; it is not an authentication boundary.
 */

const record = value => value !== null && typeof value === "object" && !Array.isArray(value);

function dataProperty(object, key) {
  if (!record(object)) return undefined;
  const descriptor = Object.getOwnPropertyDescriptor(object, key);
  return descriptor && Object.prototype.hasOwnProperty.call(descriptor, "value")
    ? descriptor.value
    : undefined;
}

function fail(code) {
  return Object.freeze({ ok: false, code });
}

function nonEmptyString(value) {
  return typeof value === "string" && value.trim().length > 0;
}

/** Accept exactly { message }; reject client-asserted reading/security state. */
export function parseHoidAnswerRequest(input) {
  if (!record(input)) return fail("INVALID_REQUEST");
  const keys = Reflect.ownKeys(input);
  if (keys.some(key => typeof key !== "string" || key !== "message") || keys.length !== 1) {
    return fail("UNEXPECTED_REQUEST_FIELDS");
  }
  const message = dataProperty(input, "message");
  if (!nonEmptyString(message) || message.trim().length > 12000) {
    return fail("INVALID_MESSAGE");
  }
  return Object.freeze({ ok: true, value: Object.freeze({ message: message.trim() }) });
}

function validCitation(citation) {
  return record(citation) &&
    ["evidenceId", "sourceId", "workId", "editionId", "unitId"].every(
      key => nonEmptyString(dataProperty(citation, key))
    );
}

/**
 * Validate the server envelope before the client renders it.
 * Server-side authorization remains authoritative; this is defense in depth.
 */
export function validateHoidAnswerResponse(input) {
  if (!record(input)) return fail("INVALID_RESPONSE");
  const answer = dataProperty(input, "answer");
  const citations = dataProperty(input, "citations");
  const progressRevision = dataProperty(input, "progressRevision");
  const spoilerAuthorization = dataProperty(input, "spoilerAuthorization");

  if (!nonEmptyString(answer)) return fail("MISSING_ANSWER");
  if (!Array.isArray(citations) || citations.length === 0 || !citations.every(validCitation)) {
    return fail("INVALID_CITATIONS");
  }
  const evidenceIds = citations.map(citation => dataProperty(citation, "evidenceId"));
  if (new Set(evidenceIds).size !== evidenceIds.length) return fail("DUPLICATE_CITATIONS");
  if (!nonEmptyString(progressRevision)) return fail("MISSING_PROGRESS_REVISION");
  if (spoilerAuthorization !== "passed") return fail("SPOILER_AUTHORIZATION_NOT_PASSED");

  return Object.freeze({
    ok: true,
    value: Object.freeze({
      answer: answer.trim(),
      citations: Object.freeze(citations.map(citation => Object.freeze({
        evidenceId: dataProperty(citation, "evidenceId"),
        sourceId: dataProperty(citation, "sourceId"),
        workId: dataProperty(citation, "workId"),
        editionId: dataProperty(citation, "editionId"),
        unitId: dataProperty(citation, "unitId")
      }))),
      progressRevision,
      spoilerAuthorization
    })
  });
}
