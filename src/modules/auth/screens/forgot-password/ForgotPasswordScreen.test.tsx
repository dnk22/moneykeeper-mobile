import { fireEvent, render, waitFor } from '@testing-library/react-native';
import ForgotPasswordScreen from './ForgotPasswordScreen';

jest.mock('resources/theme', () => ({
  useCustomTheme: () => ({
    colors: {
      primary: '#123456',
      primaryVariant: '#123456',
      text: '#101010',
      surface: '#f0f0f0',
      background: '#ffffff',
    },
  }),
}));

// Isolate the screen's placeholder handler. The inherited shared InputField uses a
// FormProvider, which this screen still lacks; the test does not cover that wiring.
jest.mock('ui/components/InputField', () => {
  const React = jest.requireActual<typeof import('react')>('react');
  const { useController } = jest.requireActual<typeof import('react-hook-form')>('react-hook-form');
  const { TextInput } = jest.requireActual<typeof import('react-native')>('react-native');
  const Field = ({
    control,
    name,
    rules,
    placeholder,
  }: Pick<import('react-hook-form').UseControllerProps, 'control' | 'name' | 'rules'> & {
    placeholder?: string;
  }) => {
    const { field } = useController({ control, name, rules });
    return React.createElement(TextInput, {
      placeholder,
      value: field.value,
      onChangeText: field.onChange,
    });
  };
  return { __esModule: true, default: Field };
});

it('keeps the email OTP placeholder flow and does not make a request', async () => {
  const fetch = jest.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('unexpected request'));
  try {
    const view = render(<ForgotPasswordScreen />);
    expect(view.queryByPlaceholderText('Nhập mã OTP')).toBeNull();

    fireEvent.changeText(view.getByPlaceholderText('Nhập email của bạn'), 'synthetic@example.test');
    fireEvent.press(view.getByText('Gửi OTP'));
    await waitFor(() => expect(view.getByPlaceholderText('Nhập mã OTP')).toBeTruthy());

    fireEvent.changeText(view.getByPlaceholderText('Nhập mã OTP'), '000001');
    fireEvent.press(view.getByText('Xác nhận'));
    await waitFor(() => expect(view.getByText('Xác nhận')).toBeTruthy());
    expect(fetch).not.toHaveBeenCalled();
  } finally {
    fetch.mockRestore();
  }
});
