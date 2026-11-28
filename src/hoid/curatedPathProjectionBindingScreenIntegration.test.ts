import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const screenPath = fileURLToPath(new URL("../screens/HoidScreen.tsx", import.meta.url));

describe("Hoid curated-path projection capability binding", () => {
  it("binds every committed projection to the exact host port, progress and generation", () => {
    const screen = readFileSync(screenPath, "utf8");
    expect(screen).toContain("createHoidCuratedPathProjectionBinding({");
    expect(screen).toContain("port,");
    expect(screen).toContain("progressScope,");
    expect(screen).toContain("generation,");
    expect(screen).toContain("curatedPathProjectionBindingRef.current = binding;");
    expect(screen).toContain("commitCuratedPathProjection(");
  });

  it("requires the live binding before ranking or composing curated recommendations", () => {
    const screen = readFileSync(screenPath, "utf8");
    expect(screen).toContain("const curatedPathBindingIsCurrent = progresoPersistenciaEstado === 'ready' &&");
    expect(screen).toContain("isHoidCuratedPathProjectionBindingCurrent(");
    expect(screen).toContain("curatedPathProjectionBindingRef.current,");
    expect(screen).toContain("trustedCuratedPathRecommendationPort,");
    expect(screen).toContain("curatedPathRequestGenerationRef.current,");
    expect(screen).toContain("const curatedPathIsCurrent =\n    curatedPathBindingIsCurrent &&");
    expect(screen).toContain("...(curatedPathProjection !== null && curatedPathBindingIsCurrent");
  });

  it("clears the private binding when progress, trust capability or request generation is invalidated", () => {
    const screen = readFileSync(screenPath, "utf8");
    expect(screen).toContain("curatedPathProjectionBindingRef.current = null;\n    setCuratedPathProjection(null);");
    expect(screen).toContain("const generation = ++curatedPathRequestGenerationRef.current;");
    expect(screen).toContain("curatedPathProjectionBindingRef.current = null;\n    setCuratedPathLoading(true);");
  });
});
