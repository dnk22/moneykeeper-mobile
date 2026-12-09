import React from 'react';
import { act, render, fireEvent, waitFor } from '@testing-library/react-native';
import { FormProvider, useForm } from 'react-hook-form';
import { NavigationContainer, useFocusEffect } from '@react-navigation/native';
import { fetchBankList } from 'modules/bank/services';
import BankSection from '../components/BankSection';

const mockNavigation = {
  navigate: jest.fn(),
  dispatch: jest.fn(),
};

jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  useNavigation: () => mockNavigation,
  useFocusEffect: jest.fn(),
}));

jest.mock('modules/bank/services', () => ({
  fetchBankList: jest.fn(async () => ({
    data: [{ id: '1', icon: 'test-icon', bankName: 'Test Bank' }],
  })),
}));

describe('BankSection Component', () => {
  const FormWrapper = ({ children }: React.PropsWithChildren) => {
    const methods = useForm({
      defaultValues: {
        accountTypeId: 1,
        bankId: '',
      },
    });
    return (
      <NavigationContainer>
        <FormProvider {...methods}>{children}</FormProvider>
      </NavigationContainer>
    );
  };

  const waitForBankList = () =>
    act(async () => {
      await jest.mocked(fetchBankList).mock.results.at(-1)?.value;
    });

  it('renders with placeholder text', async () => {
    const { getByText } = render(
      <FormWrapper>
        <BankSection />
      </FormWrapper>,
    );

    await waitForBankList();
    expect(getByText('Chọn ngân hàng')).toBeTruthy();
  });

  it('navigates to bank selection screen when pressed', async () => {
    const { getByText } = render(
      <FormWrapper>
        <BankSection />
      </FormWrapper>,
    );

    await waitForBankList();
    fireEvent.press(getByText('Chọn ngân hàng'));

    expect(mockNavigation.navigate).toHaveBeenCalledWith(
      expect.any(String),
      expect.objectContaining({
        params: expect.any(Object),
      }),
    );
  });

  it('displays selected bank when bankId is provided', async () => {
    const { getByText, rerender } = render(
      <FormWrapper>
        <BankSection />
      </FormWrapper>,
    );
    await waitForBankList();

    rerender(
      <FormWrapper>
        <BankSection bankIdParam="1" />
      </FormWrapper>,
    );
    const focusCallback = jest.mocked(useFocusEffect).mock.calls.at(-1)?.[0];
    act(() => {
      focusCallback?.();
    });

    await waitFor(() => {
      expect(getByText('Test Bank')).toBeTruthy();
    });
  });
});
