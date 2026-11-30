import {
  isHoidAdaptiveReadingRecommendationDisplayProjection,
  type HoidAdaptiveReadingRecommendationDisplayProjection,
} from "./trustedAdaptiveReadingRecommendationScreenPort";

export type HoidAdaptiveReadingRecommendationConversationProjection = Readonly<{
  status: "available" | "empty" | "withheld";
  message: string;
}>;

function exactRecord(
  value: unknown,
  allowed: readonly string[],
  required: readonly string[],
): Record<string, unknown> | null {
  try {
    if (value === null || typeof value !== "object" || Array.isArray(value)) return null;
    const prototype = Object.getPrototypeOf(value);
    if (prototype !== Object.prototype && prototype !== null) return null;
    const result = Object.create(null) as Record<string, unknown>;
    for (const key of Reflect.ownKeys(value)) {
      if (typeof key !== "string" || !allowed.includes(key)) return null;
      const descriptor = Object.getOwnPropertyDescriptor(value, key);
      if (!descriptor ||
        !Object.prototype.hasOwnProperty.call(descriptor, "value") ||
        descriptor.enumerable !== true) return null;
      result[key] = descriptor.value;
    }
    if (required.some(key => !Object.prototype.hasOwnProperty.call(result, key))) return null;
    return result;
  } catch {
    return null;
  }
}

function safeText(value: unknown, maximum: number): value is string {
  return typeof value === "string" &&
    value.length > 0 &&
    value.length <= maximum &&
    value === value.trim() &&
    !/[\u0000-\u001f\u007f]/u.test(value);
}

function withheld(message: string): HoidAdaptiveReadingRecommendationConversationProjection {
  return Object.freeze({ status: "withheld", message });
}

function resumeLines(value: unknown): readonly string[] | null {
  if (!Array.isArray(value) || value.length > 10) return null;
  const lines: string[] = [];
  for (const item of value) {
    const raw = exactRecord(item, [
      "key", "workId", "workTitle", "ordinal", "chapterNumber",
      "labelMode", "progressOrder", "action",
    ], [
      "key", "workId", "workTitle", "ordinal", "chapterNumber",
      "labelMode", "progressOrder", "action",
    ]);
    if (!raw ||
      !safeText(raw.workTitle, 180) ||
      !Number.isSafeInteger(raw.ordinal) || (raw.ordinal as number) < 1 ||
      !(raw.chapterNumber === null ||
        (Number.isSafeInteger(raw.chapterNumber) && (raw.chapterNumber as number) >= 1)) ||
      (raw.labelMode !== "numbered-chapter" && raw.labelMode !== "exact-unit") ||
      raw.action !== "resume-current-unit") return null;

    const position = raw.labelMode === "numbered-chapter" && raw.chapterNumber !== null
      ? "capítulo " + String(raw.chapterNumber)
      : "unidad " + String(raw.ordinal) + " del índice";
    lines.push("• " + raw.workTitle + ": retomar " + position + ".");
  }
  return Object.freeze(lines);
}

function nextWorkLines(value: unknown): readonly string[] | null {
  if (!Array.isArray(value) || value.length > 5) return null;
  const lines: string[] = [];
  for (const item of value) {
    const raw = exactRecord(item, [
      "key", "pathTitle", "workId", "workTitle", "whyNow",
      "rationaleAuthority", "action",
    ], [
      "key", "pathTitle", "workId", "workTitle", "whyNow",
      "rationaleAuthority", "action",
    ]);
    if (!raw ||
      !safeText(raw.workTitle, 180) ||
      !safeText(raw.pathTitle, 120) ||
      !safeText(raw.whyNow, 600) ||
      raw.rationaleAuthority !== "signed-editorial-catalogue" ||
      raw.action !== "manual-reader-selection-required") return null;
    lines.push(
      "• " + raw.workTitle + " — " + raw.pathTitle + "\n" +
      String(raw.whyNow) +
      "\nSelección manual; no se abrirá ningún capítulo ni se modificará tu progreso.",
    );
  }
  return Object.freeze(lines);
}

/**
 * Converts a branded, progress-bound screen result into plain conversational
 * text. It never accepts a caller-built display object or invents a route.
 */
export function projectHoidAdaptiveReadingRecommendationsForConversation(
  input: unknown,
): HoidAdaptiveReadingRecommendationConversationProjection {
  const raw = exactRecord(input, ["status", "display", "reason"], ["status"]);
  if (!raw || typeof raw.status !== "string") {
    return withheld("No he podido validar las recomendaciones. No inferiré un orden de lectura.");
  }

  if (raw.status === "withheld") {
    if (raw.reason === "progress-changed") {
      return withheld("Tu progreso cambió mientras preparaba las recomendaciones. He descartado el resultado; vuelve a preguntarme.");
    }
    if (raw.reason === "progress-unavailable" || raw.reason === "invalid-progress") {
      return withheld("No puedo verificar el progreso actual. No mostraré recomendaciones que puedan sobrepasar tu límite de lectura.");
    }
    return withheld("No he podido validar las recomendaciones con el progreso vigente. No recomendaré nuevas obras.");
  }

  if ((raw.status !== "ready" && raw.status !== "empty") ||
    !isHoidAdaptiveReadingRecommendationDisplayProjection(raw.display)) {
    return withheld("No he podido validar las recomendaciones. No inferiré un orden de lectura.");
  }

  const display = raw.display as HoidAdaptiveReadingRecommendationDisplayProjection;
  if (display.status !== raw.status) {
    return withheld("La proyección de recomendaciones no coincide con su estado. He descartado el resultado.");
  }

  const resume = resumeLines(display.resumeItems);
  const next = nextWorkLines(display.nextWorkItems);
  if (!resume || !next) {
    return withheld("La proyección contiene datos de presentación no válidos. No mostraré recomendaciones.");
  }

  const sections: string[] = [];
  if (resume.length > 0) {
    sections.push(
      "Lecturas abiertas que puedes retomar:\n" + resume.join("\n"),
    );
  }
  if (next.length > 0) {
    sections.push(
      "Obras siguientes autorizadas por una ruta editorial verificada:\n" + next.join("\n\n"),
    );
  }

  const crossWork = exactRecord(display.crossWorkPath, ["status", "reason"], ["status"]);
  if (!crossWork) {
    return withheld("No se pudo validar el estado de las rutas interobra. No recomendaré nuevas obras.");
  }
  if (next.length === 0) {
    if (crossWork.status === "not-configured") {
      sections.push("No hay itinerarios interobra verificados disponibles; no inferiré un orden de lectura.");
    } else if (crossWork.status === "withheld") {
      sections.push("La validación de itinerarios interobra no está disponible; no recomendaré nuevas obras.");
    } else if (crossWork.status === "ready") {
      sections.push("No hay una ruta interobra elegible con el progreso actual.");
    } else {
      return withheld("El estado de las rutas interobra no es válido. No recomendaré nuevas obras.");
    }
  } else if (crossWork.status !== "ready") {
    return withheld("Las recomendaciones interobra no conservan una autorización vigente. He descartado el resultado.");
  }

  if (sections.length === 0 || raw.status === "empty") {
    return Object.freeze({
      status: "empty",
      message: "No hay obras en curso ni rutas interobra verificadas disponibles. No inventaré una secuencia de lectura.",
    });
  }

  return Object.freeze({
    status: "available",
    message: sections.join("\n\n"),
  });
}
