import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const screenPath = fileURLToPath(new URL("../screens/HoidScreen.tsx", import.meta.url));
const applicationAdapterPath = fileURLToPath(
  new URL("./entityProgressTimelineApplicationAdapter.ts", import.meta.url),
);

describe("Hoid progress timeline application wiring", () => {
  it("dispatches the timeline route through the application service", () => {
    const screen = readFileSync(screenPath, "utf8");

    expect(screen).toContain("createHoidEntityProgressTimelineApplicationAdapter({");
    expect(screen).toContain("entityProgressTimelineApplicationAdapter.execute(");
    expect(screen).toContain("activeEntityProgressTimelineDispatchRef.current = timelineDispatch;");
    expect(screen).toContain("entityProgressTimelineApplicationAdapter.invalidate();");
    expect(screen).not.toContain("entityProgressTimeline.answer({");
  });

  it("keeps progress and book scope bound across the screen/application boundary", () => {
    const screen = readFileSync(screenPath, "utf8");
    const applicationAdapter = readFileSync(applicationAdapterPath, "utf8");

    // The screen owns the live turn and cursor snapshot. The application
    // adapter owns route-scope resolution and forwards that scope to the
    // existing evidence-bound timeline adapter.
    expect(screen).toContain("createHoidEntityProgressTimelineAdapter({");
    expect(screen).toContain("adapter: entityProgressTimeline,");
    expect(screen).toContain("progress: currentProgress,");
    expect(screen).not.toContain("bookScope: routeExecution.scope");
    expect(applicationAdapter).toContain("dispatch.adapter.answer({");
    expect(applicationAdapter).toContain("progress: dispatch.progress,");
    expect(applicationAdapter).toContain("bookScope: execution.scope,");
    expect(applicationAdapter).toContain("resolveHoidConversationRouteExecution(routeInput)");
    expect(screen).toContain("No recurriré a un proveedor ni inferiré una cronología.");
  });
});
