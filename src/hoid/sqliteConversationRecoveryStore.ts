import type { HoidConversationRecoveryStorePort } from "./conversationRecoveryCheckpoint";
import type {
  HoidSqliteDatabasePort,
  HoidSqliteTransactionPort,
} from "./sqliteProgressStore";

type RecoveryRow = Readonly<{
  schema_version: unknown;
  generation: unknown;
  payload: unknown;
}>;

const MAX_PAYLOAD_LENGTH = 8_192;
const MAX_GENERATION = Number.MAX_SAFE_INTEGER - 1;

const CREATE_TABLE_SQL = `
  CREATE TABLE IF NOT EXISTS hoid_conversation_recovery_v1 (
    id INTEGER PRIMARY KEY NOT NULL CHECK (id = 1),
    schema_version INTEGER NOT NULL CHECK (schema_version = 1),
    generation INTEGER NOT NULL CHECK (generation >= 0),
    payload TEXT NOT NULL CHECK (length(payload) <= 8192)
  )
`;
const SELECT_SQL = `
  SELECT schema_version, generation, payload
  FROM hoid_conversation_recovery_v1
  WHERE id = 1
`;
const INSERT_SQL = `
  INSERT INTO hoid_conversation_recovery_v1
    (id, schema_version, generation, payload)
  VALUES (1, 1, 0, ?)
`;
const UPDATE_SQL = `
  UPDATE hoid_conversation_recovery_v1
  SET generation = ?, payload = ?
  WHERE id = 1 AND schema_version = 1 AND generation = ?
`;
function isValidRow(row: RecoveryRow): row is Readonly<{
  schema_version: 1;
  generation: number;
  payload: string;
}> {
  return row.schema_version === 1 &&
    typeof row.generation === "number" &&
    Number.isSafeInteger(row.generation) &&
    row.generation >= 0 &&
    typeof row.payload === "string" &&
    (row.payload.length === 0 ||
      (row.payload.length >= 2 && row.payload.length <= MAX_PAYLOAD_LENGTH));
}

function isSqliteBusyError(error: unknown): boolean {
  if (error === null || typeof error !== "object") return false;
  const candidate = error as { code?: unknown; message?: unknown };
  if (candidate.code === "SQLITE_BUSY" || candidate.code === "SQLITE_LOCKED") return true;
  return typeof candidate.message === "string" &&
    /database is locked|SQLITE_BUSY|SQLITE_LOCKED/i.test(candidate.message);
}

/**
 * Device-local SQLite adapter for the provider-neutral recovery store port.
 *
 * The adapter stores only the bounded, canonical checkpoint JSON produced by
 * the recovery coordinator. It does not open or close the database and never
 * forwards checkpoint data to model, search or recommendation providers.
 */
