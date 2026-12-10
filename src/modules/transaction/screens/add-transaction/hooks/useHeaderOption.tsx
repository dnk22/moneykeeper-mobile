import { useCategoryStore } from 'modules/category/store';
import { useEffect } from 'react';
import type { TransactionParamListProps } from 'app/navigation/types';
import type { TTransactionType } from '../../../types/transaction.types';
import { ROUTES } from 'app/navigation/constants/routes';
import { TRANSACTION_LEND_BORROW_NAME } from 'modules/category/constants';
import { TRANSACTION_TYPE } from '../../../constants/transaction.constants';
import { getKeyByValue } from 'core/utils/algorithm';
import { showToast } from 'ui/utils/toast';
import SelectTransactionType from '../components/SelectTransactionType';

interface Props {
  navigation: TransactionParamListProps<typeof ROUTES.ADD_TRANSACTION>['navigation'];
  currentCategoryId: string;
  transactionType: TRANSACTION_TYPE;
  isEditMode: boolean;
  setValue: any;
}

export const useHeaderOption = ({
  navigation,
  currentCategoryId,
  transactionType,
  isEditMode,
  setValue,
}: Props) => {
  const resetFormAfterChangeTransactionType = (item: TTransactionType) => {
    setValue('descriptions', '');
    setValue('toAccountId', '');
    setValue('toAmount', 0);
    setValue('toAccountId', '');
    if (
      ![TRANSACTION_LEND_BORROW_NAME.BORROW, TRANSACTION_LEND_BORROW_NAME.LEND].includes(item.name)
    ) {
      setValue('relatedPerson', '');
    } else {
      setValue('giver', '');
      setValue('payee', '');
    }
    if ([TRANSACTION_TYPE.TRANSFER, TRANSACTION_TYPE.ADJUSTMENT].includes(item.value)) {
      setValue('eventName', '');
    }
  };
  const lendBorrowData = useCategoryStore((state) => state.lendBorrowData);

  const handleOnTransactionTypeSelect = (item: TTransactionType) => {
    const categoryId = getKeyByValue(lendBorrowData, item.categoryType);
    if (item.categoryType && !categoryId) {
      showToast({ type: 'error', text2: 'Danh mục vay hoặc cho vay chưa có dữ liệu.' });
      return;
    }
    setValue('transactionType', item.value);
    setValue('categoryId', categoryId);
    resetFormAfterChangeTransactionType(item);
  };

  useEffect(() => {
    navigation.setOptions({
      headerTitle: () => (
        <SelectTransactionType
          lendBorrowData={lendBorrowData}
          currentCategoryId={currentCategoryId}
          currentType={transactionType}
          onItemPress={handleOnTransactionTypeSelect}
          isEditMode={isEditMode}
        />
      ),
    });

    return () => {
      navigation.setOptions({ headerTitle: undefined });
    };
  }, [currentCategoryId, transactionType, lendBorrowData]);
};
