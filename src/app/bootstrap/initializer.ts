import { withDatabaseTransaction } from 'core/database/client/database.client';
import { upsertBootstrapAccount } from 'modules/account/repositories/local/account.repository';
import { upsertInitialBanks } from 'modules/bank/repositories/local/bank.repository';
import { balanceLocalQuery } from 'modules/balance/repositories/local';
import { upsertInitialCategories } from 'modules/category/repositories/local/category.repository';
import { upsertBootstrapTransaction } from 'modules/transaction/repositories/local/transaction.repository';
import type {
  TInitializer,
  InitializerOptions,
  InitializerDataSource,
} from './initialization.types';
import { withInitializationStage } from './initialization-stage';

export class Initializer implements TInitializer {
  private dataSource: InitializerDataSource;
  private assertActive: () => void;

  constructor(options: InitializerOptions) {
    this.dataSource = options.dataSource;
    this.assertActive = options.assertActive;
  }

  async initialize(): Promise<void> {
    await withInitializationStage('Ngân hàng', async () => {
      const banks = await this.dataSource.getBanks();
      this.assertActive();
      await upsertInitialBanks(banks, this.assertActive);
    });
    await withInitializationStage('Danh mục giao dịch', async () => {
      const categories = await this.dataSource.getCategories();
      this.assertActive();
      await upsertInitialCategories(categories, this.assertActive);
    });
    await withInitializationStage('Tài khoản, giao dịch và số dư', () =>
      this.accountDataInitialize(),
    );
  }

  private uniqueById<T extends { id: string }>(items: T[]): T[] {
    return Array.from(
      new Map(items.filter((item) => item.id).map((item) => [item.id, item])).values(),
    );
  }

  private async accountDataInitialize(): Promise<void> {
    const { accounts, transactions } = await this.dataSource.getAccountData();
    const uniqueAccounts = this.uniqueById(accounts);
    const uniqueTransactions = this.uniqueById(transactions);

    await withDatabaseTransaction(async (tx) => {
      for (const account of uniqueAccounts) {
        this.assertActive();
        await upsertBootstrapAccount(tx, account);
      }
      for (const transaction of uniqueTransactions) {
        this.assertActive();
        await upsertBootstrapTransaction(tx, transaction);
      }
      this.assertActive();
    });

    // Keep the existing separate balance writes and recalculation order.
    const balances = [
      ...uniqueAccounts.map((account) => ({
        accountId: account.id,
        openAmount: account.initialAmount,
        closingAmount: account.initialAmount,
      })),
      ...uniqueTransactions.map((transaction) => ({
        transactionId: transaction.id,
        accountId: transaction.accountId,
        movementAmount: +transaction.amount,
        dateRecord: transaction.recordAt,
      })),
    ];
    for (const balance of balances) {
      this.assertActive();
      await balanceLocalQuery.updateBalance(balance);
    }
    for (const { accountId } of balances) {
      this.assertActive();
      await balanceLocalQuery.calculateBalanceAccountByDate({ accountId, date: 0 });
    }
  }
}
