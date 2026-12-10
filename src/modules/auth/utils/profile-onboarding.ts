import { FirebaseError } from 'core/firebase';

/** Firebase profiles predate the Zustand boolean-only session contract. */
export function resolveProfileOnboarding(profile: unknown): boolean {
  if (!profile || typeof profile !== 'object' || Array.isArray(profile)) {
    throw new FirebaseError('profile/not-found', 'User profile not found');
  }

  const value = (profile as Record<string, unknown>).isOnboarded;
  if (value === true || value === 1 || value === 'true' || value === '1') return true;
  // The previous navigation treated an absent onboarding flag as incomplete.
  if (
    value === false ||
    value === 0 ||
    value === 'false' ||
    value === '0' ||
    value === undefined ||
    value === null
  )
    return false;

  throw new FirebaseError('profile/invalid-onboarding', 'Invalid onboarding status');
}

/** Display only known, non-sensitive error reasons, never raw Firebase payloads. */
export function getProfileRecoveryReason(error: unknown): string {
  const code = error instanceof FirebaseError ? error.code.toLowerCase() : '';
  switch (code) {
    case 'profile/not-found':
      return 'Không tìm thấy hồ sơ người dùng trên Firebase.';
    case 'profile/invalid-onboarding':
      return 'Trạng thái onboarding không hợp lệ.';
    case 'session/read-timeout':
      return 'Firebase không phản hồi trong thời gian cho phép.';
    case 'database/permission-denied':
    case 'permission-denied':
    case 'permission_denied':
      return 'Firebase từ chối quyền đọc hồ sơ.';
    case 'database/network-error':
    case 'database/disconnected':
    case 'auth/network-request-failed':
      return 'Không thể kết nối Firebase.';
    case 'auth/session-changed':
      return 'Phiên xác thực đã thay đổi.';
    default:
      return 'Không đọc được hồ sơ từ Firebase.';
  }
}
