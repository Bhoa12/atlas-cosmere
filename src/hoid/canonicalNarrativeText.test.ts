import { describe, expect, it } from "vitest";
import { isHoidCanonicalNarrativeText } from "./canonicalNarrativeText";

describe("Hoid canonical narrative text", () => {
  it("accepts trimmed NFC Spanish prose", () => {
    expect(isHoidCanonicalNarrativeText("Explicación del Cosmere: información verificada.", 128)).toBe(true);
  });
  it("does not confuse ordinary letters or literal backslash sequences with control syntax", () => {
    expect(isHoidCanonicalNarrativeText("La protección contextual mantiene el progreso y las referencias.", 128)).toBe(true);
    expect(isHoidCanonicalNarrativeText("Texto literal \\t sin separador", 128, true)).toBe(true);
  });
  it("rejects decomposed Unicode instead of silently normalizing signed text", () => {
    expect(isHoidCanonicalNarrativeText("Cafe\u0301", 128)).toBe(false);
  });
  it("allows only TAB/LF layout separators in reader-facing mode", () => {
    expect(isHoidCanonicalNarrativeText("Línea uno\nLínea\tdos", 128, true)).toBe(true);
    expect(isHoidCanonicalNarrativeText("Línea uno\nLínea dos", 128)).toBe(false);
    expect(isHoidCanonicalNarrativeText("Texto\rcon retorno", 128, true)).toBe(false);
  });

  it("rejects C0, C1 and invisible formatting controls", () => {
    for (const value of ["Texto\u0007oculto","Texto\u0085oculto","Texto\u202eoculto","Texto\u2066oculto","Texto\u200doculto","Texto\u034foculto"]) {
      expect(isHoidCanonicalNarrativeText(value, 128)).toBe(false);
    }
  });
  it("rejects empty, untrimmed, over-limit and invalid-limit values", () => {
    expect(isHoidCanonicalNarrativeText("", 128)).toBe(false);
    expect(isHoidCanonicalNarrativeText(" texto", 128)).toBe(false);
    expect(isHoidCanonicalNarrativeText("texto ", 128)).toBe(false);
    expect(isHoidCanonicalNarrativeText("demasiado largo", 4)).toBe(false);
    expect(isHoidCanonicalNarrativeText("texto", 0)).toBe(false);
    expect(isHoidCanonicalNarrativeText("texto", Number.NaN)).toBe(false);
  });
});
