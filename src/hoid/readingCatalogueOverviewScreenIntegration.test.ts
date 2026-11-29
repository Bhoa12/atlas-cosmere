import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const screenPath = fileURLToPath(new URL("../screens/HoidScreen.tsx", import.meta.url));
const panelPath = fileURLToPath(new URL("../components/HoidReadingCataloguePanel.tsx", import.meta.url));

describe("Hoid progress-aware reading catalogue screen integration", () => {
  it("renders the overview against the live progress snapshot and exact scope", () => {
    const screen = readFileSync(screenPath, "utf8");
    expect(screen).toContain("import { HoidReadingCataloguePanel } from '../components/HoidReadingCataloguePanel';");
    expect(screen).toContain("<HoidReadingCataloguePanel");
    expect(screen).toContain("progressSnapshot={liveProgress}");
    expect(screen).toContain("progressScope={liveProgressScope}");
    expect(screen).toContain("progressAvailable={progresoPersistenciaEstado === 'ready'}");
  });

  it("keeps discovery informational and does not mutate progress or open a chapter", () => {
    const panel = readFileSync(panelPath, "utf8");
    expect(panel).toContain("no establece un orden canónico");
    expect(panel).toContain("no confirma que el EPUB esté importado o accesible ahora");
    expect(panel).toContain("EXPLORAR MANUALMENTE");
    expect(panel).toContain("No mostraré posiciones aproximadas");
    expect(panel).not.toContain("openHoidRecommendationChapter");
    expect(panel).not.toContain("setHoidCursorProgress");
    expect(panel).not.toContain("updateHoidCursorProgress");
    expect(panel).not.toContain("readerPort.open");
  });
});
