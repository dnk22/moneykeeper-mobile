import React from 'react';
import { Alert } from 'react-native';
import { fireEvent, render, waitFor } from '@testing-library/react-native';
import { Provider } from 'react-redux';
import { NavigationContainer } from '@react-navigation/native';
import configureStore from 'redux-mock-store';
import { ACCOUNT_CATEGORY_ID } from 'utils/constants/account';
import AddAccount from '../index';

const mockStore = configureStore([]);
const mockNavigation = {
  goBack: jest.fn(),
  canGoBack: () => true,
  setOptions: jest.fn(),
};
const mockRoute: { params: { accountId?: string; accountTypeId: number } } = {
  params: { accountTypeId: ACCOUNT_CATEGORY_ID.MONEY },
};

jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  useNavigation: () => mockNavigation,
  useRoute: () => mockRoute,
}));

jest.mock('database/querying', () => ({
  accountLocalQuery: {
    getAccountById: jest.fn(async (id: string) => ({ id, accountName: 'Test Account' })),
  },
}));

jest.mock('services/api/banks', () => ({
  fetchBankList: jest.fn(async () => ({
    data: [{ id: '1', icon: 'bank-icon', bankName: 'Test Bank' }],
  })),
}));

jest.mock('store/index', () => ({ useAppDispatch: require('react-redux').useDispatch }));
jest.mock('store/app/app.slice', () => ({
  updateAppLoading: (payload: boolean) => ({ type: 'appConfig/updateAppLoading', payload }),
}));
jest.mock('libs/custom-keyboard/useCustomKeyboard', () => ({
  useCustomKeyboard: () => ({ showKeyboard: jest.fn(), hideKeyboard: jest.fn() }),
}));

jest.mock('services/api/accounts', () => ({
  requestUpdateAccount: jest.fn(() => Promise.resolve('account-id-1')),
  requestDeleteAccount: jest.fn(() => Promise.resolve()),
}));

describe('AddAccount Component', () => {
  let store: ReturnType<typeof mockStore>;

  beforeEach(() => {
    mockRoute.params = { accountTypeId: ACCOUNT_CATEGORY_ID.MONEY };
    store = mockStore({
      account: {
        statements: {},
      },
    });
    jest.clearAllMocks();
  });

  afterEach(() => jest.restoreAllMocks());

  const renderComponent = () =>
    render(
      <Provider store={store}>
        <NavigationContainer>
          <AddAccount />
        </NavigationContainer>
      </Provider>,
    );

  it('renders initial form correctly', () => {
    const { getByPlaceholderText, getByText } = renderComponent();

    expect(getByPlaceholderText('Tên tài khoản')).toBeTruthy();
    expect(getByPlaceholderText('Ghi chú')).toBeTruthy();
    expect(getByText('Không tính vào báo cáo')).toBeTruthy();
  });

  it('handles account name input', async () => {
    const { getByPlaceholderText } = renderComponent();
    const accountNameInput = getByPlaceholderText('Tên tài khoản');

    fireEvent.changeText(accountNameInput, 'Test Account');
    expect(accountNameInput.props.value).toBe('Test Account');
  });

  it('shows bank selection when appropriate account type is selected', async () => {
    const { getByText } = renderComponent();

    // Open account type modal
    const accountTypeButton = getByText('Tiền mặt');
    fireEvent.press(accountTypeButton);

    // Select bank account type
    const bankAccountOption = getByText('Ngân hàng');
    fireEvent.press(bankAccountOption);

    await waitFor(() => {
      expect(getByText('Chọn ngân hàng')).toBeTruthy();
    });
  });

  it('handles form submission correctly', async () => {
    const { getByPlaceholderText, getByText } = renderComponent();

    // Fill required fields
    fireEvent.changeText(getByPlaceholderText('Tên tài khoản'), 'Test Account');

    // Submit form
    const saveButton = getByText('Lưu');
    fireEvent.press(saveButton);

    await waitFor(() => {
      expect(mockNavigation.goBack).toHaveBeenCalled();
    });
  });

  it('shows credit card specific fields for credit card type', async () => {
    const { getByText } = renderComponent();

    // Open account type modal
    const accountTypeButton = getByText('Tiền mặt');
    fireEvent.press(accountTypeButton);

    // Select credit card type
    const creditCardOption = getByText('Thẻ tín dụng');
    fireEvent.press(creditCardOption);

    await waitFor(() => {
      expect(getByText('Hạn mức thẻ')).toBeTruthy();
    });
  });

  it('handles account deletion in edit mode', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    mockRoute.params.accountId = 'test-account-id';
    const { getByText, findByDisplayValue } = renderComponent();
    await findByDisplayValue('Test Account');

    const deleteButton = getByText('Xóa');
    fireEvent.press(deleteButton);

    // Confirm deletion
    alert.mock.calls[0]?.[2]?.find((button) => button.text === 'Tiếp tục')?.onPress?.();
    alert.mock.calls[1]?.[2]?.find((button) => button.text === 'Đồng ý')?.onPress?.();

    await waitFor(() => {
      expect(mockNavigation.goBack).toHaveBeenCalled();
    });
  });
});
