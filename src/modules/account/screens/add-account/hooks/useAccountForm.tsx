import { useAppStore } from 'app/store/app.store';
import type { AccountScreenActions } from '../../../types';
import { useNavigation } from '@react-navigation/native';
import type { TAccount } from '../../../types/account.types';
import { ROUTES } from 'app/navigation/constants/routes';
import { useEffect } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { ACCOUNT_CATEGORY_ID, ADD_ACCOUNT_DEFAULT_VALUES } from '../../../constants/account.constants';
import { formatDataBeforeSubmit, formatDataDetail } from '../utils/account-form';
import { requestUpdateAccount } from '../../../services/account.service';
import { showToast } from 'ui/utils/toast';
import { Alert, Button } from 'react-native';
import { accountLocalQuery } from '../../../repositories/local/account.repository';

const useAccountForm = ({
  accountId,
  accountTypeIdParam,
  onDeleteAccount,
}: Pick<AccountScreenActions, 'onDeleteAccount'> & {
  accountId?: string;
  accountTypeIdParam?: number;
}) => {
  const navigation = useNavigation();
  const setAppLoading = useAppStore((state) => state.setAppLoading);

  const methods = useForm<TAccount>({
    defaultValues: {
      ...ADD_ACCOUNT_DEFAULT_VALUES,
      accountTypeId: accountTypeIdParam,
    },
    reValidateMode: 'onChange',
  });
  const { control, handleSubmit, getValues, reset } = methods;

  const isCreditCard =
    useWatch({
      control,
      name: 'accountTypeId',
    }) === ACCOUNT_CATEGORY_ID.CREDITCARD;

  const accountTypeId = useWatch({
    control,
    name: 'accountTypeId',
  });

  const goBack = () => {
    if (navigation.canGoBack()) {
      navigation.goBack();
    } else {
      navigation.navigate(ROUTES.MAIN, {
        screen: ROUTES.ACCOUNT,
        params: {
          screen: ROUTES.ACCOUNT_TAB,
        },
      });
    }
  };

  const onOkDelete = () => {
    const { id } = getValues();
    if (id) {
      onDeleteAccount(id)
        .then(() => {
          showToast({
            type: 'success',
            text2: 'Xóa tài khoản thành công',
          });
          goBack();
        })
        .catch((error) => {
          showToast({
            type: 'error',
            text2: 'Vui lòng thử lại',
          });
        });
    }
  };

  const onConfirmDeleteAccount = () =>
    Alert.alert(
      `Xóa [ ${getValues('accountName')} ]`,
      'Xóa tài khoản đồng này nghĩa với việc tất cả các ghi chép của tài khoản này và các tài khoản liên quan sẽ bị xóa theo, HÃY CẨN THẬN!',
      [
        {
          text: 'Hủy bỏ',
          style: 'cancel',
        },
        { text: 'Đồng ý', style: 'destructive', onPress: () => onOkDelete() },
      ],
    );

  const handleFormSubmit = (data: TAccount) => {
    setAppLoading(true);
    const requestData = formatDataBeforeSubmit(data);
    requestUpdateAccount(requestData)
      .then(() => {
        goBack();
      })
      .catch((error) => {
        showToast({
          type: 'error',
          text2: 'Vui lòng thử lại.',
        });
      })
      .finally(() => setAppLoading(false));
  };

  // Use `setOptions` to update account
  useEffect(() => {
    navigation.setOptions({
      headerRight: () => <Button title="Lưu" onPress={() => handleSubmit(handleFormSubmit)()} />,
    });
    return () => {
      navigation.setOptions({
        headerRight: undefined,
      });
    };
  }, []);

  useEffect(() => {
    if (accountId) {
      accountLocalQuery.getAccountById(accountId).then((account) => {
        if (account) {
          const formattedData = formatDataDetail({ ...ADD_ACCOUNT_DEFAULT_VALUES, ...account });
          reset(formattedData);
        }
      });
    }
  }, [accountId]);

  return {
    methods,
    isCreditCard,
    accountTypeId,
    onFormSubmit: handleSubmit(handleFormSubmit),
    onConfirmDeleteAccount,
  };
};

export default useAccountForm;
