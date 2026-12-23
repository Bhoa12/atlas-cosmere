function recordValues(value, keys) {
  try {
    if (value === null || typeof value !== "object") return null;
    const proto = Object.getPrototypeOf(value);
    if (proto !== Object.prototype && proto !== null) return null;
    const own = Reflect.ownKeys(value);
    if (own.length !== keys.length || keys.some(k => !own.includes(k))) return null;
    const out = Object.create(null);
    for (const key of keys) {
      const d = Object.getOwnPropertyDescriptor(value, key);
      if (!d || !Object.hasOwn(d, "value")) return null;
      out[key] = d.value;
    }
    return out;
  } catch { return null; }
}
function denseStrings(value) {
  try {
    if (!Array.isArray(value)) return null;
    const descriptors = Object.getOwnPropertyDescriptors(value);
    const length = descriptors.length?.value;
    if (!Number.isSafeInteger(length) || length < 1) return null;
    const result = [];
    for (let i = 0; i < length; i++) {
      const d = descriptors[String(i)];
      if (!d || !Object.hasOwn(d, "value") || typeof d.value !== "string" || !d.value) return null;
      result.push(d.value);
    }
    if (Reflect.ownKeys(value).some(k => k !== "length" && !(typeof k === "string" && /^(0|[1-9][0-9]*)$/.test(k) && Number(k) < length))) return null;
    return Object.freeze(result);
  } catch { return null; }
}
const MODES = new Set(["in_book", "cross_work", "external_cosmere", "reading_recommendation"]);
export async function executePolicyPipeline(request, ports) {
  try {
    const required = ["resolveContext", "authorizeRetrieval", "generate", "verify", "publish"];
    const p = recordValues(ports, required);
    if (!p || required.some(k => typeof p[k] !== "function"))
      return Object.freeze({ ok: false, code: "INVALID_PIPELINE_PORTS" });
    const req = recordValues(request, ["readerSession", "intent", "question"]);
    const intent = req && recordValues(req.intent, ["mode", "workId", "editionId"]);
    if (!req || !req.readerSession || !intent || !MODES.has(intent.mode) || typeof req.question !== "string" || !req.question.trim())
      return Object.freeze({ ok: false, code: "INVALID_REQUEST" });

    const contextRaw = await p.resolveContext(Object.freeze({ readerSession: req.readerSession, intent: Object.freeze(intent) }));
    const context = recordValues(contextRaw, ["scope", "snapshot", "retrievalPlan"]);
    const scope = context && recordValues(context.scope, ["readerId", "workId", "editionId"]);
    const plan = context && recordValues(context.retrievalPlan, ["mode"]);
    if (!context || !scope || !context.snapshot || !plan || plan.mode !== intent.mode)
      return Object.freeze({ ok: false, code: "CONTEXT_DENIED" });
    if (intent.mode === "in_book" &&
        (scope.workId !== intent.workId || scope.editionId !== intent.editionId))
      return Object.freeze({ ok: false, code: "CONTEXT_SCOPE_MISMATCH" });
    if (intent.mode !== "in_book" && (intent.workId !== null || intent.editionId !== null))
      return Object.freeze({ ok: false, code: "INVALID_MODE_SCOPE" });

    const authRaw = await p.authorizeRetrieval(Object.freeze({ scope, snapshot: context.snapshot, retrievalPlan: context.retrievalPlan, intent: Object.freeze(intent) }));
    const auth = recordValues(authRaw, ["allowed", "evidenceHandles", "policyRevision"]);
    const handles = auth && denseStrings(auth.evidenceHandles);
    if (!auth || auth.allowed !== true || !handles || typeof auth.policyRevision !== "string" || !auth.policyRevision)
      return Object.freeze({ ok: false, code: "RETRIEVAL_DENIED" });

    const draftRaw = await p.generate(Object.freeze({ question: req.question, intent: Object.freeze(intent), scope, evidenceHandles: handles }));
    const draft = recordValues(draftRaw, ["candidate", "providerId"]);
    if (!draft || typeof draft.candidate !== "string" || typeof draft.providerId !== "string")
      return Object.freeze({ ok: false, code: "GENERATION_INVALID" });

    const verifiedRaw = await p.verify(Object.freeze({ candidate: draft.candidate, evidenceHandles: handles, scope, intent: Object.freeze(intent) }));
    const verified = recordValues(verifiedRaw, ["approved", "claimSetRevision"]);
    if (!verified || verified.approved !== true || typeof verified.claimSetRevision !== "string" || !verified.claimSetRevision)
      return Object.freeze({ ok: false, code: "VERIFICATION_DENIED" });

    const publishedRaw = await p.publish(Object.freeze({ candidate: draft.candidate, scope, snapshot: context.snapshot, policyRevision: auth.policyRevision, claimSetRevision: verified.claimSetRevision }));
    const published = recordValues(publishedRaw, ["committed", "publicationId"]);
    if (!published || published.committed !== true || typeof published.publicationId !== "string" || !published.publicationId)
      return Object.freeze({ ok: false, code: "PUBLICATION_DENIED" });
    return Object.freeze({ ok: true, publicationId: published.publicationId });
  } catch {
    return Object.freeze({ ok: false, code: "PIPELINE_DEPENDENCY_FAILURE" });
  }
}