export class ExpoSqliteHoidConversationRecoveryStore
implements HoidConversationRecoveryStorePort {
  private initialization: Promise<void> | null = null;

  constructor(private readonly database: HoidSqliteDatabasePort) {}

  private ensureInitialized(): Promise<void> {
    if (this.initialization) return this.initialization;

    this.initialization = this.database.withExclusiveTransactionAsync(async transaction => {
      await transaction.execAsync(CREATE_TABLE_SQL);
    }).catch(error => {
      // A failed DDL operation must not poison future attempts.
      this.initialization = null;
      throw error;
    });

    return this.initialization;
  }

  async read(): Promise<unknown> {
    await this.ensureInitialized();
    const row = await this.database.getFirstAsync<RecoveryRow>(SELECT_SQL);
    if (!row) return null;

    if (!isValidRow(row)) {
      // Extra keys deliberately make the core's closed-record validator reject
      // the record. Corruption is never converted into an empty checkpoint.
      return Object.freeze({
        schemaVersion: row.schema_version,
        generation: row.generation,
        payload: row.payload,
      });
    }
    // The core recognizes an empty payload as an empty store while retaining
    // the generation, so a save that read before a clear cannot win an ABA race.
    return Object.freeze({
      generation: row.generation,
      payload: row.payload,
    });
  }

  async compareAndSwap(
    expectedGeneration: number | null,
    nextPayload: string,
  ): Promise<"saved" | "conflict" | "unavailable"> {
    if (
      (expectedGeneration !== null &&
        (!Number.isSafeInteger(expectedGeneration) ||
          expectedGeneration < 0 ||
          expectedGeneration > MAX_GENERATION)) ||
      typeof nextPayload !== "string" ||
      nextPayload.length < 2 ||
      nextPayload.length > MAX_PAYLOAD_LENGTH
    ) return "unavailable";

    try {
      await this.ensureInitialized();
    } catch (error) {
      // A busy/locked database is transient even when it blocks lazy DDL.
      // Report a conflict so the coordinator can retry after the lock clears.
      return isSqliteBusyError(error) ? "conflict" : "unavailable";
    }

    let outcome: "saved" | "conflict" | "unavailable" = "conflict";
    try {
      await this.database.withExclusiveTransactionAsync(async transaction => {
        const current = await transaction.getFirstAsync<RecoveryRow>(SELECT_SQL);

        if (current === null) {
          if (expectedGeneration !== null) {
            outcome = "conflict";
            return;
          }
          const inserted = await transaction.runAsync(INSERT_SQL, nextPayload);
          outcome = inserted.changes === 1 ? "saved" : "conflict";
          return;
        }

        if (!isValidRow(current)) {
          outcome = "unavailable";
          return;
        }

        // A tombstone is logically empty, but its generation must survive so
        // a delayed writer from before clear cannot win an ABA race.
        if (current.payload === "") {
          // A caller that observed the tombstone must present its generation.
          // A stale pre-clear caller still carrying null is rejected.
          if (
            expectedGeneration === null ||
            expectedGeneration !== current.generation
          ) {
            outcome = "conflict";
            return;
          }
          if (current.generation >= Number.MAX_SAFE_INTEGER) {
            outcome = "unavailable";
            return;
          }
          const revived = await transaction.runAsync(
            UPDATE_SQL,
            current.generation + 1,
            nextPayload,
            current.generation,
          );
          outcome = revived.changes === 1 ? "saved" : "conflict";
          return;
        }

        if (
          expectedGeneration === null ||
          current.generation !== expectedGeneration
        ) {
          outcome = "conflict";
          return;
        }

        const nextGeneration = expectedGeneration + 1;
        const updated = await transaction.runAsync(
          UPDATE_SQL,
          nextGeneration,
          nextPayload,
          expectedGeneration,
        );
        outcome = updated.changes === 1 ? "saved" : "conflict";
      });
    } catch (error) {
      return isSqliteBusyError(error) ? "conflict" : "unavailable";
    }

    return outcome;
  }

  async clear(
    expectedGeneration: number,
  ): Promise<"cleared" | "conflict" | "unavailable"> {
    if (
      !Number.isSafeInteger(expectedGeneration) ||
      expectedGeneration < 0 ||
      expectedGeneration > MAX_GENERATION
    ) return "unavailable";

    try {
      await this.ensureInitialized();
    } catch (error) {
      // A busy/locked database is transient even when it blocks lazy DDL.
      // Report a conflict so the coordinator can retry after the lock clears.
      return isSqliteBusyError(error) ? "conflict" : "unavailable";
    }

    let outcome: "cleared" | "conflict" | "unavailable" = "conflict";
    try {
      await this.database.withExclusiveTransactionAsync(async transaction => {
        const current = await transaction.getFirstAsync<RecoveryRow>(SELECT_SQL);
        if (!current) {
          outcome = "conflict";
          return;
        }
        if (!isValidRow(current)) {
          outcome = "unavailable";
          return;
        }
        if (current.payload === "" || current.generation !== expectedGeneration) {
          outcome = "conflict";
          return;
        }
        if (expectedGeneration >= Number.MAX_SAFE_INTEGER) {
          outcome = "unavailable";
          return;
        }

        const tombstoned = await transaction.runAsync(
          UPDATE_SQL,
          expectedGeneration + 1,
          "",
          expectedGeneration,
        );
        outcome = tombstoned.changes === 1 ? "cleared" : "conflict";
      });
    } catch (error) {
      return isSqliteBusyError(error) ? "conflict" : "unavailable";
    }

    return outcome;
  }
}

/** Explicit factory: database opening and lifetime remain host-owned. */
export function createExpoSqliteHoidConversationRecoveryStore(
  database: HoidSqliteDatabasePort,
): HoidConversationRecoveryStorePort {
  return new ExpoSqliteHoidConversationRecoveryStore(database);
}

/** Structural transaction port remains visible for adapter conformance tests. */
export type HoidConversationRecoverySqliteTransaction = HoidSqliteTransactionPort;
