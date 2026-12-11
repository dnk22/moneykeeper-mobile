import { act, renderHook, waitFor } from '@testing-library/react-native';
import { ROUTES } from 'app/navigation/constants/routes';
import { showToast } from 'ui/utils/toast';
import { deleteTransactionById } from '../../../services/transaction.service';
import { useAddTransactionFormLogic } from './useFormLogic';

jest.mock('@react-navigation/native', () => ({
  useFocusEffect: jest.fn(),
}));
jest.mock('modules/account/repositories/local', () => ({ accountLocalQuery: {} }));
jest.mock('../../../repositories/local/transaction.repository', () => ({
  transactionLocalQuery: {},
}));
jest.mock('../../../services/transaction.service', () => ({ deleteTransactionById: jest.fn() }));
jest.mock('ui/utils/toast', () => ({ showToast: jest.fn() }));
jest.mock('./useHeaderOption', () => ({ useHeaderOption: jest.fn() }));
jest.mock('./useTransactionParamsSync', () => ({ useTransactionParamsSync: jest.fn() }));

function openForm() {
  const goBack = jest.fn();
  type FormProps = Parameters<typeof useAddTransactionFormLogic>[0];
  const route: FormProps['route'] = {
    key: 'synthetic-route',
    name: ROUTES.ADD_TRANSACTION,
    params: {},
  };
  const navigation: Pick<FormProps['navigation'], 'goBack'> = { goBack };
  // This interaction only uses goBack; navigation effects are mocked above.
  const view = renderHook(() =>
    useAddTransactionFormLogic({ route, navigation: navigation as FormProps['navigation'] }),
  );
  act(() => view.result.current.transactionForm.setValue('id', 'synthetic-transaction'));
  return { goBack, deleteFromForm: () => view.result.current.onDeleteTransaction() };
}

beforeEach(() => {
  jest.clearAllMocks();
});

it('reports uncertainty without exposing technical text or navigating away', async () => {
  jest
    .mocked(deleteTransactionById)
    .mockRejectedValueOnce(new Error('SYNTHETIC_PRIVATE_SQL_AND_ACCOUNT'));
  const { goBack, deleteFromForm } = openForm();
  act(deleteFromForm);

  await waitFor(() =>
    expect(showToast).toHaveBeenCalledWith({
      type: 'error',
      text2: 'Chưa xác nhận được kết quả xóa giao dịch.',
    }),
  );
  expect(deleteTransactionById).toHaveBeenCalledTimes(1);
  expect(deleteTransactionById).toHaveBeenCalledWith('synthetic-transaction');
  expect(goBack).not.toHaveBeenCalled();
});

it('navigates back on successful deletion and does not show an error', async () => {
  jest.mocked(deleteTransactionById).mockResolvedValueOnce(undefined);
  const { goBack, deleteFromForm } = openForm();
  act(deleteFromForm);
  await waitFor(() => expect(goBack).toHaveBeenCalledTimes(1));
  expect(showToast).not.toHaveBeenCalled();
});
