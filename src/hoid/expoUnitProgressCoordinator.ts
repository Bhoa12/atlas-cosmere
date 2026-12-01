import { getExpoHoidDatabase } from "./expoHoidDatabase";
import { createExpoSqliteHoidUnitProgressStore } from "./unitSqliteProgressStore";
import type { HoidUnitProgressStore } from "./unitProgressLedger";
import { HoidUnitProgressCoordinator } from "./unitProgressCoordinator";
import {
  createHoidExactUnitReadingFocusCoordinator,
  type HoidExactUnitReadingFocusCoordinator,
} from "./exactUnitReadingFocusCoordinator";

export type HoidExpoUnitProgressRuntime = Readonly<{
  /** The one v3 store backed by Atlas's shared Hoid SQLite database. */
  store: HoidUnitProgressStore;
  /** Process-wide v3 progress coordinator; mutations use durable compare-and-swap. */
  coordinator: HoidUnitProgressCoordinator;
  /** Read-only exact-unit focus projection subscribed to the shared coordinator. */
  focusCoordinator: HoidExactUnitReadingFocusCoordinator;
}>;

let runtimePromise: Promise<HoidExpoUnitProgressRuntime> | null = null;

/**
 * Native composition boundary for exact-unit v3 progress.
 *
 * The runtime reuses getExpoHoidDatabase(); it never opens a second database
 * handle. Calling this factory constructs the shared store and coordinators
 * but does not read, migrate, or mutate progress. The first explicit
 * coordinator.refresh() may perform the existing atomic v2 -> v3 migration.
 *
 * Web remains unavailable until a separately tested transactional store is
 * provided. This runtime is not wired into the production Hoid screen yet.
 */
export function getExpoHoidUnitProgressRuntime(): Promise<HoidExpoUnitProgressRuntime> {
  if (!runtimePromise) {
    runtimePromise = getExpoHoidDatabase()
      .then(database => {
        const store = createExpoSqliteHoidUnitProgressStore(database);
        const coordinator = new HoidUnitProgressCoordinator(store);
        const focusCoordinator = createHoidExactUnitReadingFocusCoordinator(coordinator);
        return Object.freeze({ store, coordinator, focusCoordinator });
      })
      .catch(error => {
        // A failed native open must be retryable on a later screen mount.
        runtimePromise = null;
        throw error;
      });
  }

  return runtimePromise;
}

/** Compatibility entry point for callers that need only the v3 coordinator. */
export async function createExpoHoidUnitProgressCoordinator(): Promise<HoidUnitProgressCoordinator> {
  return (await getExpoHoidUnitProgressRuntime()).coordinator;
}
