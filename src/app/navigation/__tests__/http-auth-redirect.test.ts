import '../../App';
import { notifyAuthFailure } from 'core/http/auth-failure';
import { ROUTES } from '../constants/routes';
import navigation from '../helpers/navigate';

jest.mock('@react-navigation/native', () => ({
  createNavigationContainerRef: () => ({
    isReady: jest.fn(),
    navigate: jest.fn(),
  }),
}));
jest.mock('app/navigation/index', () => ({ __esModule: true, default: () => null }));
jest.mock('app/providers/AuthProvider', () => ({ AuthProvider: () => null }));
jest.mock('react-native-safe-area-context', () => ({ SafeAreaProvider: () => null }));
jest.mock('react-native-keyboard-controller', () => ({ KeyboardProvider: () => null }));
jest.mock('ui/keyboard/CustomKeyboardProvider', () => ({ CustomKeyboardProvider: () => null }));

it.each([false, true])('redirects only once the owning navigation ref is ready (%s)', (ready) => {
  const { isReady, navigate } = navigation.navigationRef;
  jest.mocked(isReady).mockReturnValue(ready);
  jest.mocked(navigate).mockClear();

  notifyAuthFailure();

  if (ready) {
    expect(navigate).toHaveBeenCalledTimes(1);
    expect(navigate).toHaveBeenCalledWith(ROUTES.AUTH, undefined);
  } else {
    expect(navigate).not.toHaveBeenCalled();
  }
});
