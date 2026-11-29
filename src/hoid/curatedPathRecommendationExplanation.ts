import { isHoidCuratedPathRecommendationDisplayProjection } from "./curatedPathRecommendationDisplayProjection";
import { rankHoidCuratedPathRecommendationsForReader } from "./readerRecommendationPreferences";

export type HoidCuratedPathRecommendationExplanation =
  | Readonly<{
      status: "available";
      message: "Hay rutas complementarias verificadas compatibles con tu progreso. Revísalas y elige manualmente; Hoid no iniciará otra obra por ti.";
      action: "review-recommendations";
      retryOn: "never";
    }>
  | Readonly<{
      status: "unavailable";
      reason:
        | "catalogue-not-published"
        | "no-eligible-route"
        | "verification-unavailable"
        | "invalid-result";
      message: string;
      action: "continue-current-work" | "retry-later";
      retryOn:
        | "catalogue-change"
        | "progress-or-catalogue-change"
        | "verification-recovery"
        | "new-evaluation";
    }>;

const AVAILABLE: HoidCuratedPathRecommendationExplanation = Object.freeze({
  status: "available",
  message: "Hay rutas complementarias verificadas compatibles con tu progreso. Revísalas y elige manualmente; Hoid no iniciará otra obra por ti.",
  action: "review-recommendations",
  retryOn: "never",
} as const);

const CATALOGUE_NOT_PUBLISHED: HoidCuratedPathRecommendationExplanation = Object.freeze({
  status: "unavailable",
  reason: "catalogue-not-published",
  message: "Todavía no hay rutas complementarias verificadas publicadas. No voy a inventar un orden de lectura entre libros.",
  action: "continue-current-work",
  retryOn: "catalogue-change",
} as const);

const NO_ELIGIBLE_ROUTE: HoidCuratedPathRecommendationExplanation = Object.freeze({
  status: "unavailable",
  reason: "no-eligible-route",
  message: "Con el progreso registrado, no hay una ruta complementaria que pueda recomendar con seguridad. Puedes continuar tu lectura actual o actualizar tu progreso.",
  action: "continue-current-work",
  retryOn: "progress-or-catalogue-change",
} as const);

const VERIFICATION_UNAVAILABLE: HoidCuratedPathRecommendationExplanation = Object.freeze({
  status: "unavailable",
  reason: "verification-unavailable",
  message: "No puedo verificar una recomendación segura en este momento. No mostraré una ruta hasta comprobar de nuevo las evidencias y tu progreso.",
  action: "retry-later",
  retryOn: "verification-recovery",
} as const);

const INVALID_RESULT: HoidCuratedPathRecommendationExplanation = Object.freeze({
  status: "unavailable",
  reason: "invalid-result",
  message: "No puedo validar el resultado de recomendaciones. No mostraré opciones hasta repetir la comprobación.",
  action: "retry-later",
  retryOn: "new-evaluation",
} as const);

const FINGERPRINT_PATTERN = /^[a-f0-9]{64}$/u;

function exactRecord(
  value: unknown,
  keys: readonly string[],
): Record<string, unknown> | null {
  try {
    if (value === null || typeof value !== "object" || Array.isArray(value)) return null;
    const prototype = Object.getPrototypeOf(value);
    if (prototype !== Object.prototype && prototype !== null) return null;
    const ownKeys = Reflect.ownKeys(value);
    if (
      ownKeys.length !== keys.length ||
      ownKeys.some(key => typeof key !== "string" || !keys.includes(key))
    ) return null;

    const record = Object.create(null) as Record<string, unknown>;
    for (const key of keys) {
      const descriptor = Object.getOwnPropertyDescriptor(value, key);
      if (
        !descriptor ||
        !Object.prototype.hasOwnProperty.call(descriptor, "value") ||
        descriptor.enumerable !== true
      ) return null;
      record[key] = descriptor.value;
    }
    return record;
  } catch {
    return null;
  }
}

function safeFlags(record: Record<string, unknown>): boolean {
  return record.promotionAllowed === false && record.productionWritePerformed === false;
}

/**
 * Produces a spoiler-safe, UI-facing explanation for a curated-path evaluation.
 *
 * The function deliberately collapses all "no eligible route" sub-reasons into
 * one message. It never returns path IDs, work IDs, prerequisite details,
 * chapter references, progress fingerprints or editorial evidence.
 *
 * A positive availability message requires both a ready evaluation and the
 * in-process capability emitted by the trusted display projector. A structural
 * lookalike or a serialized projection can only cause abstention.
 *
 * This is presentation metadata, not an authorization decision. The caller
 * must still render only the exact items from the branded display projection
 * and must revalidate the current progress before presentation.
 */
