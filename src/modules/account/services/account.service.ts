import { ACCOUNTS, TRANSACTIONS } from 'core/database/constants';
import { SyncQueueAction } from 'core/sync/sync-queue.types';
import { accountLocalQuery } from '../repositories/local/account.repository';
import { balanceLocalQuery } from 'modules/balance/repositories/local';
import { syncQueueLocalQuery } from 'core/sync/repositories/local/sync-queue.repository';
import type { TAccount } from '../types/account.types';
import { accountsFb } from '../repositories/remote/account.repository';

/**
 * Hàm xử lý thêm mới hoặc cập nhật tài khoản
 * @param account - Đối tượng tài khoản cần thêm/cập nhật
 *
 * Luồng xử lý:
 * 1. Nếu có ID (cập nhật):
 *    - Cập nhật thông tin tài khoản trong local DB
 *    - Nếu số dư ban đầu thay đổi, cập nhật bảng Balance
 *    - Đồng bộ lên Firebase, nếu thất bại thì lưu vào SyncQueue
 *
 * 2. Nếu không có ID (thêm mới):
 *    - Thêm tài khoản mới vào local DB
 *    - Tạo bản ghi Balance mới với số dư ban đầu
 *    - Đồng bộ lên Firebase, nếu thất bại thì lưu vào SyncQueue
 */
export async function requestUpdateAccount(account: TAccount): Promise<void> {
  const id = account.id;
  try {
    // update
    if (id) {
      const { id, ...accountWithoutId } = account;

      const { isInitialAmountChanged, updatedAccount } = await accountLocalQuery.updateAccount({
        id: id,
        accountData: accountWithoutId,
      });

      // Sync to firebase
      await accountsFb.updateAccount({ account: updatedAccount.syncPayload }).catch(async (error) => {
        await syncQueueLocalQuery.updateSyncQueueItem({
          recordId: updatedAccount.id,
          payload: updatedAccount.syncPayload,
          tableName: ACCOUNTS,
          action: SyncQueueAction.UPDATE,
        });
      });

      // nếu isInitialAmountChanged thay đổi, xử lý logic liên quan đến Balance
      if (isInitialAmountChanged) {
        await balanceLocalQuery.updateBalance({
          accountId: updatedAccount.id,
          openAmount: updatedAccount.initialAmount,
          closingAmount: updatedAccount.initialAmount,
        });
      }
    } else {
      // create
      await accountLocalQuery.addAccount(account).then(async (newAccount) => {
        // Sync to firebase
        await accountsFb.addNewAccount({ account: newAccount.syncPayload }).catch(async (error) => {
          await syncQueueLocalQuery.updateSyncQueueItem({
            recordId: newAccount.id,
            payload: newAccount.syncPayload,
            tableName: ACCOUNTS,
            action: SyncQueueAction.CREATE,
          });
        });
        await balanceLocalQuery.addNewBalance({
          accountId: newAccount.id,
          openAmount: newAccount.initialAmount,
          closingAmount: newAccount.initialAmount,
        });
      });
    }
  } catch (error: any) {
    throw error;
  }
}

/**
 * Hàm thay đổi trạng thái của tài khoản theo ID
 * @param id - ID của tài khoản cần thay đổi trạng thái
 * @returns Promise trả về kết quả sau khi thay đổi trạng thái tài khoản trong local DB
 */
export async function changeAccountStatusById(account: TAccount) {
  const updatedAccount = {
    ...account,
    isActive: !account.isActive,
  };
  if (!updatedAccount?.id) {
    return;
  }
  try {
    await accountLocalQuery.changeAccountStatusById(updatedAccount.id);
    await accountsFb
      .updateAccount({
        account: updatedAccount,
      })
      .catch(async (error) => {
        if (updatedAccount?.id) {
          await syncQueueLocalQuery.updateSyncQueueItem({
            recordId: updatedAccount.id,
            tableName: TRANSACTIONS,
            payload: updatedAccount,
            action: SyncQueueAction.UPDATE,
          });
        }
      });
  } catch (error) {
    throw error;
  }
}
