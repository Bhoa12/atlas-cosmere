/**
 * Provider-neutral orchestration boundary for Hoid answers.
 * All injected ports are untrusted boundaries; exceptions fail closed.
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
    const cancelled = () => signal?.aborted === true;
    try {
      if (cancelled()) return stop("cancelled");

      const progress = await ports.resolveProgress(request);
      if (cancelled()) return stop("cancelled");
      if (!progress || progress.status !== "confirmed") return stop("progress-unresolved");

      const candidates = await ports.retrieveEvidence(request, progress);
      if (cancelled()) return stop("cancelled");
      if (!Array.isArray(candidates) || candidates.length === 0) {
        return stop("insufficient-evidence");
      }

      const authorized = [];
      for (const candidate of candidates) {
        if (cancelled()) return stop("cancelled");
        const local = await ports.authorizeEvidence(progress, candidate);
        if (cancelled()) return stop("cancelled");
        if (local?.allowed !== true) continue;
        const crossWork = await ports.authorizeCrossWorkEvidence(progress, candidate);
        if (cancelled()) return stop("cancelled");
        if (crossWork?.allowed !== true) continue;
        authorized.push(candidate);
      }
      if (authorized.length === 0) return stop("spoiler-risk");

      const generated = await ports.generate({ request, progress, evidence: authorized, signal });
      if (cancelled()) return stop("cancelled");

      const validation = await ports.validateAnswer(generated, authorized);
      if (cancelled()) return stop("cancelled");
      if (validation?.ok !== true || !validation.answer) return stop("invalid-answer");

      // Keep freshness check adjacent to the required synchronous publication port.
      const current = ports.getCurrentContext();
      if (cancelled()) return stop("cancelled");
      if (!current || current.requestId !== validation.answer.requestId ||
          current.progressRevision !== validation.answer.progressRevision) {
        return stop("stale-answer");
      }
      const publication = ports.publish(validation.answer);
      // A promise-returning publisher violates the adapter contract. Never await it.
      if (publication && typeof publication.then === "function") return stop("invalid-publisher");
      return { status: "published" };
    } catch {
      return stop(cancelled() ? "cancelled" : "pipeline-error");
    }
  };
}
