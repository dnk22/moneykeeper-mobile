import { act, renderHook } from '@testing-library/react-native';
import useOnboardingHook from './hook';

jest.mock('resources/theme', () => ({
  useCustomTheme: () => ({ colors: {} }),
}));

it('starts at Welcome and advances through the existing steps without activating the legacy date step', () => {
  const { result } = renderHook(useOnboardingHook);
  expect(result.current.steps.map(({ key }) => key)).toEqual([
    'welcome',
    'theme',
    'notification',
    'endOnboarding',
  ]);
  expect(result.current.step).toBe(0);

  for (const step of [1, 2, 3, 3]) {
    act(() => result.current.onNext());
    expect(result.current.step).toBe(step);
  }
});
