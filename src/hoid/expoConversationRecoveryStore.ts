import { getExpoHoidDatabase } from "./expoHoidDatabase";
import {
  createExpoSqliteHoidConversationRecoveryStore,
} from "./sqliteConversationRecoveryStore";
import type {
  HoidConversationRecoveryStorePort,
} from "./conversationRecoveryCheckpoint";

let storePromise: Promise<HoidConversationRecoveryStorePort> | null = null;

/**
 * Process-wide local recovery store. It reuses the same host-owned SQLite
 * handle as cursor progress and preferences; it never opens or closes a
 * database connection itself. Web remains unavailable until it has a reviewed
 * transactional persistence implementation.
 */
export function getExpoHoidConversationRecoveryStore():
Promise<HoidConversationRecoveryStorePort> {
  if (!storePromise) {
    storePromise = getExpoHoidDatabase()
      .then(database => createExpoSqliteHoidConversationRecoveryStore(database))
      .catch(error => {
        storePromise = null;
        throw error;
      });
  }
  return storePromise;
}