export function explainHoidCuratedPathRecommendationOutcome(
  evaluationInput: unknown,
  projectionInput?: unknown,
): HoidCuratedPathRecommendationExplanation {
  const ready = exactRecord(evaluationInput, [
    "status",
    "plan",
    "promotionAllowed",
    "productionWritePerformed",
  ]);
  if (ready?.status === "ready") {
    if (
      !safeFlags(ready) ||
      ready.plan === null ||
      typeof ready.plan !== "object" ||
      !isHoidCuratedPathRecommendationDisplayProjection(projectionInput)
    ) return VERIFICATION_UNAVAILABLE;
    return AVAILABLE;
  }

  if (projectionInput !== undefined) return INVALID_RESULT;

  const noPaths = exactRecord(evaluationInput, [
    "status",
    "catalogueFingerprint",
    "promotionAllowed",
    "productionWritePerformed",
  ]);
  if (noPaths?.status === "no-curated-paths") {
    return safeFlags(noPaths) &&
      typeof noPaths.catalogueFingerprint === "string" &&
      FINGERPRINT_PATTERN.test(noPaths.catalogueFingerprint)
      ? CATALOGUE_NOT_PUBLISHED
      : INVALID_RESULT;
  }

  const noEligible = exactRecord(evaluationInput, [
    "status",
    "reason",
    "catalogueFingerprint",
    "progressRevision",
    "promotionAllowed",
    "productionWritePerformed",
  ]);
  if (noEligible?.status === "no-eligible-next-work") {
    const validReason =
      noEligible.reason === "all-paths-completed" ||
      noEligible.reason === "prerequisites-incomplete" ||
      noEligible.reason === "path-step-in-progress";
    return safeFlags(noEligible) &&
      validReason &&
      typeof noEligible.catalogueFingerprint === "string" &&
      FINGERPRINT_PATTERN.test(noEligible.catalogueFingerprint) &&
      typeof noEligible.progressRevision === "number" &&
      Number.isSafeInteger(noEligible.progressRevision) &&
      noEligible.progressRevision >= 0
      ? NO_ELIGIBLE_ROUTE
      : INVALID_RESULT;
  }

  const blocked = exactRecord(evaluationInput, [
    "status",
    "reason",
    "promotionAllowed",
    "productionWritePerformed",
  ]);
  if (blocked?.status === "blocked") {
    const validReason =
      blocked.reason === "approval-required" ||
      blocked.reason === "approval-rejected" ||
      blocked.reason === "progress-invalid" ||
      blocked.reason === "evidence-unverified";
    return safeFlags(blocked) && validReason
      ? VERIFICATION_UNAVAILABLE
      : INVALID_RESULT;
  }

  const invalid = exactRecord(evaluationInput, [
    "status",
    "reason",
    "promotionAllowed",
    "productionWritePerformed",
  ]);
  if (invalid?.status === "invalid") {
    const validReason =
      invalid.reason === "invalid-input" ||
      invalid.reason === "invalid-catalogue" ||
      invalid.reason === "invalid-progress" ||
      invalid.reason === "invalid-approval";
    return safeFlags(invalid) && validReason
      ? VERIFICATION_UNAVAILABLE
      : INVALID_RESULT;
  }

  return INVALID_RESULT;
}


/**
 * Composes the host-branded screen projection with local reader preferences.
 * The screen port has already reloaded and revalidated the signed route,
 * evidence, trust registry and current per-work progress. This adapter does
 * not authorize anything: it only produces a fixed explanation and the exact
 * ranked items returned by the existing local preference projector.
 *
 * A withheld, forged, serialized or stale projection produces the same
 * generic explanation. No hidden prerequisite, route identifier, chapter
 * reference or progress metadata is returned in the explanation.
 */
export type HoidCuratedPathRecommendationScreenOutcome =
  | Readonly<{
      status: "available";
      message: string;
      items: Extract<
        ReturnType<typeof rankHoidCuratedPathRecommendationsForReader>,
        { status: "ready" }
      >["items"];
    }>
  | Readonly<{
      status: "unavailable";
      message: string;
    }>;

const SCREEN_UNAVAILABLE: HoidCuratedPathRecommendationScreenOutcome = Object.freeze({
  status: "unavailable",
  message: VERIFICATION_UNAVAILABLE.message,
});

export function projectHoidCuratedPathRecommendationScreenOutcome(
  projectionInput: unknown,
  preferencesInput?: unknown,
): HoidCuratedPathRecommendationScreenOutcome {
  if (!isHoidCuratedPathRecommendationDisplayProjection(projectionInput)) {
    return SCREEN_UNAVAILABLE;
  }

  const ranked = rankHoidCuratedPathRecommendationsForReader(
    projectionInput,
    preferencesInput,
  );
  if (ranked.status !== "ready" || ranked.items.length === 0) {
    return SCREEN_UNAVAILABLE;
  }

  return Object.freeze({
    status: "available",
    message: AVAILABLE.message,
    items: ranked.items,
  });
}
