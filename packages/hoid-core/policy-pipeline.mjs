const isRecord = value => value !== null && typeof value === "object" && (Object.getPrototypeOf(value) === Object.prototype || Object.getPrototypeOf(value) === null);
function exactRecord(value, keys) {
  if (!isRecord(value)) return false;
  const actual = Reflect.ownKeys(value);
  return actual.length === keys.length && keys.every(key => {
    const d = Object.getOwnPropertyDescriptor(value, key);
    return d && Object.hasOwn(d, "value");
  });
}
export async function executePolicyPipeline(request, ports) {
  const required = ["resolveContext", "authorizeRetrieval", "generate", "verify", "publish"];
  if (!exactRecord(ports, required) || required.some(k => typeof ports[k] !== "function"))
    return Object.freeze({ ok: false, code: "INVALID_PIPELINE_PORTS" });
  if (!exactRecord(request, ["readerSession", "intent", "question"]) || !request.readerSession ||
      !exactRecord(request.intent, ["mode", "workId", "editionId"]) ||
      typeof request.question !== "string" || !request.question.trim())
    return Object.freeze({ ok: false, code: "INVALID_REQUEST" });
  try {
    const context = await ports.resolveContext(Object.freeze({ readerSession: request.readerSession, intent: request.intent }));
    if (!exactRecord(context, ["scope", "snapshot", "retrievalPlan"]) || !context.scope || !context.snapshot || !context.retrievalPlan)
      return Object.freeze({ ok: false, code: "CONTEXT_DENIED" });
    const auth = await ports.authorizeRetrieval(Object.freeze({ scope: context.scope, snapshot: context.snapshot, retrievalPlan: context.retrievalPlan, intent: request.intent }));
    if (!exactRecord(auth, ["allowed", "evidenceHandles", "policyRevision"]) || auth.allowed !== true ||
        !Array.isArray(auth.evidenceHandles) || auth.evidenceHandles.length === 0 || typeof auth.policyRevision !== "string")
      return Object.freeze({ ok: false, code: "RETRIEVAL_DENIED" });
    const draft = await ports.generate(Object.freeze({ question: request.question, intent: request.intent, scope: context.scope, evidenceHandles: Object.freeze([...auth.evidenceHandles]) }));
    if (!exactRecord(draft, ["candidate", "providerId"]) || typeof draft.candidate !== "string" || typeof draft.providerId !== "string")
      return Object.freeze({ ok: false, code: "GENERATION_INVALID" });
    const verified = await ports.verify(Object.freeze({ candidate: draft.candidate, evidenceHandles: Object.freeze([...auth.evidenceHandles]), scope: context.scope, intent: request.intent }));
    if (!exactRecord(verified, ["approved", "claimSetRevision"]) || verified.approved !== true || typeof verified.claimSetRevision !== "string")
      return Object.freeze({ ok: false, code: "VERIFICATION_DENIED" });
    const published = await ports.publish(Object.freeze({ candidate: draft.candidate, scope: context.scope, snapshot: context.snapshot, policyRevision: auth.policyRevision, claimSetRevision: verified.claimSetRevision }));
    if (!exactRecord(published, ["committed", "publicationId"]) || published.committed !== true || typeof published.publicationId !== "string")
      return Object.freeze({ ok: false, code: "PUBLICATION_DENIED" });
    return Object.freeze({ ok: true, publicationId: published.publicationId });
  } catch {
    return Object.freeze({ ok: false, code: "PIPELINE_DEPENDENCY_FAILURE" });
  }
}
