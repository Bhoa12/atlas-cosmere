import { getExpoHoidDatabase } from "./expoHoidDatabase";
import {
  ExpoSqliteHoidEvidenceBalanceReceiptLedgerStore,
  type HoidSqliteEvidenceBalanceReceiptDatabasePort,
} from "./expoSqliteEvidenceBalanceReceiptLedgerStore";
import type {
  HoidEvidenceBalanceReceiptLedgerStorePort,
} from "./epistemicEvidenceBalanceReceiptLedger";

let storePromise: Promise<HoidEvidenceBalanceReceiptLedgerStorePort> | null = null;

/**
 * Process-wide receipt ledger store.
 *
 * It reuses the same host-owned Expo SQLite database handle as cursor
 * progress, preferences, recovery and existing editorial receipts. The
 * platform database provider already rejects web; this adapter additionally
 * requires getAllAsync on the native transaction object. It never opens or
 * closes the shared connection.
 */
export function getExpoHoidEvidenceBalanceReceiptLedgerStore():
Promise<HoidEvidenceBalanceReceiptLedgerStorePort> {
  if (!storePromise) {
    storePromise = getExpoHoidDatabase()
      .then(database =>
        new ExpoSqliteHoidEvidenceBalanceReceiptLedgerStore(
          database as unknown as HoidSqliteEvidenceBalanceReceiptDatabasePort,
        ),
      )
      .catch(error => {
        storePromise = null;
        throw error;
      });
  }
  return storePromise;
}
