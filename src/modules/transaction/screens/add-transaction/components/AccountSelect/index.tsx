import React, { memo, useCallback, useRef, useState } from 'react';
import isEmpty from 'lodash/isEmpty';
import isEqual from 'lodash/isEqual';
import { useFormContext, useWatch } from 'react-hook-form';
import { useFocusEffect } from '@react-navigation/native';
import type { TAccount } from 'modules/account/types';
import { showToast } from 'ui/utils/toast';
import AccountList from './AccountList';
import InputSelection from 'ui/components/InputSelection';
import BottomSheet, { TrueSheet } from 'ui/components/BottomSheetModal';
import type FlatListComponent from 'ui/components/FlatList';
import { accountLocalQuery } from 'modules/account/repositories/local';

type AccountProp = {
  accountLogo: string;
  accountName: string;
};

type AccountSelectProps = {
  name?: string;
  title?: string;
  excludeId?: string;
  swapId?: string;
  subTitle?: string;
};

function AccountSelect({
  name = 'accountId',
  title = 'Chọn tài khoản',
  excludeId = '',
  swapId,
  subTitle = '',
}: AccountSelectProps) {
  const { control, setValue, getValues } = useFormContext<any>();

  const bottomSheetModalRef = useRef<TrueSheet>(null);
  const scrollableRef = useRef<React.ComponentRef<typeof FlatListComponent>>(null);
  const [accountSelected, setAccountSelected] = useState<AccountProp | undefined>(undefined);

  const accountId = useWatch({
    control,
    name,
  });

  const handleOnSelectAccount = () => {
    bottomSheetModalRef.current?.present();
  };

  const fetchAccountData = async () => {
    if (!getValues(name)) {
      return false;
    }
    try {
      const account = await accountLocalQuery.getAccountById(getValues(name), [
        'accountLogo', 'accountName',
      ]);

      if (isEmpty(account)) {
        resetAccountState();
        return false;
      }
      // if data no change , don't setState
      if (!isEqual(account, accountSelected)) {
        setAccountSelected(account);
      }
    } catch (error) {
      showToast({
        type: 'error',
        text2: 'Không lấy được thông tin ví',
      });
    }
  };

  const resetAccountState = () => {
    setAccountSelected(undefined);
    setValue(name, '');
  };

  const onAccountItemPress = (account: TAccount) => {
    if (swapId && account.id === getValues(swapId)) {
      setValue(swapId, getValues(name));
      setValue(name, account.id);
    } else {
      setValue(name, account.id);
    }
    bottomSheetModalRef.current?.dismiss();
  };

  useFocusEffect(
    useCallback(() => {
      fetchAccountData();
    }, [accountId]),
  );

  return (
    <>
      <InputSelection
        required
        fieldName={name}
        iconName={accountSelected?.accountLogo}
        displayValue={accountSelected?.accountName}
        placeholder={title}
        subTitle={subTitle}
        onSelect={handleOnSelectAccount}
      />
      <BottomSheet ref={bottomSheetModalRef} scrollableRef={scrollableRef}>
        <AccountList
          scrollableRef={scrollableRef}
          excludeId={getValues(excludeId)}
          isItemSelected={getValues(name)}
          onItemPress={onAccountItemPress}
        />
      </BottomSheet>
    </>
  );
}
export default memo(AccountSelect, isEqual);
