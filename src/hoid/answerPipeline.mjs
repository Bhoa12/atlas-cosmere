/**
 * Provider-neutral orchestration boundary for Hoid answers.
 *
 * Dependencies are ports: this module imports no provider, UI, EPUB parser,
 * or persistence implementation. Every denial is fail-closed.
 */
export function createHoidAnswerPipeline(ports) {
  const required = [
    "resolveProgress", "retrieveEvidence", "authorizeEvidence",
    "authorizeCrossWorkEvidence", "generate", "validateAnswer",
    "getCurrentContext", "publish",
  ];
  if (!ports || required.some(name => typeof ports[name] !== "function")) {
    throw new TypeError("invalid-pipeline-ports");
  }

  return async function answer(request, { signal } = {}) {
    const stop = reason => ({ status: "abstained", reason });
    if (signal?.aborted) return stop("cancelled");

    const progress = await ports.resolveProgress(request);
    if (signal?.aborted) return stop("cancelled");
    if (!progress || progress.status !== "confirmed") return stop("progress-unresolved");

    const candidates = await ports.retrieveEvidence(request, progress);
    if (signal?.aborted) return stop("cancelled");
    if (!Array.isArray(candidates) || candidates.length === 0) {
      return stop("insufficient-evidence");
    }

    const authorized = [];
    for (const candidate of candidates) {
      if (signal?.aborted) return stop("cancelled");
      const local = await ports.authorizeEvidence(progress, candidate);
      if (!local?.allowed) continue;
      const crossWork = await ports.authorizeCrossWorkEvidence(progress, candidate);
      if (!crossWork?.allowed) continue;
      authorized.push(candidate);
    }
    if (authorized.length === 0) return stop("spoiler-risk");

    const generated = await ports.generate({ request, progress, evidence: authorized, signal });
    if (signal?.aborted) return stop("cancelled");

    const validation = await ports.validateAnswer(generated, authorized);
    if (!validation?.ok) return stop("invalid-answer");

    // Final freshness check and synchronous publication are deliberately adjacent.
    const current = ports.getCurrentContext();
    if (!current || current.requestId !== validation.answer.requestId ||
        current.progressRevision !== validation.answer.progressRevision) {
      return stop("stale-answer");
    }
    ports.publish(validation.answer);
    return { status: "published" };
  };
}
