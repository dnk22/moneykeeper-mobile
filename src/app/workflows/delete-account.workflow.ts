import { ACCOUNTS, TRANSACTIONS } from 'core/database/constants';
import { logger } from 'core/logger';
import { SyncQueueAction } from 'core/sync/sync-queue.types';
import { syncQueueLocalQuery } from 'core/sync/repositories/local/sync-queue.repository';
import { accountLocalQuery } from 'modules/account/repositories/local';
import { accountsFb } from 'modules/account/repositories/remote';
import { balanceLocalQuery } from 'modules/balance/repositories/local';
import { transactionLocalQuery } from 'modules/transaction/repositories/local';
import { transactionsFb } from 'modules/transaction/repositories/remote';

/**
 * Hàm xử lý xóa tài khoản và các giao dịch liên quan
 * @param accountId - ID của tài khoản cần xóa
 *
 * Luồng xử lý:
 * 1. Xóa tài khoản trong local DB
 * 2. Xóa tất cả giao dịch liên quan đến tài khoản
 * 3. Tính toán lại số dư cho các tài khoản khác có liên quan
 * 4. Đồng bộ lên Firebase:
 *    - Xóa tài khoản trên Firebase
 *    - Xóa các giao dịch liên quan trên Firebase
 *    - Nếu thất bại, lưu vào SyncQueue để xử lý sau
 */
export async function requestDeleteAccount(accountId: string) {
  try {
    let transactionIdsToDelete: string[] = [];
    await accountLocalQuery.deleteAccountById(accountId);
    await transactionLocalQuery
      .clearTransactionsForAccount(accountId)
      .then(
        async ({
          accountBalanceRecalculation,
          transactionIds,
        }: {
          accountBalanceRecalculation: { accountId: string | null; recordAt: number }[];
          transactionIds: string[];
        }) => {
          transactionIdsToDelete = transactionIds;
          if (accountBalanceRecalculation.length) {
            // tính toán lại các account balance
            const accountCalc = accountBalanceRecalculation.filter(
              (item) => item.accountId !== accountId,
            );
            for await (const { accountId, recordAt } of accountCalc) {
              await balanceLocalQuery.calculateBalanceAccountByDate({
                accountId,
                date: recordAt,
              });
            }
          }
        },
      );
    // sync to firebase
    // xóa account
    await accountsFb.deleteAccountById(accountId).catch(async (error) => {
      await syncQueueLocalQuery.updateSyncQueueItem({
        recordId: accountId,
        tableName: ACCOUNTS,
        action: SyncQueueAction.DELETE,
      });
    });

    // xóa các transaction liên quan tới accountId
    if (transactionIdsToDelete.length > 0) {
      await transactionsFb.deleteTransactions(transactionIdsToDelete).catch(async (error) => {
        await syncQueueLocalQuery.updateSyncQueueItem({
          recordId: accountId,
          tableName: TRANSACTIONS,
          payload: { ids: transactionIdsToDelete },
          action: SyncQueueAction.DELETE,
        });
      });
    }
  } catch (error) {
    logger.error('account.delete.failed', error);
    throw error;
  }
}
