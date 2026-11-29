import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const screenPath = fileURLToPath(new URL("../screens/HoidScreen.tsx", import.meta.url));
const panelPath = fileURLToPath(new URL("../components/HoidReadingScopeBoundaryPanel.tsx", import.meta.url));

describe("Hoid per-work reading boundary panel integration", () => {
  it("binds the comparison panel to the live progress and selected work scope", () => {
    const screen = readFileSync(screenPath, "utf8");
    expect(screen).toContain("import { HoidReadingScopeBoundaryPanel } from '../components/HoidReadingScopeBoundaryPanel';");
    expect(screen).toContain("<HoidReadingScopeBoundaryPanel");
    expect(screen).toContain("progressSnapshot={liveProgress}");
    expect(screen).toContain("answerScopeMode={answerScopeMode}");
    expect(screen).toContain("answerScopeBookIds={answerScopeBookIds}");
  });

  it("keeps the panel descriptive and outside provider or reader mutation paths", () => {
    const panel = readFileSync(panelPath, "utf8");
    expect(panel).toContain("buildHoidReadingScopeBoundarySnapshot");
    expect(panel).toContain("El capítulo abierto no cuenta como completado");
    expect(panel).toContain("no concede acceso a evidencias");
    expect(panel).not.toContain("openHoidRecommendationChapter");
    expect(panel).not.toContain("setHoidCursorProgress");
    expect(panel).not.toContain("updateHoidCursorProgress");
    expect(panel).not.toContain("readerPort.open");
    expect(panel).not.toMatch(/openai|anthropic|gemini|provider.complete/i);
  });
});
