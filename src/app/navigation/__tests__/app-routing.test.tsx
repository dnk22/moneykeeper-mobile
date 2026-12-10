import { render } from '@testing-library/react-native';
import { getSecureItem, removeSecureItem, setSecureItem } from 'core/storage';
import { ROUTES } from '../constants/routes';

const mockNavigate = jest.fn();
const mockStartSession = jest.fn();
const mockStopSession = jest.fn();
let mockStorageReady = true;
let mockAuthState: {
  status: 'unauthenticated' | 'authenticated';
  userId: string | null;
  onboarding: { userId: string; isCompleted: boolean } | null;
};

jest.mock('core/storage', () => ({
  getSecureItem: jest.fn(),
  setSecureItem: jest.fn(),
  removeSecureItem: jest.fn(),
}));
jest.mock('modules/auth/store', () => ({
  isAuthStorageReady: () => mockStorageReady,
  subscribeAuthStorage: () => () => undefined,
  useAuthStore: <T,>(selector: (state: typeof mockAuthState) => T) => selector(mockAuthState),
}));
jest.mock('app/workflows/auth-session', () => ({
  AuthSession: jest.fn(() => ({ start: mockStartSession })),
}));
jest.mock('@react-navigation/native', () => ({
  NavigationContainer: ({ children }: { children: React.ReactNode }) => children,
  createNavigationContainerRef: () => ({ isReady: () => true, navigate: mockNavigate }),
}));
jest.mock('@react-navigation/native-stack', () => ({
  createNativeStackNavigator: () => ({
    Navigator: ({ children }: { children: React.ReactNode }) => children,
    Screen: ({ name }: { name: string }) => {
      const React = jest.requireActual<typeof import('react')>('react');
      const { Text } = jest.requireActual<typeof import('react-native')>('react-native');
      return React.createElement(Text, { testID: 'app-root-route' }, name);
    },
  }),
}));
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
  SafeAreaProvider: ({ children }: { children: React.ReactNode }) => children,
  SafeAreaView: ({ children }: { children: React.ReactNode }) => children,
}));
jest.mock('react-native-gesture-handler', () => ({
  GestureHandlerRootView: ({ children }: { children: React.ReactNode }) => children,
}));
jest.mock('react-native-keyboard-controller', () => ({
  KeyboardProvider: ({ children }: { children: React.ReactNode }) => children,
}));
jest.mock('ui/keyboard/CustomKeyboardProvider', () => ({
  CustomKeyboardProvider: ({ children }: { children: React.ReactNode }) => children,
}));
jest.mock('react-native-toast-message', () => ({ __esModule: true, default: () => null }));
jest.mock('ui/keyboard/CustomKeyboardPortal', () => ({ CustomKeyboardPortal: () => null }));
jest.mock('@gorhom/portal', () => ({
  PortalProvider: ({ children }: { children: React.ReactNode }) => children,
}));

it('routes the real App through AuthProvider without an HTTP or credential side effect', () => {
  mockAuthState = { status: 'unauthenticated', userId: null, onboarding: null };
  mockStartSession.mockReturnValue(mockStopSession);
  const fetch = jest.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('Unexpected fetch'));

  try {
    const { default: App } = jest.requireActual<typeof import('../../App')>('../../App');
    const { getAllByTestId, getByText, rerender, unmount } = render(<App />);

    function expectRoute(route: string) {
      expect(getAllByTestId('app-root-route')).toHaveLength(1);
      expect(getByText(route)).toBeTruthy();
    }

    expectRoute(ROUTES.AUTH);

    mockAuthState = {
      status: 'authenticated',
      userId: 'fixture-uid',
      onboarding: { userId: 'fixture-uid', isCompleted: false },
    };
    rerender(<App />);
    expectRoute(ROUTES.ONBOARDING);

    mockAuthState = {
      ...mockAuthState,
      onboarding: { userId: 'fixture-uid', isCompleted: true },
    };
    rerender(<App />);
    expectRoute(ROUTES.MAIN);

    mockStorageReady = false;
    rerender(<App />);
    expectRoute(ROUTES.AUTH);

    expect(mockStartSession).toHaveBeenCalledTimes(1);
    expect(mockNavigate).not.toHaveBeenCalled();
    expect(fetch).not.toHaveBeenCalled();
    expect(getSecureItem).not.toHaveBeenCalled();
    expect(setSecureItem).not.toHaveBeenCalled();
    expect(removeSecureItem).not.toHaveBeenCalled();

    unmount();
    expect(mockStopSession).toHaveBeenCalledTimes(1);
  } finally {
    fetch.mockRestore();
    mockStorageReady = true;
  }
});
