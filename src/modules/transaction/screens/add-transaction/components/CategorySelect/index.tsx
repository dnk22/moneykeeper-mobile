import React, { useCallback, useEffect, useState } from 'react';
import { useFormContext, useWatch } from 'react-hook-form';
import { useFocusEffect } from '@react-navigation/native';
import debounce from 'lodash/debounce';
import isEqual from 'lodash/isEqual';
import InputSelection from 'ui/components/InputSelection';
import { TTransactionsCategory } from 'modules/category/types';
import { TRANSACTION_TYPE } from '../../../../constants/transaction.constants';
import { showToast } from 'ui/utils/toast';
import { categoriesLocalQuery } from 'modules/category/repositories/local';

type CategorySelectProps = {
  onPress: (item?: TTransactionsCategory) => void;
  onChange?: (item?: TTransactionsCategory) => void;
};

function CategorySelect({ onPress, onChange }: CategorySelectProps) {
  const [categorySelected, setCategorySelected] = useState<TTransactionsCategory | undefined>(
    undefined,
  );
  const { control, getValues, setValue } = useFormContext<any>();

  const categoryId = useWatch({
    control,
    name: 'categoryId',
  });

  const fetchCategoryData = debounce((id: string) => {
    if (!id) {
      setCategorySelected(undefined);
      return;
    }
    try {
      categoriesLocalQuery.getCategoryById(id).then((res) => {
        if (!res) return;
        // if data no change , don't setState
        if (!isEqual(res, categorySelected)) {
          setCategorySelected(res.id ? res : undefined);
          // mode là ADJUSTMENT thì không set lại transactionType
          if (getValues('transactionType') !== TRANSACTION_TYPE.ADJUSTMENT) {
            setValue('transactionType', res.id ? res.categoryType : undefined);
          }
        }
      });
    } catch (error) {
      showToast({
        type: 'info',
        text2: 'Chọn danh mục thất bại',
      });
    }
  }, 100);

  const handleOnSelectCategory = () => {
    onPress && onPress(categorySelected);
  };

  useEffect(() => {
    onChange && onChange(categorySelected);
  }, [categorySelected]);

  useFocusEffect(
    useCallback(() => {
      fetchCategoryData(categoryId);
    }, [categoryId]),
  );

  return (
    <InputSelection
      required
      fieldName="categoryId"
      iconName={categorySelected?.icon ?? undefined}
      placeholder="Chọn danh mục"
      displayValue={categorySelected?.categoryName}
      onSelect={handleOnSelectCategory}
    />
  );
}
export default CategorySelect;
