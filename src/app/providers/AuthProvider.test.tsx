import { act, render } from '@testing-library/react-native';
import { Text } from 'react-native';
import { useAuth } from '../contracts/auth-context';
import { AuthProvider } from './AuthProvider';

let mockStorageReady = true;
const mockListeners = new Set<() => void>();
const mockAuthState = {
  status: 'authenticated',
  userId: 'fixture',
  onboarding: { userId: 'fixture', isCompleted: true },
};

jest.mock('modules/auth/store', () => ({
  isAuthStorageReady: () => mockStorageReady,
  subscribeAuthStorage: (listener: () => void) => {
    mockListeners.add(listener);
    return () => mockListeners.delete(listener);
  },
  useAuthStore: <T,>(selector: (state: typeof mockAuthState) => T) => selector(mockAuthState),
}));
jest.mock('../workflows/auth-session', () => ({
  AuthSession: jest.fn(() => ({ start: () => undefined })),
}));

function RouteProbe() {
  const { isLoggedIn, isOnboarded } = useAuth();
  return <Text>{isLoggedIn && isOnboarded ? 'Main available' : 'Main blocked'}</Text>;
}

it('gates Main on a storage failure even if the volatile auth snapshot is stale', () => {
  const { getByText, queryByText } = render(
    <AuthProvider>
      <RouteProbe />
    </AuthProvider>,
  );
  expect(getByText('Main available')).toBeTruthy();
  act(() => {
    mockStorageReady = false;
    mockListeners.forEach((listener) => listener());
  });
  expect(queryByText('Main available')).toBeNull();
  expect(getByText('Main blocked')).toBeTruthy();
});
