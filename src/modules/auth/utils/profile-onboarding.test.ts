import { getProfileRecoveryReason, resolveProfileOnboarding } from './profile-onboarding';
import { FirebaseError } from 'core/firebase';

it.each([true, 1, 'true', '1'])('accepts completed onboarding value %p', (value) => {
  expect(resolveProfileOnboarding({ isOnboarded: value })).toBe(true);
});

it.each([false, 0, 'false', '0', undefined, null])(
  'accepts incomplete onboarding value %p',
  (value) => {
    expect(resolveProfileOnboarding({ isOnboarded: value })).toBe(false);
  },
);

it('does not treat an absent profile or an unknown flag as an authenticated onboarded user', () => {
  expect(() => resolveProfileOnboarding(null)).toThrow('User profile not found');
  expect(() => resolveProfileOnboarding({ isOnboarded: 'unknown' })).toThrow(
    'Invalid onboarding status',
  );
});

it('provides a safe error reason without exposing raw Firebase messages', () => {
  expect(
    getProfileRecoveryReason(new FirebaseError('database/permission-denied', 'private payload')),
  ).toBe('Firebase từ chối quyền đọc hồ sơ.');
});
