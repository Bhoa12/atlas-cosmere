# Pipeline cancellation contract

`runAnswerPipeline(request, dependencies, { signal })` accepts an optional AbortSignal.

- An already-aborted signal prevents context resolution.
- After each awaited stage, the pipeline checks cancellation before consuming output or entering the next stage.
- Cancellation observed before publication prevents the publisher from being called.
- The signal is passed to every dependency so adapters can cooperatively stop in-flight I/O.
- The pipeline cannot forcibly stop a dependency that ignores the signal. A publisher must still perform its own atomic progress-revision check and must define cancellation semantics for a commit already in progress.

Cancellation is not a substitute for spoiler authorization, source provenance, semantic support, or atomic publication. It only prevents a cancelled invocation from advancing to later stages when cancellation is observed.
