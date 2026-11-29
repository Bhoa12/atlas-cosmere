import {
  isHoidNarrativeAnswerEnvelope,
  type HoidNarrativeAnswerEnvelope,
} from "./narrativeAnswerEnvelope";
import {
  labelHoidClaimEpistemicKind,
  type HoidClaimEpistemicKind,
} from "./claimEpistemicKind";

export type HoidEpistemicGuideRow = Readonly<{
  kind: HoidClaimEpistemicKind;
  label: string;
  count: number;
  explanation: string;
}>;

export type HoidEpistemicGuideProjection = Readonly<{
  heading: string;
  rows: readonly HoidEpistemicGuideRow[];
  note: string;
}>;

const KIND_ORDER: readonly HoidClaimEpistemicKind[] = Object.freeze([
  "evidence-backed-assertion",
  "editorial-interpretation",
  "editorial-theory",
  "reader-recommendation",
  "unclassified",
]);

const EXPLANATIONS: Readonly<Record<HoidClaimEpistemicKind, string>> = Object.freeze({
  "evidence-backed-assertion":
    "Afirmación editorial revisada y vinculada a evidencias exactas. La etiqueta indica trazabilidad, no certeza absoluta.",
  "editorial-interpretation":
    "Lectura explicativa editorial. No debe confundirse con un hecho expresamente confirmado.",
  "editorial-theory":
    "Hipótesis no confirmada. Las referencias muestran el contexto citado, pero no demuestran la conclusión.",
  "reader-recommendation":
    "Orientación para el lector; no es una afirmación sobre el canon.",
  unclassified:
    "Afirmación heredada sin clasificación epistemológica explícita. No se eleva automáticamente a hecho.",
});

const CITATION_HEADINGS: Readonly<Record<HoidClaimEpistemicKind, string>> = Object.freeze({
  "evidence-backed-assertion": "EVIDENCIAS DE ESTA AFIRMACIÓN",
  "editorial-interpretation": "FUENTES DE ESTA INTERPRETACIÓN",
  "editorial-theory": "INDICIOS Y CONTEXTO · NO CONFIRMAN LA TEORÍA",
  "reader-recommendation": "FUENTES DE CONTEXTO PARA LA RECOMENDACIÓN",
  unclassified: "FUENTES CITADAS · CLASIFICACIÓN PENDIENTE",
});

/**
 * Describe the epistemic role of a segment's citations without upgrading
 * their meaning. In particular, theory citations are explicitly labelled
 * as context/indications, never as proof of the theory.
 */
export function labelHoidSegmentCitationHeading(kindInput: unknown): string {
  if (
    typeof kindInput !== "string" ||
    !Object.prototype.hasOwnProperty.call(CITATION_HEADINGS, kindInput)
  ) return CITATION_HEADINGS.unclassified;
  return CITATION_HEADINGS[kindInput as HoidClaimEpistemicKind];
}

const MAX_SEGMENTS = 12;

/**
 * Builds a reader-facing guide only from a locally branded narrative envelope.
 * Counts and copy are derived locally; providers cannot supply explanations,
 * labels or epistemic totals. This is presentation metadata, never authority.
 */
export function projectHoidEpistemicGuideForDisplay(
  answerInput: unknown,
): HoidEpistemicGuideProjection | null {
  if (!isHoidNarrativeAnswerEnvelope(answerInput)) return null;

  const answer = answerInput as HoidNarrativeAnswerEnvelope;
  const summary = answer.epistemicSummary;
  if (
    !summary ||
    !Number.isSafeInteger(summary.segmentCount) ||
    summary.segmentCount < 1 ||
    summary.segmentCount > MAX_SEGMENTS
  ) return null;

  const counts = summary.byKind as unknown;
  try {
    if (
      counts === null ||
      typeof counts !== "object" ||
      Array.isArray(counts)
    ) return null;
    const prototype = Object.getPrototypeOf(counts);
    if (prototype !== Object.prototype && prototype !== null) return null;

    const keys = Reflect.ownKeys(counts);
    if (
      keys.length !== KIND_ORDER.length ||
      keys.some(key => typeof key !== "string" || !KIND_ORDER.includes(key as HoidClaimEpistemicKind))
    ) return null;

    const values = new Map<HoidClaimEpistemicKind, number>();
    for (const kind of KIND_ORDER) {
      const descriptor = Object.getOwnPropertyDescriptor(counts, kind);
      if (
        !descriptor ||
        !Object.prototype.hasOwnProperty.call(descriptor, "value") ||
        descriptor.enumerable !== true ||
        typeof descriptor.value !== "number" ||
        !Number.isSafeInteger(descriptor.value) ||
        descriptor.value < 0 ||
        descriptor.value > MAX_SEGMENTS
      ) return null;
      values.set(kind, descriptor.value);
    }

    const total = KIND_ORDER.reduce((sum, kind) => sum + (values.get(kind) ?? 0), 0);
    if (total !== summary.segmentCount) return null;

    const rows = KIND_ORDER.flatMap(kind => {
      const count = values.get(kind) ?? 0;
      if (count === 0) return [];
      return [Object.freeze({
        kind,
        label: labelHoidClaimEpistemicKind(kind),
        count,
        explanation: EXPLANATIONS[kind],
      })];
    });
    if (rows.length === 0) return null;

    return Object.freeze({
      heading: "Cómo interpretar esta respuesta",
      rows: Object.freeze(rows),
      note: "Las etiquetas describen la naturaleza editorial de cada segmento. No amplían tu progreso ni desbloquean contenido; las fuentes de cada afirmación aparecen por separado.",
    });
  } catch {
    return null;
  }
}
