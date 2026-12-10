import { render } from '@testing-library/react-native';
import { useAuth } from 'app/contracts/auth-context';
import AppNavigators from '../index';
import { ROUTES } from '../constants/routes';

jest.mock('@react-navigation/native', () => ({
  NavigationContainer: ({ children }: { children: React.ReactNode }) => children,
  createNavigationContainerRef: () => ({}),
}));
jest.mock('@react-navigation/native-stack', () => ({
  createNativeStackNavigator: () => ({
    Navigator: ({ children }: { children: React.ReactNode }) => children,
    Screen: ({ name }: { name: string }) => {
      const React = jest.requireActual<typeof import('react')>('react');
      const { Text } = jest.requireActual<typeof import('react-native')>('react-native');
      return React.createElement(Text, { testID: 'root-route' }, name);
    },
  }),
}));
jest.mock('app/contracts/auth-context', () => ({ useAuth: jest.fn() }));
jest.mock('modules/settings/store', () => ({
  useSettingsStore: () => ({ auto: true, darkMode: false, color: 'default' }),
}));
jest.mock('resources/theme', () => ({ useAppTheme: () => ({}) }));
jest.mock('app/components/BlurScreen', () => ({ __esModule: true, default: () => null }));
jest.mock('app/components/AppLoading', () => ({ __esModule: true, default: () => null }));
jest.mock('app/navigation/tabs/MainBottomTabs', () => ({ __esModule: true, default: () => null }));
jest.mock('app/navigation/stacks/AuthStack', () => ({ __esModule: true, default: () => null }));
jest.mock('app/navigation/stacks/Onboarding', () => ({ __esModule: true, default: () => null }));
jest.mock('react-native-safe-area-context', () => ({
  SafeAreaView: ({ children }: { children: React.ReactNode }) => children,
}));
jest.mock('react-native-gesture-handler', () => ({
  GestureHandlerRootView: ({ children }: { children: React.ReactNode }) => children,
}));
jest.mock('react-native-toast-message', () => ({ __esModule: true, default: () => null }));
jest.mock('ui/keyboard/CustomKeyboardPortal', () => ({ CustomKeyboardPortal: () => null }));
jest.mock('@gorhom/portal', () => ({
  PortalProvider: ({ children }: { children: React.ReactNode }) => children,
}));

it.each([
  [false, false, ROUTES.AUTH],
  [false, true, ROUTES.AUTH],
  [true, false, ROUTES.ONBOARDING],
  [true, true, ROUTES.MAIN],
])('selects one root route for login=%s and onboarded=%s', (isLoggedIn, isOnboarded, route) => {
  jest.mocked(useAuth).mockReturnValue({
    isLoggedIn,
    isOnboarded,
    appLogin: jest.fn(),
    appSignup: jest.fn(),
    appLogout: jest.fn(),
    completeOnboarding: jest.fn(),
  });

  const { getAllByTestId, getByText } = render(<AppNavigators />);

  expect(getAllByTestId('root-route')).toHaveLength(1);
  expect(getByText(route)).toBeTruthy();
});
