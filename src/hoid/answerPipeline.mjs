/**
 * Provider-neutral orchestration boundary for Hoid answers.
 * All dependencies are injected ports; failures abstain rather than publish.
 */
import { snapshotCanonicalData } from "./answer/createInvocationSnapshot.mjs";

export function createHoidAnswerPipeline(ports) {
  const required = [
    "resolveProgress", "retrieveEvidence", "authorizeEvidence",
    "authorizeCrossWorkEvidence", "generate", "validateAnswer",
    "compareAndPublish",
  ];
  if (!ports || required.some(name => typeof ports[name] !== "function")) {
    throw new TypeError("invalid-pipeline-ports");
  }

  return async function answer(request, { signal } = {}) {
    const stop = reason => ({ status: "abstained", reason });
    try {
      if (signal?.aborted) return stop("cancelled");
      if (!request || typeof request.requestId !== "string" || !request.requestId.trim()) {
        return stop("invalid-request");
      }

      const invocation = snapshotCanonicalData(request);
      const requestId = invocation.requestId;

      const resolvedProgress = await ports.resolveProgress(invocation);
      if (signal?.aborted) return stop("cancelled");
      if (!resolvedProgress || resolvedProgress.status !== "confirmed" ||
          typeof resolvedProgress.revision !== "string" || !resolvedProgress.revision.trim()) {
        return stop("progress-unresolved");
      }
      const progress = snapshotCanonicalData(resolvedProgress);
      const progressRevision = progress.revision;

      const candidates = await ports.retrieveEvidence(invocation, progress);
      if (signal?.aborted) return stop("cancelled");
      if (!Array.isArray(candidates) || candidates.length === 0) {
        return stop("insufficient-evidence");
      }

      const authorized = [];
      for (const candidate of candidates) {
        if (signal?.aborted) return stop("cancelled");
        const local = await ports.authorizeEvidence(progress, candidate);
        if (signal?.aborted) return stop("cancelled");
        if (!local?.allowed) continue;
        const crossWork = await ports.authorizeCrossWorkEvidence(progress, candidate);
        if (signal?.aborted) return stop("cancelled");
        if (!crossWork?.allowed) continue;
        authorized.push(candidate);
      }
      if (authorized.length === 0) return stop("spoiler-risk");

      const generated = await ports.generate({
        request: invocation, progress, evidence: authorized, signal,
      });
      if (signal?.aborted) return stop("cancelled");

      const validation = await ports.validateAnswer(generated, authorized);
      if (signal?.aborted) return stop("cancelled");
      if (!validation?.ok || !validation.answer) return stop("invalid-answer");

      const answer = validation.answer;
      if (answer.requestId !== requestId || answer.progressRevision !== progressRevision) {
        return stop("stale-answer");
      }

      // The host must atomically compare the live request/progress revision and publish.
      // A separate read followed by a write is intentionally not supported (TOCTOU).
      const publication = ports.compareAndPublish({
        answer,
        expected: { requestId, progressRevision },
        signal,
      });
      if (publication && typeof publication.then === "function") {
        return stop("async-publisher-not-supported");
      }
      if (publication?.status !== "published") {
        return stop(publication?.status === "stale" ? "stale-answer" : "publication-rejected");
      }
      return { status: "published" };
    } catch {
      return stop(signal?.aborted ? "cancelled" : "pipeline-failure");
    }
  };
}
